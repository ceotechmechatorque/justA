import 'dotenv/config';
import pg from 'pg';

// NUMERIC columns come back as strings by default; prices fit safely in a JS number.
pg.types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));

export const dbConfig = {
  host: process.env.PGHOST || 'localhost',
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE || 'justa_store',
};

export const pool = new pg.Pool(dbConfig);

export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';
}

/** Returns a slug unique within `table`, appending -2, -3... if needed. */
export async function uniqueSlug(db, table, base, excludeId = null) {
  const root = slugify(base);
  let slug = root;
  for (let n = 2; ; n++) {
    const { rows } = await db.query(
      `SELECT 1 FROM ${table} WHERE slug = $1 AND ($2::int IS NULL OR id <> $2)`,
      [slug, excludeId]
    );
    if (!rows.length) return slug;
    slug = `${root}-${n}`;
  }
}
