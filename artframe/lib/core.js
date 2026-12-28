const crypto = require('crypto');
const store = require('./store');
const couriers = require('./couriers');
const DEF = require('../public/catalog.js');
const GEO = (() => { const w = {}; new Function('window', require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'geo.js'), 'utf8'))(w); return w.GEO; })();

const err = (m, status = 400) => Object.assign(new Error(m), { status, expose: true });
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const num = v => Math.max(0, Math.min(1e6, Math.round(Number(v) || 0)));

async function catalog() {
  const [products, delivery, shop] = await Promise.all([store.get('products'), store.get('delivery'), store.get('shop')]);
  return { products: products || DEF.products, delivery: delivery || DEF.delivery, shop: shop || DEF.shop, cats: DEF.cats };
}
function auth(headers) {
  const pass = process.env.ADMIN_PASSWORD;
  if (!pass || pass.length < 8) throw err('حدد ADMIN_PASSWORD (8 حروف على الأقل) في السيرفر', 503);
  const h = s => crypto.createHash('sha256').update(s).digest();
  let got = ''; try { got = decodeURIComponent(headers['x-admin'] || ''); } catch {}
  if (!crypto.timingSafeEqual(h(got), h(pass))) throw err('كلمة السر خاطئة', 401);
}
const hits = new Map(); // حماية بسيطة من السبام
function limit(ip, max, ms) {
  const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < ms);
  if (a.length >= max) throw err('محاولات بزاف، عاود بعد شوية', 429);
  a.push(now); hits.set(ip, a);
}

async function createOrder(b) {
  if (b.website) throw err('طلب مرفوض'); // honeypot
  const { products, delivery, shop } = await catalog();
  const name = str(b.name, 60), phone = str(b.phone, 20).replace(/[\s.-]/g, '').replace(/^(\+|00)213/, '0');
  if (name.length < 3) throw err('اكتب الاسم واللقب');
  if (!/^0[567]\d{8}$/.test(phone)) throw err('رقم الهاتف غير صحيح (05 / 06 / 07)');
  const w = GEO.find(x => x[0] === Number(b.wilaya));
  if (!w) throw err('اختار الولاية');
  const commune = w[3].find(c => c[0] === b.commune);
  if (!commune) throw err('اختار البلدية');
  const type = b.type === 'desk' ? 'desk' : 'home';
  const d = delivery[w[0]];
  if (!d || d.on === false) throw err('التوصيل غير متوفر حالياً لهذه الولاية');
  const address = str(b.address, 200);
  if (type === 'home' && address.length < 4) throw err('اكتب العنوان');
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map(i => {
    const p = products.find(x => x.id === i.id && x.active !== false);
    if (!p) throw err('منتج في السلة لم يعد متوفر');
    return { id: p.id, name: p.name, price: p.price, qty: Math.max(1, Math.min(20, num(i.qty))) };
  });
  if (!items.length) throw err('السلة فارغة');
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const fee = shop.freeFrom && subtotal >= shop.freeFrom ? 0 : num(d[type]);
  const order = {
    id: 'AF-' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase(),
    date: new Date().toISOString(), status: 'new', name, phone, wilaya: w[0], wilayaName: w[1],
    commune: commune[0], communeFr: commune[1], type, address, note: str(b.note, 200), items, subtotal, fee, total: subtotal + fee
  };
  await store.addOrder(order);
  return { id: order.id, total: order.total };
}

const SECRET = ['id', 'token', 'key'];
async function admin(action, b) {
  const courier = (await store.get('courier')) || { provider: '', parentNew: true };
  if (action === 'load') {
    const safe = { ...courier }; SECRET.forEach(k => { safe[k] = courier[k] ? '••••••••' : ''; });
    return { ...(await catalog()), orders: await store.orders(), courier: safe };
  }
  if (action === 'products') {
    const list = (b.products || []).slice(0, 500).map(p => ({
      id: str(p.id, 40), name: str(p.name, 80), cat: DEF.cats[p.cat] ? p.cat : 'art', price: num(p.price),
      photo: /^img\/p\d+\.jpg$/.test(p.photo) && p.img.startsWith('art/') ? p.photo : '', frame: p.frame === 'white' ? 'white' : 'black',
      img: /^((img|art)\/[\w.-]+|api\/img\/[\w-]+)$/.test(p.img) ? p.img : 'img/logo.jpg', active: p.active !== false
    }));
    await store.set('products', list); return { ok: true };
  }
  if (action === 'upload') {
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.data || '') || b.data.length > 900000) throw err('صورة غير صالحة أو كبيرة');
    const id = 'u' + crypto.randomBytes(8).toString('hex');
    await store.set('img:' + id, b.data); return { img: 'api/img/' + id };
  }
  if (action === 'delivery') {
    const out = {};
    GEO.forEach(([c]) => { const d = b.delivery?.[c]; if (d) out[c] = { home: num(d.home), desk: num(d.desk), on: d.on !== false }; });
    await store.set('delivery', out); return { ok: true };
  }
  if (action === 'shop') {
    await store.set('shop', { instagram: str(b.instagram, 60).replace(/[^\w.]/g, ''), phone: str(b.phone, 20).replace(/[^\d+]/g, ''), freeFrom: num(b.freeFrom) });
    return { ok: true };
  }
  if (action === 'courier' || action === 'courier-test') {
    const next = { provider: str(b.provider, 20), url: str(b.url, 200), fromWilaya: num(b.fromWilaya), parentNew: b.parentNew !== false };
    // المفاتيح المخفية تبقى كما هي، إلا إذا تبدلت الشركة أو الرابط
    const same = next.provider === courier.provider && next.url === (courier.url || '');
    SECRET.forEach(k => { const v = str(b[k], 300); next[k] = v.startsWith('•') ? (same ? courier[k] : '') : v; });
    if (action === 'courier-test') { await couriers.test(next); return { ok: true }; }
    await store.set('courier', next); return { ok: true };
  }
  const o = await store.order(str(b.id, 40));
  if (!o) throw err('الطلب غير موجود', 404);
  if (action === 'status') {
    if (!['new', 'confirmed', 'shipped', 'delivered', 'returned', 'cancelled'].includes(b.status)) throw err('حالة غير معروفة');
    o.status = b.status; await store.saveOrder(o); return { order: o };
  }
  if (action === 'send') {
    if (o.tracking) throw err('هذا الطلب تبعث من قبل: ' + o.tracking);
    if (o.status !== 'confirmed') throw err('أكد الطلب بالهاتف أولاً (الحالة: مؤكد)');
    if (o.sending && Date.now() - o.sending < 60000) throw err('الطلب راهو يتبعث، استنى دقيقة');
    o.sending = Date.now(); await store.saveOrder(o);
    try {
      const r = await couriers.send(courier, o, GEO, { commune: str(b.commune, 80), stopdeskId: str(b.stopdeskId, 20) });
      Object.assign(o, { tracking: r.tracking, label: r.label || '', status: 'shipped' });
    } finally { delete o.sending; await store.saveOrder(o); }
    return { order: o };
  }
  throw err('طلب غير معروف', 404);
}

// route: store | order | img/:id | admin/:action
async function handle({ method, route, body, headers, ip }) {
  try {
    if (method === 'GET' && route === 'store') return { status: 200, json: await catalog() };
    if (method === 'GET' && route.startsWith('img/')) {
      const d = /^img\/u[0-9a-f]+$/.test(route) && await store.get('img:' + route.slice(4));
      if (!d) throw err('غير موجود', 404);
      return { status: 200, type: 'image/jpeg', cache: 'public, max-age=31536000, immutable', raw: Buffer.from(d.split(',')[1], 'base64') };
    }
    if (method === 'POST' && route === 'order') { limit('o' + ip, 6, 600000); return { status: 200, json: await createOrder(body || {}) }; }
    if (method === 'POST' && route.startsWith('admin/')) {
      try { auth(headers); } catch (e) { if (e.status === 401) limit('a' + ip, 10, 600000); throw e; }
      return { status: 200, json: await admin(route.slice(6), body || {}) };
    }
    throw err('غير موجود', 404);
  } catch (e) {
    if (!e.expose) console.error(e);
    return { status: e.status || 500, json: { error: e.expose ? e.message : 'خطأ في السيرفر، عاود من بعد' } };
  }
}
module.exports = { handle };
