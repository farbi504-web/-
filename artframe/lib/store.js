// التخزين: Supabase في الإنتاج، وملف محلي للتجربة
const fs = require('fs'), path = require('path');
// المفتاح العام (publishable) + سر يعرفه السيرفر فقط. الجداول مقفولة وكل شيء يمر عبر الدالة af_api
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_KEY, SECRET = process.env.DB_SECRET;
const FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'db.json');

async function rpc(op, k = null, v = null) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/rest/v1/rpc/af_api', {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: SECRET, op, k, v })
  });
  const t = await r.text();
  if (!r.ok) throw new Error('Database: ' + r.status + ' ' + t.slice(0, 200));
  return t ? JSON.parse(t) : null;
}
const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return { kv: {}, orders: {} }; throw e; } };
const write = d => { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d)); };
function ready() {
  const ok = !!(URL_ && KEY && SECRET);
  if (!ok && process.env.VERCEL) throw Object.assign(new Error('قاعدة البيانات غير مربوطة'), { status: 503, expose: true });
  return ok;
}
module.exports = {
  async get(k) { return ready() ? rpc('get', k) : read().kv[k] ?? null; },
  async set(k, v) {
    if (ready()) return void await rpc('set', k, v);
    const d = read(); d.kv[k] = v; write(d);
  },
  async addOrder(o) {
    if (ready()) return void await rpc('add', o.id, o);
    const d = read(); d.orders[o.id] = o; write(d);
  },
  async orders() {
    if (ready()) return rpc('orders');
    return Object.values(read().orders).sort((a, b) => b.date.localeCompare(a.date));
  },
  async order(id) { return ready() ? rpc('order', id) : read().orders[id] || null; },
  async saveOrder(o) {
    if (ready()) return void await rpc('save', o.id, o);
    const d = read(); d.orders[o.id] = o; write(d);
  }
};
