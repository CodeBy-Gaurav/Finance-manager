import crypto from 'node:crypto';
import type {NextFunction, Request, Response} from 'express';
import {Router} from 'express';
import {fromNodeHeaders} from 'better-auth/node';
import type {
  CurrencyCode,
  Transaction,
  TransactionsResponse,
  TransactionType,
} from '../shared/types.ts';
import {auth} from './auth.ts';
import {db, getOrCreateUserSettings, updateUserSettingsRecord} from './db.ts';
import {sheetSyncService, validateAppsScriptUrl} from './sheetSyncService.ts';

interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    email: string;
    name: string;
  };
}

const VALID_CURRENCIES = new Set<CurrencyCode>(['INR', 'USD', 'EUR', 'GBP']);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function verifySameOriginOrHeader(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  const requestedWith = req.headers['x-requested-with'];
  const authorization = req.headers.authorization;
  if (
    requestedWith === 'FinLedger' ||
    requestedWith === 'FinanceManager' ||
    (typeof authorization === 'string' && authorization.startsWith('Bearer '))
  ) {
    next();
    return;
  }

  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (typeof origin === 'string' && typeof host === 'string') {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // Invalid Origin header
    }
  }

  res.status(403).json({error: 'Invalid request origin.'});
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user?.id) {
      res.status(401).json({error: 'Authentication required.'});
      return;
    }

    req.authUser = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    };
    next();
  } catch {
    res.status(401).json({error: 'Invalid or expired session.'});
  }
}

function parseTransactionInput(body: unknown):
  | {
      valid: true;
      data: {
        type: TransactionType;
        amount: number;
        party_or_reason: string;
        date: string;
        note: string;
      };
    }
  | {valid: false; error: string} {
  if (!body || typeof body !== 'object') {
    return {valid: false, error: 'Invalid request body.'};
  }
  const raw = body as Record<string, unknown>;

  const type = raw.type;
  if (type !== 'credit' && type !== 'debit') {
    return {valid: false, error: 'Transaction type must be credit or debit.'};
  }

  const amount = typeof raw.amount === 'number' ? raw.amount : Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000_000) {
    return {valid: false, error: 'Amount must be a positive number.'};
  }

  const partyOrReason = typeof raw.party_or_reason === 'string' ? raw.party_or_reason.trim() : '';
  if (!partyOrReason || partyOrReason.length > 140) {
    return {
      valid: false,
      error:
        type === 'credit'
          ? 'Please enter who this credit is from or for (max 140 characters).'
          : 'Please enter a reason or purpose for this debit (max 140 characters).',
    };
  }

  const date = typeof raw.date === 'string' ? raw.date.trim() : '';
  if (!DATE_REGEX.test(date) || Number.isNaN(new Date(`${date}T00:00:00Z`).getTime())) {
    return {valid: false, error: 'Please select a valid date (YYYY-MM-DD).'};
  }

  const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 500) : '';

  return {
    valid: true,
    data: {
      type,
      amount: Math.round(amount * 100) / 100,
      party_or_reason: partyOrReason,
      date,
      note,
    },
  };
}

export const apiRouter = Router();

apiRouter.use(verifySameOriginOrHeader);
apiRouter.use(requireAuth);

// GET /api/transactions
apiRouter.get('/transactions', (req: AuthenticatedRequest, res: Response) => {
  const userId = req.authUser!.id;
  const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate.trim() : '';
  const toDate = typeof req.query.toDate === 'string' ? req.query.toDate.trim() : '';
  const typeParam = typeof req.query.type === 'string' ? req.query.type.trim() : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const limitParam = typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : NaN;

  const whereClauses: string[] = ['user_id = ?'];
  const params: Array<string | number> = [userId];

  if (fromDate && DATE_REGEX.test(fromDate)) {
    whereClauses.push('date >= ?');
    params.push(fromDate);
  }
  if (toDate && DATE_REGEX.test(toDate)) {
    whereClauses.push('date <= ?');
    params.push(toDate);
  }
  if (typeParam === 'credit' || typeParam === 'debit') {
    whereClauses.push('type = ?');
    params.push(typeParam);
  }
  if (search) {
    whereClauses.push('(party_or_reason LIKE ? OR note LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern);
  }

  const whereSql = whereClauses.join(' AND ');

  // Summary across all matching rows for the active filter
  const summaryRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE 0 END), 0) AS totalCredit,
         COALESCE(SUM(CASE WHEN type = 'debit' THEN amount ELSE 0 END), 0) AS totalDebit,
         COUNT(*) AS count
       FROM transactions
       WHERE ${whereSql}`
    )
    .get(...params) as {totalCredit: number; totalDebit: number; count: number};

  let listSql = `SELECT * FROM transactions WHERE ${whereSql} ORDER BY date DESC, created_at DESC`;
  const listParams = [...params];

  if (Number.isInteger(limitParam) && limitParam > 0 && limitParam <= 500) {
    listSql += ' LIMIT ?';
    listParams.push(limitParam);
  }

  const transactions = db.prepare(listSql).all(...listParams) as Transaction[];

  const totalCredit = Math.round(summaryRow.totalCredit * 100) / 100;
  const totalDebit = Math.round(summaryRow.totalDebit * 100) / 100;
  const balance = Math.round((totalCredit - totalDebit) * 100) / 100;

  const payload: TransactionsResponse = {
    transactions,
    summary: {
      totalCredit,
      totalDebit,
      balance,
      count: summaryRow.count,
    },
  };

  res.json(payload);
});

// POST /api/transactions
apiRouter.post('/transactions', (req: AuthenticatedRequest, res: Response) => {
  const userId = req.authUser!.id;
  const parsed = parseTransactionInput(req.body);

  if (!parsed.valid) {
    res.status(400).json({error: parsed.error});
    return;
  }

  const now = new Date().toISOString();
  const tx: Transaction = {
    id: crypto.randomUUID(),
    user_id: userId,
    type: parsed.data.type,
    amount: parsed.data.amount,
    party_or_reason: parsed.data.party_or_reason,
    date: parsed.data.date,
    note: parsed.data.note,
    created_at: now,
    updated_at: now,
  };

  db.prepare(
    `INSERT INTO transactions (
      id, user_id, type, amount, party_or_reason, date, note, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    tx.id,
    tx.user_id,
    tx.type,
    tx.amount,
    tx.party_or_reason,
    tx.date,
    tx.note,
    tx.created_at,
    tx.updated_at
  );

  sheetSyncService.syncUpsertInBackground(userId, tx);

  res.status(201).json({transaction: tx});
});

// PUT /api/transactions/:id
apiRouter.put('/transactions/:id', (req: AuthenticatedRequest, res: Response) => {
  const userId = req.authUser!.id;
  const txId = String(req.params.id ?? '').trim();
  if (!txId || txId.length > 100) {
    res.status(400).json({error: 'Invalid transaction ID.'});
    return;
  }

  const parsed = parseTransactionInput(req.body);
  if (!parsed.valid) {
    res.status(400).json({error: parsed.error});
    return;
  }

  const existing = db
    .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?')
    .get(txId, userId) as Transaction | undefined;

  if (!existing) {
    res.status(404).json({error: 'Transaction not found.'});
    return;
  }

  const updatedAt = new Date().toISOString();
  db.prepare(
    `UPDATE transactions
     SET type = ?, amount = ?, party_or_reason = ?, date = ?, note = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    parsed.data.type,
    parsed.data.amount,
    parsed.data.party_or_reason,
    parsed.data.date,
    parsed.data.note,
    updatedAt,
    txId,
    userId
  );

  const updatedTx: Transaction = {
    ...existing,
    type: parsed.data.type,
    amount: parsed.data.amount,
    party_or_reason: parsed.data.party_or_reason,
    date: parsed.data.date,
    note: parsed.data.note,
    updated_at: updatedAt,
  };

  sheetSyncService.syncUpsertInBackground(userId, updatedTx);

  res.json({transaction: updatedTx});
});

// DELETE /api/transactions/:id
apiRouter.delete('/transactions/:id', (req: AuthenticatedRequest, res: Response) => {
  const userId = req.authUser!.id;
  const txId = String(req.params.id ?? '').trim();
  if (!txId || txId.length > 100) {
    res.status(400).json({error: 'Invalid transaction ID.'});
    return;
  }

  const info = db
    .prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?')
    .run(txId, userId);

  if (info.changes === 0) {
    res.status(404).json({error: 'Transaction not found.'});
    return;
  }

  sheetSyncService.syncDeleteInBackground(userId, txId);

  res.json({deleted: true, id: txId});
});

// GET /api/settings
apiRouter.get('/settings', (req: AuthenticatedRequest, res: Response) => {
  const userId = req.authUser!.id;
  const settings = getOrCreateUserSettings(userId);
  res.json({settings});
});

// PUT /api/settings
apiRouter.put('/settings', (req: AuthenticatedRequest, res: Response) => {
  const userId = req.authUser!.id;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const current = getOrCreateUserSettings(userId);

  const patch: Parameters<typeof updateUserSettingsRecord>[1] = {};

  if (body.currency !== undefined) {
    const currency = String(body.currency) as CurrencyCode;
    if (!VALID_CURRENCIES.has(currency)) {
      res.status(400).json({error: 'Unsupported currency. Choose INR, USD, EUR, or GBP.'});
      return;
    }
    patch.currency = currency;
  }

  if (body.sheet_url !== undefined) {
    if (body.sheet_url === null || String(body.sheet_url).trim() === '') {
      patch.sheet_url = null;
      patch.sheet_status = 'not_connected';
      patch.last_sync_error = null;
    } else {
      const validation = validateAppsScriptUrl(String(body.sheet_url));
      if (!validation.valid) {
        res.status(400).json({error: validation.error});
        return;
      }
      patch.sheet_url = validation.normalizedUrl;
      if (current.sheet_url !== validation.normalizedUrl) {
        patch.sheet_status = 'not_connected';
        patch.last_sync_error = null;
      }
    }
  }

  const settings = updateUserSettingsRecord(userId, patch);
  res.json({settings});
});

// POST /api/sync/test
apiRouter.post('/sync/test', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.authUser!.id;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const overrideUrl = typeof body.sheet_url === 'string' ? body.sheet_url.trim() : undefined;

  const result = await sheetSyncService.testConnectionForUser(userId, overrideUrl);
  const settings = getOrCreateUserSettings(userId);
  res.status(result.ok ? 200 : 400).json({result, settings});
});

// POST /api/sync/now
apiRouter.post('/sync/now', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.authUser!.id;
  const result = await sheetSyncService.syncNowForUser(userId);
  const settings = getOrCreateUserSettings(userId);
  res.status(result.ok ? 200 : 400).json({result, settings});
});
