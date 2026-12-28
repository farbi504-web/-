(async () => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const da = n => n.toLocaleString('en-US') + ' دج';
  const mem = { get() { try { return JSON.parse(localStorage.getItem('af_cart')) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem('af_cart', JSON.stringify(v)); } catch {} } };

  let data = window.DEFAULTS, demo = !!window.PREVIEW;
  if (!demo) {
    try { const r = await fetch('api/store'); if (!r.ok) throw 0; data = await r.json(); } catch { demo = true; }
  }
  const src = p => (window.IMAGES && window.IMAGES[p]) || p;
  const products = data.products.filter(p => p.active !== false);
  let cart = mem.get(), cat = '';

  $$('[data-ig]').forEach(a => a.href = 'https://instagram.com/' + data.shop.instagram);
  $('[data-handle]').textContent = data.shop.instagram;

  const frame = (p, tag = 'div') => `<${tag} class="frame${p.frame === 'white' ? ' white' : ''}"><img loading="lazy" src="${esc(src(p.img))}" alt="${esc(p.name)}"></${tag}>`;

  const motion = 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (motion) document.documentElement.classList.add('anim');
  const seen = motion && new IntersectionObserver(es => {
    es.filter(e => e.isIntersecting).forEach((e, i) => { e.target.style.setProperty('--d', e.target.matches('.piece') ? (i * .09) + 's' : '0s'); e.target.classList.add('in'); seen.unobserve(e.target); });
  }, { rootMargin: '0px 0px -8% 0px' });

  function grid() {
    const q = $('#q').value.trim().toLowerCase();
    const list = products.filter(p => (!cat || p.cat === cat) && p.name.toLowerCase().includes(q));
    $('#grid').innerHTML = list.map(p => `<article class="piece">
      <button class="hang" data-zoom="${esc(p.id)}" aria-label="كبّر ${esc(p.name)}">${frame(p)}</button>
      <h3 dir="auto">${esc(p.name)}</h3>
      <div class="buy"><span class="price">${da(p.price)}</span><button class="add" data-add="${esc(p.id)}">زيدو للسلة</button></div></article>`).join('') || '<p class="empty">ما لقينا والو. جرّب كلمة أخرى.</p>';
    if (motion) $$('.piece').forEach(p => seen.observe(p));
  }
  // حيط الواجهة (قبلها نجهزو حركة السكرول): قطع مختارة
  const pick = ['p04', 'p08', 'p15', 'p02', 'p17', 'p01', 'p07'].map(id => products.find(p => p.id === id)).filter(Boolean);
  const hung = (pick.length >= 7 ? pick : products).slice(0, 7);
  $('#wall').innerHTML = hung.map((p, i) => `<button class="w w${i + 1}" data-zoom="${esc(p.id)}" aria-label="${esc(p.name)}">${frame(p)}</button>`).join('');

  $('#chips').innerHTML = [['', 'الكل'], ...Object.entries(data.cats)].map(([k, v]) => `<button class="chip${k ? '' : ' on'}" data-cat="${k}">${v}</button>`).join('');
  $('#q').oninput = grid;

  const form = $('#form'), W = form.wilaya, C = form.commune;
  W.innerHTML = '<option value="">اختار…</option>' + GEO.filter(w => data.delivery[w[0]] && data.delivery[w[0]].on !== false)
    .map(w => `<option value="${w[0]}">${String(w[0]).padStart(2, '0')} - ${w[1]}</option>`).join('');
  function communes() {
    const w = GEO.find(x => x[0] === +W.value);
    C.innerHTML = '<option value="">اختار…</option>' + (w ? w[3].map(c => `<option value="${esc(c[0])}">${esc(c[0])}</option>`).join('') : '');
    total();
  }
  W.onchange = communes;

  const lines = () => products.filter(p => cart[p.id]).map(p => ({ ...p, qty: cart[p.id] }));
  function total() {
    const sub = lines().reduce((s, i) => s + i.price * i.qty, 0), d = data.delivery[W.value];
    const free = data.shop.freeFrom && sub >= data.shop.freeFrom;
    $$('[data-fee]').forEach(b => b.textContent = d ? da(free ? 0 : d[b.dataset.fee]) : '');
    const fee = d ? (free ? 0 : d[form.type.value]) : null;
    $('#sub').textContent = da(sub);
    $('#fee').textContent = fee === null ? 'اختار الولاية' : da(fee);
    $('#total').textContent = da(sub + (fee || 0));
  }
  function render() {
    const l = lines(), n = l.reduce((s, i) => s + i.qty, 0);
    $$('[data-count]').forEach(e => e.textContent = n);
    $('#fab').hidden = !n;
    $('#items').innerHTML = l.map(i => `<div class="item">${frame(i)}
      <div class="n"><div dir="auto">${esc(i.name)}</div><span class="price">${da(i.price)}</span></div>
      <div class="qty"><button type="button" data-q="${esc(i.id)}" data-d="1" aria-label="زيد">+</button><b>${i.qty}</b><button type="button" data-q="${esc(i.id)}" data-d="-1" aria-label="نقص">−</button></div></div>`).join('');
    if (!n && $('#done').hidden) $('#items').innerHTML = '<p>السلة فارغة، اختار ليكادر أولاً.</p>';
    form.hidden = !n;
    total(); mem.set(cart);
  }
  const open = v => { $('#drawer').hidden = $('#overlay').hidden = !v; document.body.style.overflow = v ? 'hidden' : ''; };
  const change = (id, d) => { cart[id] = Math.min(20, (cart[id] || 0) + d); if (cart[id] <= 0) delete cart[id]; $('#done').hidden = true; render(); };

  const shut = () => { $('#box').hidden = true; document.body.style.overflow = ''; };
  document.addEventListener('click', e => {
    const t = e.target.closest('button,#overlay,#box');
    if (!t) return;
    const d = t.dataset;
    if (d.add) { change(d.add, 1); t.textContent = 'تزادت ✓'; setTimeout(() => t.textContent = 'زيدو للسلة', 900); }
    else if (d.buy) { shut(); if (!cart[d.buy]) change(d.buy, 1); else { $('#done').hidden = true; render(); } open(true); }
    else if (d.q) change(d.q, +d.d);
    else if (d.cat !== undefined) { cat = d.cat; $$('.chip').forEach(c => c.classList.toggle('on', c === t)); document.body.dataset.wall = cat; grid(); }
    else if (t.hasAttribute('data-open')) open(true);
    else if (t.hasAttribute('data-close') || t.id === 'overlay') open(false);
    else if (d.zoom) {
      const p = products.find(x => x.id === d.zoom);
      $('#boxBody').innerHTML = `<figure>${frame(p)}<figcaption>التصميم</figcaption></figure>` + (p.photo ? `<figure><img class="real" src="${esc(src(p.photo))}" alt="صورة حقيقية لـ ${esc(p.name)}"><figcaption>صورة حقيقية</figcaption></figure>` : '');
      $('#boxBody').insertAdjacentHTML('beforeend', `<div class="boxbuy"><b dir="auto">${esc(p.name)}</b><span class="price">${da(p.price)}</span><button class="btn" data-buy="${esc(p.id)}">اطلبو دوكا</button></div>`);
      $('#box').hidden = false; document.body.style.overflow = 'hidden';
    }
    else if (t.id === 'box' && e.target === t || t.hasAttribute('data-shut')) shut();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { shut(); open(false); } });
  form.addEventListener('change', total);

  form.onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const phone = f.phone.replace(/[\s.-]/g, '').replace(/^(\+|00)213/, '0');
    const bad = f.name.trim().length < 3 ? 'اكتب الاسم واللقب' : !/^0[567]\d{8}$/.test(phone) ? 'رقم الهاتف غير صحيح' : !f.wilaya ? 'اختار الولاية'
      : !f.commune ? 'اختار البلدية' : f.type === 'home' && f.address.trim().length < 4 ? 'اكتب العنوان' : '';
    $('#error').textContent = bad;
    if (bad) return;
    if (demo) { $('#error').textContent = 'هذي نسخة معاينة: الطلب ما يتسجلش حتى يترفع الموقع.'; return; }
    const btn = $('#send'); btn.disabled = true;
    try {
      const r = await fetch('api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, items: lines().map(i => ({ id: i.id, qty: i.qty })) }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      cart = {}; form.reset(); communes();
      $('#done').innerHTML = `<div class="note"><h3>✅ وصلنا طلبك</h3><p>رقم الطلب: <b dir="ltr">${esc(j.id)}</b></p><p>المجموع: ${da(j.total)}</p><p>نعيطولك قريباً للتأكيد.</p></div>`;
      $('#done').hidden = false; render();
    } catch (err) { $('#error').textContent = err.message || 'ما تبعثش الطلب، تأكد من الانترنت وعاود'; }
    btn.disabled = false;
  };

  grid(); communes(); render();
  if (motion) {
    // الليكادر تاع الواجهة يتحركو بعمق مختلف مع السكرول
    const depth = [-.16, -.07, -.22, .05, .12, .03, .09], walls = $$('.w');
    let busy = false;
    const move = () => { const y = Math.min(scrollY, 900); walls.forEach((w, i) => w.style.setProperty('--y', (y * depth[i]).toFixed(1) + 'px')); busy = false; };
    addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(move); } }, { passive: true });
    walls.forEach((w, i) => w.style.setProperty('--d', (i * .12) + 's'));
    $$('.how li').forEach((li, i) => li.style.setProperty('--d', (i * .3) + 's'));
    seen.observe($('.how'));
  }
})();
