const { handle } = require('../lib/core');
module.exports = async (req, res) => {
  const q = new URL(req.url, 'http://x');
  const route = q.searchParams.get('r') || q.pathname.replace(/^\/api\/?/, '');
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const r = await handle({ method: req.method, route, body, headers: req.headers, ip: String(req.headers['x-forwarded-for'] || '').split(',')[0] });
  res.statusCode = r.status;
  res.setHeader('Content-Type', r.type || 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', r.cache || 'no-store');
  res.end(r.raw || JSON.stringify(r.json));
};
