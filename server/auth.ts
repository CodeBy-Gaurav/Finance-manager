import crypto from 'node:crypto';
import {betterAuth} from 'better-auth';
import {getMigrations} from 'better-auth/db/migration';
import {db} from './db.ts';

const fallbackSecret = crypto.randomBytes(32).toString('hex');
const authSecret = process.env.BETTER_AUTH_SECRET?.trim() || fallbackSecret;

const appUrl = process.env.APP_URL?.trim();
const isHttpsDeployment =
  Boolean(appUrl && appUrl.startsWith('https://')) || process.env.NODE_ENV === 'production';

// Cleanly structured for trivial Google OAuth enablement later via env vars
const socialProviders =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        },
      }
    : {};

export const auth = betterAuth({
  appName: 'FinLedger',
  database: db,
  secret: authSecret,
  baseURL: appUrl || 'http://localhost:3000',
  basePath: '/api/auth',
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  socialProviders,
  trustedOrigins: async (request) => {
    const allowed = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);
    if (appUrl) {
      try {
        allowed.add(new URL(appUrl).origin);
      } catch {
        // Ignore malformed APP_URL
      }
    }

    if (request) {
      const originHeader = request.headers.get('origin');
      const hostHeader = request.headers.get('x-forwarded-host') || request.headers.get('host');
      const protoHeader = request.headers.get('x-forwarded-proto') || (isHttpsDeployment ? 'https' : 'http');

      if (hostHeader) {
        allowed.add(`${protoHeader}://${hostHeader}`);
      }

      if (originHeader) {
        try {
          const parsed = new URL(originHeader);
          const isSameHost = hostHeader && parsed.host === hostHeader;
          const isRunApp = parsed.protocol === 'https:' && parsed.hostname.endsWith('.run.app');
          const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
          if (isSameHost || isRunApp || isLocal) {
            allowed.add(parsed.origin);
          }
        } catch {
          // Ignore malformed Origin header
        }
      }
    }

    return Array.from(allowed);
  },
  advanced: {
    useSecureCookies: isHttpsDeployment,
    defaultCookieAttributes: isHttpsDeployment
      ? {
          httpOnly: true,
          secure: true,
          sameSite: 'none',
          partitioned: true,
          path: '/',
        }
      : {
          httpOnly: true,
          secure: false,
          sameSite: 'lax',
          path: '/',
        },
  },
});

export async function ensureAuthMigrations(): Promise<void> {
  const {toBeCreated, toBeAdded, runMigrations} = await getMigrations(auth.options);
  if (toBeCreated.length > 0 || toBeAdded.length > 0) {
    await runMigrations();
  }
}
