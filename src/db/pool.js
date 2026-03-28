import pg from 'pg';
import { databaseUrlOrConfig } from '../config.js';

const { Pool } = pg;

export const pool = new Pool(databaseUrlOrConfig());

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL client error', err);
});
