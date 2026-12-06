import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {createApiApp, ensureBackendInitialized} from './server/app.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  // 1. Initialize SQLite tables and Better Auth schema automatically on startup
  await ensureBackendInitialized();

  // 2. Create Express app with Better Auth and authenticated finance APIs
  const app = createApiApp();

  // 3. Frontend serving: Vite middleware in development, static dist in production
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
    console.log(
      `Finance Manager server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`
    );
  });
}

startServer().catch((error) => {
  console.error('Failed to start Finance Manager server:', error);
  process.exit(1);
});
