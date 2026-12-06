import crypto from 'node:crypto';
import {betterAuth} from 'better-auth';
import {getMigrations} from 'better-auth/db/migration';
import {bearer} from 'better-auth/plugins';
import {db} from './db.ts';

function normalizeUrl(raw?: string): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

const configuredSecret =
  process.env.BETTER_AUTH_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
const fallbackSecret = crypto.randomBytes(32).toString('hex');
const authSecret = configuredSecret || fallbackSecret;

if (!configuredSecret && (process.env.NODE_ENV === 'production' || process.env.VERCEL)) {
  console.warn(
    'BETTER_AUTH_SECRET is not set in environment variables; using an ephemeral runtime signing secret. Set BETTER_AUTH_SECRET in your deployment environment for persistent sessions across restarts.'
  );
}

const resolvedBaseUrl =
  normalizeUrl(process.env.BETTER_AUTH_URL) ||
  normalizeUrl(process.env.APP_URL) ||
  normalizeUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
  normalizeUrl(process.env.VERCEL_URL) ||
  'http://localhost:3000';

const isHttpsDeployment =
  resolvedBaseUrl.startsWith('https://') ||
  Boolean(process.env.VERCEL) ||
  process.env.NODE_ENV === 'production';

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

function collectStaticOrigins(): string[] {
  const origins = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);
  const candidates = [
    process.env.BETTER_AUTH_URL,
    process.env.APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];
  for (const raw of candidates) {
    const normalized = normalizeUrl(raw);
    if (!normalized) continue;
    try {
      origins.add(new URL(normalized).origin);
    } catch {
      // Ignore malformed env URL
    }
  }
  return Array.from(origins);
}

export const auth = betterAuth({
  appName: 'Finance Manager',
  database: db,
  secret: authSecret,
  baseURL: resolvedBaseUrl,
  basePath: '/api/auth',
  plugins: [bearer()],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  socialProviders,
  trustedOrigins: async (request) => {
    const allowed = new Set<string>(collectStaticOrigins());

    if (request) {
      const originHeader = request.headers.get('origin');
      const forwardedHost = request.headers.get('x-forwarded-host');
      const hostHeader = forwardedHost || request.headers.get('host');
      const protoHeader =
        request.headers.get('x-forwarded-proto') || (isHttpsDeployment ? 'https' : 'http');

      if (hostHeader) {
        allowed.add(`${protoHeader}://${hostHeader}`);
        allowed.add(`https://${hostHeader}`);
      }

      try {
        const reqUrl = new URL(request.url);
        allowed.add(reqUrl.origin);
      } catch {
        // Ignore malformed request URL
      }

      if (originHeader) {
        try {
          const parsed = new URL(originHeader);
          const requestHost = (() => {
            try {
              return new URL(request.url).host;
            } catch {
              return '';
            }
          })();
          const isSameHost =
            (hostHeader && parsed.host === hostHeader) ||
            (requestHost && parsed.host === requestHost);
          const isRunApp = parsed.protocol === 'https:' && parsed.hostname.endsWith('.run.app');
          const isVercelApp =
            parsed.protocol === 'https:' && parsed.hostname.endsWith('.vercel.app');
          const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';

          if (isSameHost || isRunApp || isVercelApp || isLocal) {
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
