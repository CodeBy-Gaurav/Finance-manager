import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {toNodeHandler} from 'better-auth/node';
import {auth, ensureAuthMigrations} from './server/auth.ts';
import {initAppTables} from './server/db.ts';
import {apiRouter} from './server/routes.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  // 1. Initialize SQLite tables and Better Auth schema automatically on startup
  initAppTables();
  await ensureAuthMigrations();

  const app = express();
  app.set('trust proxy', 1);

  // 2. Mount Better Auth BEFORE express.json() so request streams stay intact
  app.all('/api/auth/*', toNodeHandler(auth));

  // 3. JSON body parser & authenticated app API routes
  app.use(express.json({limit: '1mb'}));
  app.use('/api', apiRouter);

  // JSON 404 for unknown API paths
  app.use('/api/*', (_req, res) => {
    res.status(404).json({error: 'API route not found.'});
  });

  // 4. Frontend serving: Vite middleware in development, static dist in production
  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinLedger server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start FinLedger server:', error);
  process.exit(1);
});
