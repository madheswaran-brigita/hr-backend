import express from 'express';
import cors from 'cors';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import swaggerUi from 'swagger-ui-express';
import { config, warnIfDatabaseUrlWrongEnvironment } from './config.js';
import { pool } from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { authRouter } from './routes/auth.js';
import { attendanceRouter } from './routes/attendance.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const openApiSpec = JSON.parse(
  readFileSync(join(__dirname, 'openapi.json'), 'utf8')
);

const app = express();

app.use(cors());
app.use(express.json());

openApiSpec.servers = [{ url: `http://localhost:${config.port}`, description: 'Current server' }];

app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { explorer: true }));
app.get('/openapi.json', (_req, res) => {
  res.json(openApiSpec);
});

app.get('/health', (_req, res) => {
  res.json({ success: true, status: 'ok', service: 'hr-backend' });
});

app.use('/api/auth', authRouter);
app.use('/api/attendance', attendanceRouter);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'NotFound',
    message: 'Route not found',
  });
});

function logStartupError(err) {
  console.error('Failed to start');
  const msg = err?.message || String(err);
  if (msg) console.error('Message:', msg);
  if (err?.errors?.length) {
    err.errors.forEach((e) => console.error('Caused by:', e?.message || e));
  }
  if (err?.stack) console.error(err.stack);
}

async function start() {
  try {
    warnIfDatabaseUrlWrongEnvironment();
    await runMigrations();
    await pool.query('SELECT 1');
    const host = '0.0.0.0';
    app.listen(config.port, host, () => {
      console.log(`HR API listening on http://${host}:${config.port}`);
      console.log(`Swagger UI: /docs (use your Render service URL)`);
    });
  } catch (err) {
    logStartupError(err);
    process.exit(1);
  }
}

start();
