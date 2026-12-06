import express from 'express';
import {toNodeHandler} from 'better-auth/node';
import {auth, ensureAuthMigrations} from './auth.ts';
import {initAppTables} from './db.ts';
import {apiRouter} from './routes.ts';

let initPromise: Promise<void> | null = null;

export function ensureBackendInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      initAppTables();
      await ensureAuthMigrations();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Ensure SQLite tables and Better Auth migrations have initialized before any API request
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureBackendInitialized();
      next();
    } catch (error) {
      console.error('Database initialization failed:', error);
      res.status(500).json({error: 'Database initialization failed.'});
    }
  });

  // Mount Better Auth BEFORE express.json() so request streams stay intact
  app.all('/api/auth/*', toNodeHandler(auth));

  // JSON body parser & authenticated app API routes
  app.use(express.json({limit: '1mb'}));
  app.use('/api', apiRouter);

  // JSON 404 for unknown API paths
  app.use('/api/*', (_req, res) => {
    res.status(404).json({error: 'API route not found.'});
  });

  return app;
}
