import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import adminRoutes, { UPLOAD_DIR } from './routes/admin.js';
import publicRoutes from './routes/public.js';
import customerRoutes from './routes/customer.js';
import designRoutes from './routes/designs.js';
import productionRoutes from './routes/production.js';

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : true }));
// Saved designs carry 3D preview images, so they get a larger body limit.
const smallJson = express.json({ limit: '1mb' });
const designJson = express.json({ limit: '15mb' });
app.use((req, res, next) => (/^\/api\/me\/designs/.test(req.path) ? designJson : smallJson)(req, res, next));
// Uploaded files (including customers' SVG artwork) are only ever images: no scripts, no outside requests.
app.use('/uploads', (_req, res, next) => {
  res.set({ 'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'", 'X-Content-Type-Options': 'nosniff' });
  next();
}, express.static(UPLOAD_DIR, { maxAge: '7d' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/admin', adminRoutes);
app.use('/api/admin', productionRoutes);
app.use('/api', customerRoutes);
app.use('/api', designRoutes);
app.use('/api', publicRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  if (err.code === '23505') return res.status(409).json({ error: 'That value already exists' });
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong' });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
