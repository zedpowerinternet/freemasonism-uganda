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
  if (hCount.c < 6) {
    await (await db.prepare('DELETE FROM history_events')).run();
    const events = [
      ['1717', 'Formation of the First Grand Lodge in London', 'The Premier Grand Lodge was formed in London on 24 June 1717, marking the beginning of organised Freemasonry as we know it today.'],
      ['1877', 'District Grand Lodge of South Africa Formed', 'As Masonic lodges expanded across Africa, district administrative structures were established to oversee lodges across the continent, including East Africa.'],
      ['Early 1900s', 'Freemasonry Arrives in East Africa', 'Masonic lodges were established in East Africa during the colonial period, initially serving expatriate and colonial officials stationed in the region.'],
      ['1920s–1950s', 'Early Lodges in Uganda', 'Several English and Scottish Constitution lodges were founded in Uganda, meeting in Kampala, Entebbe, and other towns with established colonial administrations.'],
      ['1962–1980s', 'Post-Independence Expansion', 'After Uganda gained independence in 1962, Ugandan professionals, educators, and business leaders joined established lodges, and local district structures developed further.'],
      ['Modern Era', 'Districts, Constitutions & Charitable Work', 'Recognised Masonic bodies in Uganda continue to operate under established Grand Lodge constitutions, contributing to charitable and community initiatives while maintaining public historical records.']
    ];
    const ins = await db.prepare('INSERT INTO history_events (year, title, description, created_at) VALUES (?, ?, ?, ?)');
    for (const e of events) await ins.run([...e, new Date().toISOString()]);
    console.log('[seed] history events inserted:', events.length);
  }

  const sCount = await (await db.prepare('SELECT COUNT(*) as c FROM symbols')).get();
  if (sCount.c < 6) {
    await (await db.prepare('DELETE FROM symbols')).run();
    const symbols = [
      ['Square and Compasses', 'The most widely recognised symbol of Freemasonry, representing morality, virtue, and the duty to act squarely and measure conduct with reason. The Square teaches morality, the Compasses teach bounds of behaviour.', 'https://images.unsplash.com/photo-1509023464722-18d996393ca8?w=800'],
      ['The Letter "G"', 'Commonly explained as representing Geometry — the science of measurement — and, in some traditions, the Great Architect of the Universe. It is placed at the centre of the Square and Compasses.', 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=800'],
      ['The Level', 'A symbol of equality among all people. It reminds members that every human being deserves respect and that rank and wealth do not make one person superior to another.', 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=800'],
      ['The Plumb Rule', 'Symbol of uprightness and integrity. The Plumb reminds members to live honestly and justly, keeping their actions aligned with truth.', 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=800'],
      ['The Trowel', 'Symbol of spreading brotherly love and affection. It is used to unite people in harmony and cement the bonds of friendship.', 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800'],
      ['The All-Seeing Eye', 'A symbol often depicted above the Square and Compasses, representing watchfulness, care, and the idea that one’s actions are observed by a higher moral authority.', '']
    ];
    const ins = await db.prepare('INSERT INTO symbols (name, meaning, image_url, created_at) VALUES (?, ?, ?, ?)');
    for (const s of symbols) await ins.run([...s, new Date().toISOString()]);
    console.log('[seed] symbols inserted:', symbols.length);
  }

  const aCount = await (await db.prepare('SELECT COUNT(*) as c FROM articles')).get();
  if (aCount.c < 8) {
    await (await db.prepare('DELETE FROM articles')).run();
    const articles = [
      ['A Brief Overview of Freemasonry in Uganda', 'History', 'How Masonic lodges arrived in East Africa and developed in Uganda over the past century.', 'Freemasonry is a fraternal organisation with roots in medieval stonemasons’ guilds and formal organisation in 18th-century Britain. In Uganda, lodges were first established during the colonial era and continued to develop through independence. Today, recognised Masonic bodies in Uganda operate under established Grand Lodge constitutions and focus on moral education, charity, and community support.', 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=800', 'Archives Desk'],
      ['Mission, Vision and Core Principles', 'Principles', 'Brotherly love, relief, and truth — the three central principles commonly cited in Masonic literature.', 'Publicly published Masonic materials describe the core principles as Brotherly Love (respect and understanding among people), Relief (charity and support for those in need), and Truth (seeking knowledge and moral integrity). In Uganda, lodges have historically supported educational and charitable initiatives alongside their fraternal activities.', 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=800', 'Editorial Desk'],
      ['Understanding Masonic Symbols and Signs', 'Symbols', 'An educational look at commonly documented Masonic symbols and their public explanations.', 'Symbols such as the Square and Compasses, the Level, the Plumb Rule, and the Letter "G" appear frequently in Masonic literature and architecture. They are used as teaching tools for moral lessons. This article offers a general, educational overview only and does not describe private ritual content.', 'https://images.unsplash.com/photo-1509023464722-18d996393ca8?w=800', 'Archives Desk'],
      ['Freemasonry and Charity in East Africa', 'Principles', 'How Masonic lodges contribute to education, health, and community support across the region.', 'Charity is one of the central pillars of Masonic practice worldwide. In East Africa, lodges have supported schools, medical outreach, and disaster relief. These activities are often coordinated through district boards and local committees, with public records documenting many of the contributions.', 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=800', 'Editorial Desk'],
      ['The Role of Lodges in Colonial Uganda', 'History', 'An overview of how early lodges functioned in Kampala and other towns before independence.', 'During the colonial period, lodges served as social and civic gathering places for officials and professionals. After independence, the membership broadened to include Ugandans from education, law, medicine, and business, and the institution adapted to local society.', 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?w=800', 'Archives Desk'],
      ['Masonic Halls and Architecture in Kampala', 'History', 'A look at the meeting places and buildings associated with Freemasonry in Uganda.', 'Masonic halls in Uganda are typically modest buildings designed for lodge meetings and social gatherings. Several halls in Kampala date back to the mid-20th century and reflect the architectural styles of their era. Public records and historical photographs document these buildings as part of Uganda’s urban heritage.', 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800', 'Archives Desk'],
      ['Becoming a Member: Public Information', 'Principles', 'What is publicly documented about the process of joining a Masonic lodge.', 'Publicly available information explains that men interested in Freemasonry generally seek out a lodge through personal contact, meet with members, and go through an application process. Masonic bodies emphasise that membership is voluntary and requires a belief in a Supreme Being and good moral character. This article is educational only and does not collect applications.', 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=800', 'Editorial Desk'],
      ['Frequently Asked Questions About Freemasonry', 'Principles', 'Common questions answered from publicly documented sources.', 'Is Freemasonry a religion? No — it is a fraternal organisation that encourages moral and spiritual development among members of different faiths. Is it secret? Lodges are private but not secret: their existence, principles, and charitable activities are publicly documented. This archive does not publish private ritual content.', 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=800', 'Editorial Desk']
    ];
    const ins = await db.prepare('INSERT INTO articles (title, category, excerpt, body, image_url, author, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const a of articles) await ins.run([...a, new Date().toISOString()]);
    console.log('[seed] articles inserted:', articles.length);
  }
}

module.exports = { db, initDb };
