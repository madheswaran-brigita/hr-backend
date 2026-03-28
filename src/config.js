import dotenv from 'dotenv';

// On Render, env vars come from the dashboard only. Do not load a repo .env here
// (avoids empty/missing DATABASE_URL if a .env file was ever committed by mistake).
if (process.env.RENDER !== 'true') {
  dotenv.config({ override: false });
}

/** Render / shell env; trim so accidental spaces do not break detection. */
export function resolveDatabaseUrl() {
  const direct =
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim();
  return direct || '';
}

/** Safe for logs — no secrets. */
export function databaseUrlConfigured() {
  return Boolean(resolveDatabaseUrl());
}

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
      resolveDatabaseUrl().includes('render.com') ||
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
  const url = resolveDatabaseUrl();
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
  const connectionString = resolveDatabaseUrl();
  if (connectionString) {
    return {
      connectionString,
      ssl:
        process.env.DB_SSL !== 'false'
          ? { rejectUnauthorized: false }
          : undefined,
    };
  }
  const { user, password } = config.db;
  if (!user || !password) {
    throw new Error(
      'Database not configured. Your .env file is not deployed to Render. ' +
        'Fix: Render Dashboard → select your Web Service (the Node API) → Environment → add variable DATABASE_URL ' +
        'with your Postgres connection string (External or Internal URL from the database’s Connect / Info page). ' +
        'Or: Postgres → Connect → link this database to the Web Service so Render sets DATABASE_URL automatically. ' +
        'Name must be exactly DATABASE_URL.'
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

if (process.env.RENDER === 'true') {
  console.log(
    `[hr-backend] DATABASE_URL: ${databaseUrlConfigured() ? 'set' : 'MISSING — Web Service → Environment → add DATABASE_URL (exact name) or link Postgres'}`,
  );
}
