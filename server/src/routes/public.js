import { Router } from 'express';
import { pool, httpError } from '../db.js';

const r = Router();

export const PRODUCT_CARD_SQL = `
  SELECT p.id, p.title, p.slug, p.price, p.mrp, p.color, p.is_new, p.is_bestseller, p.is_customizable, p.created_at,
         c.name AS category_name, c.slug AS category_slug,
         COALESCE((SELECT json_agg(i.url ORDER BY i.position, i.id) FROM product_images i WHERE i.product_id = p.id), '[]') AS images,
         COALESCE((SELECT json_agg(json_build_object('id', v.id, 'size', v.size, 'stock', v.stock) ORDER BY v.sort_order, v.id)
                   FROM product_variants v WHERE v.product_id = p.id), '[]') AS variants
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id`;

const SORTS = {
  featured: 'p.is_bestseller DESC, p.created_at DESC, p.id DESC',
  new: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price ASC, p.id DESC',
  price_desc: 'p.price DESC, p.id DESC',
  discount: 'COALESCE((p.mrp - p.price) / NULLIF(p.mrp, 0), 0) DESC, p.id DESC',
};

r.get('/categories', async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT c.*, (SELECT count(*)::int FROM products p WHERE p.category_id = c.id AND p.is_active) AS product_count
    FROM categories c ORDER BY c.sort_order, c.name`);
  res.json(rows);
});

r.get('/banners', async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM banners WHERE is_active ORDER BY position, id');
  res.json(rows);
});

r.get('/products', async (req, res) => {
  const { collection = 'all', q, sizes, min, max, sort = 'featured' } = req.query;
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 24, 1), 100);
  const offset = Math.max(parseInt(req.query.offset) || 0, 0);

  const params = [];
  const where = ['p.is_active'];
  const add = (sql, value) => { params.push(value); where.push(sql.replace('$?', `$${params.length}`)); };

  if (collection === 'new-arrivals') where.push('p.is_new');
  else if (collection === 'bestsellers') where.push('p.is_bestseller');
  else if (collection === 'sale') where.push('p.mrp > p.price');
  else if (collection !== 'all') add('c.slug = $?', collection);
  if (q) {
    params.push(`%${q}%`);
    const i = params.length;
    where.push(`(p.title ILIKE $${i} OR c.name ILIKE $${i} OR p.color ILIKE $${i})`);
  }
  if (min) add('p.price >= $?', Number(min));
  if (max) add('p.price <= $?', Number(max));

  // Facets are computed before the size filter so all sizes stay selectable.
  const baseWhere = where.join(' AND ');
  const baseParams = [...params];

  const sizeList = sizes ? String(sizes).split(',').filter(Boolean) : [];
  if (sizeList.length) {
    add('EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.stock > 0 AND v.size = ANY($?))', sizeList);
  }
  const whereSql = where.join(' AND ');

  const [items, count, facets] = await Promise.all([
    pool.query(`${PRODUCT_CARD_SQL} WHERE ${whereSql} ORDER BY ${SORTS[sort] || SORTS.featured} LIMIT ${limit} OFFSET ${offset}`, params),
    pool.query(`SELECT count(*)::int AS n FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE ${whereSql}`, params),
    pool.query(`
      SELECT v.size FROM product_variants v
      JOIN products p ON p.id = v.product_id LEFT JOIN categories c ON c.id = p.category_id
      WHERE ${baseWhere} GROUP BY v.size ORDER BY min(v.sort_order), v.size`, baseParams),
  ]);

  res.json({ items: items.rows, total: count.rows[0].n, sizes: facets.rows.map((f) => f.size) });
});

r.get('/products/:slug', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug,
       COALESCE((SELECT json_agg(i.url ORDER BY i.position, i.id) FROM product_images i WHERE i.product_id = p.id), '[]') AS images,
       COALESCE((SELECT json_agg(json_build_object('id', v.id, 'size', v.size, 'stock', v.stock) ORDER BY v.sort_order, v.id)
                 FROM product_variants v WHERE v.product_id = p.id), '[]') AS variants
     FROM products p LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.slug = $1 AND p.is_active`,
    [req.params.slug]
  );
  if (!rows.length) throw httpError(404, 'Product not found');
  const product = rows[0];
  const related = await pool.query(
    `${PRODUCT_CARD_SQL} WHERE p.is_active AND p.id <> $1 AND (p.category_id = $2 OR $2 IS NULL)
     ORDER BY p.is_bestseller DESC, p.created_at DESC LIMIT 8`,
    [product.id, product.category_id]
  );
  res.json({ ...product, related: related.rows });
});

// Order confirmation page: returns only non-sensitive fields.
r.get('/orders/:orderNumber', async (req, res) => {
  const num = decodeURIComponent(req.params.orderNumber);
  const { rows } = await pool.query(
    `SELECT id, order_number, status, subtotal, shipping, total, payment_method, city, created_at,
            split_part(customer_name, ' ', 1) AS first_name
     FROM orders WHERE order_number = $1`,
    [num.startsWith('#') ? num : `#${num}`]
  );
  if (!rows.length) throw httpError(404, 'Order not found');
  const items = await pool.query('SELECT title, size, price, quantity, image_url FROM order_items WHERE order_id = $1', [rows[0].id]);
  const { id, ...order } = rows[0];
  res.json({ ...order, items: items.rows });
});

export default r;
