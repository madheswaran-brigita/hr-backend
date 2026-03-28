import dotenv from 'dotenv';

dotenv.config();

const port = Number(process.env.PORT) || 3000;

export const config = {
  port,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-only-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME || 'hr_67co',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl:
      process.env.DB_SSL === 'true' ||
      process.env.DATABASE_URL?.includes('render.com') ||
      process.env.RENDER === 'true'
        ? { rejectUnauthorized: false }
        : false,
  },
};

/**
 * Render gives two URLs:
 * - External: host ends with .oregon-postgres.render.com — use from your PC / local .env
 * - Internal: host like dpg-xxxxx-a (no dots) — use only on Render Web Service env
 */
export function warnIfDatabaseUrlWrongEnvironment() {
  const url = process.env.DATABASE_URL;
  if (!url || process.env.RENDER === 'true') return;
  try {
    const parsed = new URL(url);
    const h = parsed.hostname;
    if (h.startsWith('dpg-') && !h.includes('.')) {
      console.warn(
        '[hr-backend] DATABASE_URL looks like Render INTERNAL hostname (no public DNS). ' +
          'It will not work on your laptop. Use the External Database URL in .env locally; ' +
          'set the Internal URL only in the Render Web Service environment.'
      );
    }
  } catch {
    // ignore invalid URL
  }
}

export function databaseUrlOrConfig() {
  if (process.env.DATABASE_URL) {
    return {
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.DB_SSL !== 'false'
          ? { rejectUnauthorized: false }
          : undefined,
    };
  }
  const { user, password } = config.db;
  if (!user || !password) {
    throw new Error(
      'Database not configured: on Render set DATABASE_URL on your Web Service (Environment), or link the Postgres database so Render injects it. Local .env is not deployed.'
    );
  }
  return {
    host: config.db.host,
    port: config.db.port,
    database: config.db.database,
    user: config.db.user,
    password: config.db.password,
    ssl: config.db.ssl || false,
  };
}
