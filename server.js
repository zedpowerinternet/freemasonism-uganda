const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { db, initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function hashPassword(pw) {
  return crypto.scryptSync(pw, 'salt', 64).toString('hex');
}

async function requireAdmin(req, res, next) {
  const email = req.headers['x-admin-email'];
  const pw = req.headers['x-admin-password'];
  if (!email || !pw) return res.status(401).json({ error: 'Admin credentials required' });
  try {
    const admin = await (await db.prepare('SELECT * FROM admins WHERE email = ?')).get([email]);
    if (!admin || admin.password_hash !== hashPassword(pw)) {
      return res.status(403).json({ error: 'Invalid admin credentials' });
    }
    next();
  } catch (e) { res.status(500).json({ error: e.message }); }
}

app.get('/api/health', async (req, res) => {
  try {
    const a = await (await db.prepare('SELECT COUNT(*) as c FROM articles')).get();
    const h = await (await db.prepare('SELECT COUNT(*) as c FROM history_events')).get();
    const s = await (await db.prepare('SELECT COUNT(*) as c FROM symbols')).get();
    res.json({ status: 'ok', articles: a.c, history: h.c, symbols: s.c });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/articles', async (req, res) => {
  try {
    const { category, search } = req.query;
    let rows = await (await db.prepare('SELECT * FROM articles ORDER BY id DESC')).all();
    if (category && category !== 'All') rows = rows.filter(r => r.category === category);
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(r => r.title.toLowerCase().includes(q) || (r.excerpt || '').toLowerCase().includes(q));
    }
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/articles/:id', async (req, res) => {
  try {
    const a = await (await db.prepare('SELECT * FROM articles WHERE id = ?')).get([req.params.id]);
    if (!a) return res.status(404).json({ error: 'Article not found' });
    await (await db.prepare('UPDATE articles SET views = COALESCE(views,0) + 1 WHERE id = ?')).run([req.params.id]);
    const comments = await (await db.prepare('SELECT * FROM comments WHERE article_id = ? ORDER BY id DESC')).all([req.params.id]);
    const related = await (await db.prepare('SELECT id, title, category, image_url, created_at FROM articles WHERE category = ? AND id != ? ORDER BY id DESC LIMIT 3')).all([a.category, req.params.id]);
    res.json({ ...a, views: (a.views || 0) + 1, comments, related });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/articles/:id/comments', async (req, res) => {
  const { name, comment } = req.body;
  if (!name || !comment) return res.status(400).json({ error: 'Name and comment required' });
  try {
    const ins = await db.prepare('INSERT INTO comments (article_id, name, comment, created_at) VALUES (?, ?, ?, ?)');
    const info = await ins.run([req.params.id, name, comment, new Date().toISOString()]);
    res.json({ ok: true, id: info.lastInsertRowid || info.lastRowid });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/history', async (req, res) => {
  try {
    const rows = await (await db.prepare('SELECT * FROM history_events ORDER BY id ASC')).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/symbols', async (req, res) => {
  try {
    const rows = await (await db.prepare('SELECT * FROM symbols ORDER BY id ASC')).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/inquiries', async (req, res) => {
  const { name, email, subject, message } = req.body;
  if (!name || !message) return res.status(400).json({ error: 'Name and message required' });
  try {
    const ins = await db.prepare('INSERT INTO inquiries (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)');
    const info = await ins.run([name, email || '', subject || 'General Inquiry', message, new Date().toISOString()]);
    res.json({ ok: true, id: info.lastInsertRowid || info.lastRowid });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- Admin ---
app.get('/api/admin/inquiries', requireAdmin, async (req, res) => {
  try {
    const rows = await (await db.prepare('SELECT * FROM inquiries ORDER BY id DESC')).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/comments', requireAdmin, async (req, res) => {
  try {
    const rows = await (await db.prepare('SELECT * FROM comments ORDER BY id DESC')).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/comments/:id', requireAdmin, async (req, res) => {
  try {
    await (await db.prepare('DELETE FROM comments WHERE id = ?')).run([req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/articles', requireAdmin, async (req, res) => {
  const { title, category, excerpt, body, image_url, author } = req.body;
  try {
    const ins = await db.prepare('INSERT INTO articles (title, category, excerpt, body, image_url, author, views, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)');
    const info = await ins.run([title, category || 'History', excerpt || '', body || '', image_url || '', author || 'Archives Desk', new Date().toISOString()]);
    res.json({ ok: true, id: info.lastInsertRowid || info.lastRowid });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/articles/:id', requireAdmin, async (req, res) => {
  try {
    await (await db.prepare('DELETE FROM articles WHERE id = ?')).run([req.params.id]);
    await (await db.prepare('DELETE FROM comments WHERE article_id = ?')).run([req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/history', requireAdmin, async (req, res) => {
  const { year, title, description } = req.body;
  try {
    const ins = await db.prepare('INSERT INTO history_events (year, title, description, created_at) VALUES (?, ?, ?, ?)');
    const info = await ins.run([year, title, description, new Date().toISOString()]);
    res.json({ ok: true, id: info.lastInsertRowid || info.lastRowid });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/history/:id', requireAdmin, async (req, res) => {
  try {
    await (await db.prepare('DELETE FROM history_events WHERE id = ?')).run([req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/symbols', requireAdmin, async (req, res) => {
  const { name, meaning, image_url } = req.body;
  try {
    const ins = await db.prepare('INSERT INTO symbols (name, meaning, image_url, created_at) VALUES (?, ?, ?, ?)');
    const info = await ins.run([name, meaning, image_url || '', new Date().toISOString()]);
    res.json({ ok: true, id: info.lastInsertRowid || info.lastRowid });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/symbols/:id', requireAdmin, async (req, res) => {
  try {
    await (await db.prepare('DELETE FROM symbols WHERE id = ?')).run([req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

initDb().then(() => {
  app.listen(PORT, () => console.log(`Freemasonism Uganda server running at http://localhost:${PORT}`));
}).catch(err => {
  console.error('DB init failed:', err);
  process.exit(1);
});
