import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { authRouter } from './routes/auth.js';
import { attendanceRouter } from './routes/attendance.js';

const app = express();

app.use(cors());
app.use(express.json());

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

async function start() {
  try {
    await runMigrations();
    await pool.query('SELECT 1');
    app.listen(config.port, () => {
      console.log(`HR API listening on port ${config.port}`);
    });
  } catch (err) {
    console.error('Failed to start:', err.message);
    process.exit(1);
  }
}

start();
