// Creates the database (if missing) and all tables. Safe to run repeatedly.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { dbConfig, pool } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const admin = new pg.Client({ ...dbConfig, database: 'postgres' });
await admin.connect();
const { rows } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbConfig.database]);
if (!rows.length) {
  await admin.query(`CREATE DATABASE "${dbConfig.database.replace(/"/g, '')}"`);
  console.log(`Created database ${dbConfig.database}`);
} else {
  console.log(`Database ${dbConfig.database} already exists`);
}
await admin.end();

const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
await pool.query(sql);
console.log('Tables are ready.');
await pool.end();
