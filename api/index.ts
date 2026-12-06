import 'dotenv/config';
import {createApiApp} from '../server/app.ts';

// Vercel serverless entry point exporting the Express app for /api/* routes
const app = createApiApp();
export default app;
