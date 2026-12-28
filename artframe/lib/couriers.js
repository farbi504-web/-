// ربط شركات التوصيل. المفاتيح تبقى في السيرفر فقط.
const PARENT = { 59:3, 60:32, 61:13, 62:7, 63:5, 64:28, 65:12, 66:26, 67:14, 68:17, 69:17 };
const fail = m => Object.assign(new Error(m), { status: 400, expose: true });

const base = u => {
  let x; try { x = new URL(String(u).trim()); } catch { throw fail('رابط الشركة غير صحيح'); }
  if (x.protocol !== 'https:') throw fail('الرابط لازم يبدأ بـ https://');
  return x.origin + (x.pathname.replace(/\/+$/, ''));
};
async function call(url, opt) {
  const r = await fetch(url, { ...opt, redirect: 'error', signal: AbortSignal.timeout(20000) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = null; }
  if (!r.ok) throw fail('الشركة رفضت الطلب (' + r.status + '): ' + t.slice(0, 250));
  return j ?? {};
}

async function test(c) {
  if (c.provider === 'yalidine') { await call('https://api.yalidine.app/v1/wilayas/', { headers: { 'X-API-ID': c.id, 'X-API-TOKEN': c.token } }); }
  else if (c.provider === 'ecotrack') { await call(base(c.url) + '/api/v1/get/wilayas', { headers: { Authorization: 'Bearer ' + c.token } }); }
  else if (c.provider === 'zr') {
    const j = await call('https://procolis.com/api_v1/token', { headers: { token: c.token, key: c.key } });
    if (j.Statut !== 'Accès activé') throw fail('مفاتيح ZR غير مفعلة');
  }
  else if (c.provider === 'webhook') { await call(base(c.url), post({ Authorization: 'Bearer ' + (c.token || '') }, { test: true })); }
  else throw fail('اختار شركة التوصيل أولاً');
}
const post = (h, body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(body) });

// يرجع { tracking, label }
async function send(c, o, geo, extra = {}) {
  const useParent = c.parentNew !== false && PARENT[o.wilaya];
  const code = useParent ? PARENT[o.wilaya] : o.wilaya;
  const wName = geo.find(w => w[0] === code)?.[2];
  const commune = extra.commune || o.communeFr || o.commune;
  const products = o.items.map(i => i.qty + 'x ' + i.name).join(' + ').slice(0, 250);
  const address = o.address || commune;
  const desk = o.type === 'desk';

  if (c.provider === 'yalidine') {
    if (!c.fromWilaya) throw fail('حدد ولاية الإرسال في إعدادات الشركة');
    if (desk && !extra.stopdeskId) throw fail('طلب مكتب: اكتب رقم المكتب (stopdesk_id) من حساب Yalidine');
    const [first, ...rest] = o.name.split(/\s+/);
    const parcel = {
      order_id: o.id, from_wilaya_name: geo.find(w => w[0] === Number(c.fromWilaya))[2],
      firstname: first, familyname: rest.join(' ') || first, contact_phone: o.phone, address,
      to_commune_name: commune, to_wilaya_name: wName, product_list: products, price: o.total,
      do_insurance: false, declared_value: o.subtotal, length: 35, width: 25, height: 5, weight: 1,
      freeshipping: false, is_stopdesk: desk, has_exchange: false,
      ...(desk ? { stopdesk_id: Number(extra.stopdeskId) } : {})
    };
    const j = await call('https://api.yalidine.app/v1/parcels/', post({ 'X-API-ID': c.id, 'X-API-TOKEN': c.token }, [parcel]));
    const res = j[o.id];
    if (!res || !(res.success === true || res.success === 'true')) throw fail('Yalidine: ' + (res?.message || 'رد غير متوقع'));
    return { tracking: res.tracking, label: res.label };
  }
  if (c.provider === 'ecotrack') {
    const j = await call(base(c.url) + '/api/v1/create/order', post({ Authorization: 'Bearer ' + c.token }, {
      reference: o.id, nom_client: o.name, telephone: o.phone, adresse: address, commune, code_wilaya: code,
      montant: o.total, produit: products, remarque: o.note || '', type: 1, stop_desk: desk ? 1 : 0
    }));
    if (j.success !== true) throw fail('Ecotrack: ' + (j.message || JSON.stringify(j.errors || j).slice(0, 200)));
    return { tracking: j.tracking };
  }
  if (c.provider === 'zr') {
    const tracking = o.id;
    const j = await call('https://procolis.com/api_v1/add_colis', post({ token: c.token, key: c.key }, { Colis: [{
      Tracking: tracking, TypeLivraison: desk ? '1' : '0', TypeColis: '0', Confrimee: '0', Client: o.name,
      MobileA: o.phone, Adresse: address, IDWilaya: String(code), Commune: commune, Total: String(o.total),
      Note: o.note || '', TProduit: products, id_Externe: o.id, Source: 'ARTframe'
    }] }));
    const res = j.Colis?.[0];
    if (res?.MessageRetour !== 'Good') throw fail('ZR: ' + (res?.MessageRetour || 'رد غير متوقع'));
    return { tracking: res.Tracking || tracking };
  }
  if (c.provider === 'webhook') {
    const j = await call(base(c.url), post({ Authorization: 'Bearer ' + (c.token || '') }, o));
    return { tracking: j.tracking || 'WEBHOOK', label: j.label };
  }
  throw fail('ما ربطتش شركة التوصيل بعد');
}
module.exports = { test, send };
