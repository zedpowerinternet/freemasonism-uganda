const crypto = require('crypto');
const { connect } = require('@tursodatabase/serverless');

const url = process.env.TURSO_DATABASE_URL;
if (!url) throw new Error('TURSO_DATABASE_URL is not set');

const db = connect({
  url,
  authToken: process.env.TURSO_AUTH_TOKEN
});

async function initDb() {
  await db.batch([
    `CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      category TEXT DEFAULT 'History',
      excerpt TEXT,
      body TEXT,
      image_url TEXT,
      author TEXT DEFAULT 'Archives Desk',
      views INTEGER DEFAULT 0,
      created_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS history_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year TEXT,
      title TEXT,
      description TEXT,
      created_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS symbols (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      meaning TEXT,
      image_url TEXT,
      created_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      article_id INTEGER,
      name TEXT,
      comment TEXT,
      created_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT,
      subject TEXT,
      message TEXT,
      created_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE,
      password_hash TEXT
    )`
  ]);

  const adminEmail = 'zedpowerinternet@gmail.com';
  const existing = await (await db.prepare('SELECT id FROM admins WHERE email = ?')).get([adminEmail]);
  if (!existing) {
    const hash = crypto.scryptSync('admin123', 'salt', 64).toString('hex');
    await (await db.prepare('INSERT INTO admins (email, password_hash) VALUES (?, ?)')).run([adminEmail, hash]);
    console.log('[seed] admin created (admin123)');
  }

  const hCount = await (await db.prepare('SELECT COUNT(*) as c FROM history_events')).get();
  if (hCount.c === 0) {
    const events = [
      ['Early 1900s', 'Freemasonry Arrives in East Africa', 'Masonic lodges were established in East Africa during the colonial period, initially serving expatriate and colonial officials.'],
      ['1920s–1950s', 'Early Lodges in Uganda', 'Several English and Scottish Constitution lodges were founded in Uganda, meeting in Kampala and other towns.'],
      ['Post-Independence', 'Ugandan Membership Grows', 'After independence, Ugandan professionals, educators, and business leaders joined established lodges, and local district structures developed.'],
      ['Modern Era', 'District Grand Lodge & Continuing Archive', 'Masonic bodies in Uganda continue under recognised Grand Lodge constitutions, with public historical records and charitable activities documented over time.']
    ];
    const ins = await db.prepare('INSERT INTO history_events (year, title, description, created_at) VALUES (?, ?, ?, ?)');
    for (const e of events) await ins.run([...e, new Date().toISOString()]);
    console.log('[seed] history events inserted:', events.length);
  }

  const sCount = await (await db.prepare('SELECT COUNT(*) as c FROM symbols')).get();
  if (sCount.c === 0) {
    const symbols = [
      ['Square and Compasses', 'The most widely recognised symbol of Freemasonry, representing morality, virtue, and the duty to act squarely and measure conduct with reason.', 'https://images.unsplash.com/photo-1509023464722-18d996393ca8?w=600'],
      ['The Letter "G"', 'Commonly explained as representing Geometry (the science of measurement) and, in some traditions, the Great Architect of the Universe.', 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=600'],
      ['The Plumb Rule', 'Symbol of uprightness and integrity — reminding members to live honestly and justly.', 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=600'],
      ['The Level', 'Symbol of equality among all people, reminding members that every person deserves respect.', 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=600'],
      ['The Trowel', 'Symbol of spreading brotherly love and affection, uniting people in harmony.', 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=600']
    ];
    const ins = await db.prepare('INSERT INTO symbols (name, meaning, image_url, created_at) VALUES (?, ?, ?, ?)');
    for (const s of symbols) await ins.run([...s, new Date().toISOString()]);
    console.log('[seed] symbols inserted:', symbols.length);
  }

  const aCount = await (await db.prepare('SELECT COUNT(*) as c FROM articles')).get();
  if (aCount.c === 0) {
    const articles = [
      ['A Brief Overview of Freemasonry in Uganda', 'History', 'How Masonic lodges arrived in East Africa and developed in Uganda over the past century.', 'Freemasonry is a fraternal organisation with roots in medieval stonemasons’ guilds and formal organisation in 18th-century Britain. In Uganda, lodges were first established during the colonial era and continued to develop through independence. Today, recognised Masonic bodies in Uganda operate under established Grand Lodge constitutions and focus on moral education, charity, and community support.', 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=800', 'Archives Desk'],
      ['Mission, Vision and Core Principles', 'Principles', 'Brotherly love, relief, and truth — the three central principles commonly cited in Masonic literature.', 'Publicly published Masonic materials describe the core principles as Brotherly Love (respect and understanding among people), Relief (charity and support for those in need), and Truth (seeking knowledge and moral integrity). In Uganda, lodges have historically supported educational and charitable initiatives alongside their fraternal activities.', 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=800', 'Editorial Desk'],
      ['Understanding Masonic Symbols and Signs', 'Symbols', 'An educational look at commonly documented Masonic symbols and their public explanations.', 'Symbols such as the Square and Compasses, the Level, the Plumb Rule, and the Letter "G" appear frequently in Masonic literature and architecture. They are used as teaching tools for moral lessons. This article offers a general, educational overview only and does not describe private ritual content.', 'https://images.unsplash.com/photo-1509023464722-18d996393ca8?w=800', 'Archives Desk']
    ];
    const ins = await db.prepare('INSERT INTO articles (title, category, excerpt, body, image_url, author, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const a of articles) await ins.run([...a, new Date().toISOString()]);
    console.log('[seed] articles inserted:', articles.length);
  }
}

module.exports = { db, initDb };
