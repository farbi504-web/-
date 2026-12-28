(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ST = { new: 'جديد', confirmed: 'مؤكد', shipped: 'تم الإرسال', delivered: 'وصل', returned: 'مرتجع', cancelled: 'ملغى' };
  const TABS = { orders: 'الطلبات', products: 'المنتجات', delivery: 'أسعار التوصيل', courier: 'شركة التوصيل', shop: 'الإعدادات' };
  let pass = '', data, tab = 'orders', filter = '';

  async function api(action, body) {
    const r = await fetch('api/admin/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin': encodeURIComponent(pass) }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({ error: 'السيرفر ما يردش' }));
    if (!r.ok) throw new Error(j.error);
    return j;
  }
  const say = m => { const e = $('#msg'); e.textContent = m; e.hidden = !m; if (m) e.scrollIntoView({ block: 'nearest' }); };
  const run = async (fn, ok) => { say(''); try { await fn(); if (ok) say(ok); } catch (e) { say('⚠️ ' + e.message); } };
  const load = async () => { data = await api('load'); draw(); };
  const opt = (v, t, cur) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`;

  $('#login').onsubmit = async e => {
    e.preventDefault(); pass = $('#pass').value; $('#loginError').textContent = '';
    try { await load(); $('#login').hidden = true; $('#app').hidden = false; }
    catch (err) { $('#loginError').textContent = err.message; }
  };

  const views = {
    orders() {
      const list = data.orders.filter(o => !filter || o.status === filter);
      const sales = data.orders.filter(o => o.status === 'delivered').reduce((s, o) => s + o.subtotal, 0);
      return `<div class="row box"><b>${data.orders.length} طلب · جديد: ${data.orders.filter(o => o.status === 'new').length} · مبيعات مستلمة: ${sales} دج</b><span class="spacer"></span>
        <select id="filter" style="flex:0">${opt('', 'كل الحالات', filter)}${Object.entries(ST).map(([k, v]) => opt(k, v, filter)).join('')}</select>
        <button class="btn ghost" data-act="refresh">تحديث</button><button class="btn ghost" data-act="csv">تصدير Excel</button></div>` +
        (list.map(o => `<div class="box" data-id="${esc(o.id)}">
          <div class="row"><b dir="ltr">${esc(o.id)}</b><span class="muted">${new Date(o.date).toLocaleString('fr-DZ')}</span><span class="spacer"></span><b class="price">${o.total} دج</b></div>
          <p><b>${esc(o.name)}</b> · <a href="tel:${esc(o.phone)}" dir="ltr">${esc(o.phone)}</a></p>
          <p>${o.wilaya} ${esc(o.wilayaName)} — ${esc(o.commune)} (${o.type === 'desk' ? 'مكتب' : 'منزل'}) ${esc(o.address)}</p>
          <p dir="auto">${o.items.map(i => `${i.qty}× ${esc(i.name)}`).join(' ، ')} <span class="muted">· توصيل ${o.fee}</span></p>
          ${o.note ? `<p class="muted">📝 ${esc(o.note)}</p>` : ''}
          <div class="row"><select class="status">${Object.entries(ST).map(([k, v]) => opt(k, v, o.status)).join('')}</select>
          ${o.tracking ? `<b dir="ltr">📦 ${esc(o.tracking)}</b>${/^https:\/\//.test(o.label) ? `<a class="btn ghost" target="_blank" rel="noopener" href="${esc(o.label)}">البوليصة</a>` : ''}`
          : `<input class="commune" value="${esc(o.communeFr)}" dir="ltr" aria-label="البلدية عند الشركة">
            ${o.type === 'desk' && data.courier.provider === 'yalidine' ? '<input class="desk" placeholder="رقم المكتب">' : ''}
            <button class="btn" data-act="send">إرسال لشركة التوصيل</button>`}</div></div>`).join('') || '<p>ما كاين حتى طلب.</p>');
    },
    products() {
      return `<p class="muted">الأسعار الحالية تجريبية، بدلها ثم اضغط حفظ.</p>
      <div class="row box"><input type="number" id="all" placeholder="سعر موحد لكل المنتجات"><button class="btn ghost" data-act="allprice">طبق</button><button class="btn ghost" data-act="add">+ منتج جديد</button></div>
      ${data.products.map((p, i) => `<div class="box prod" data-i="${i}"><label title="بدل الصورة" style="cursor:pointer"><img src="${esc(p.img)}" alt=""><input type="file" accept="image/*" hidden></label>
        <input data-f="name" value="${esc(p.name)}" aria-label="الاسم"><input data-f="price" type="number" min="0" value="${p.price}" aria-label="السعر">
        <select data-f="cat">${Object.entries(data.cats).map(([k, v]) => opt(k, v, p.cat)).join('')}</select>
        <div class="row"><select data-f="frame">${opt('black', 'إطار أسود', p.frame || 'black')}${opt('white', 'إطار أبيض', p.frame)}</select><label class="opt"><input data-f="active" type="checkbox"${p.active !== false ? ' checked' : ''}>متوفر</label><button data-act="del">🗑️</button></div></div>`).join('')}
      <button class="btn" data-act="saveProducts">حفظ المنتجات</button>`;
    },
    delivery() {
      return `<p class="muted">أسعار تجريبية: عوضها بتسعيرة شركة التوصيل تاعك.</p><div class="box" style="overflow-x:auto"><table><tr><th>الولاية</th><th>منزل</th><th>مكتب</th><th>متوفر</th></tr>
      ${GEO.map(w => { const d = data.delivery[w[0]] || { home: 0, desk: 0, on: false }; return `<tr data-w="${w[0]}"><td>${w[0]} ${w[1]}</td><td><input type="number" class="h" value="${d.home}"></td><td><input type="number" class="d" value="${d.desk}"></td><td><input type="checkbox" class="on"${d.on !== false ? ' checked' : ''}></td></tr>`; }).join('')}</table></div>
      <button class="btn" data-act="saveDelivery">حفظ الأسعار</button>`;
    },
    courier() {
      const c = data.courier;
      return `<form class="box" id="cform">
      <label>الشركة<select name="provider">${opt('', 'بدون ربط', c.provider)}${opt('yalidine', 'Yalidine', c.provider)}${opt('ecotrack', 'شركة تخدم بـ Ecotrack (مثل DHD)', c.provider)}${opt('zr', 'ZR Express (Procolis — الحساب القديم)', c.provider)}${opt('webhook', 'شركة أخرى / Webhook', c.provider)}</select></label>
      <label data-for="yalidine">API ID<input name="id" dir="ltr" value="${esc(c.id)}" autocomplete="off"></label>
      <label data-for="yalidine ecotrack zr webhook">API Token<input name="token" dir="ltr" value="${esc(c.token)}" autocomplete="off"></label>
      <label data-for="zr">API Key<input name="key" dir="ltr" value="${esc(c.key)}" autocomplete="off"></label>
      <label data-for="ecotrack webhook">رابط الشركة (https)<input name="url" dir="ltr" value="${esc(c.url)}" placeholder="https://dhd.ecotrack.dz"></label>
      <label data-for="yalidine">ولاية الإرسال<select name="fromWilaya">${opt('', 'اختار', c.fromWilaya)}${GEO.map(w => opt(w[0], w[0] + ' ' + w[1], c.fromWilaya)).join('')}</select></label>
      <label class="opt"><input type="checkbox" name="parentNew"${c.parentNew !== false ? ' checked' : ''}>ابعث الولايات الجديدة (59–69) برمز الولاية الأم</label>
      <div class="row"><button class="btn">حفظ</button><button type="button" class="btn ghost" data-act="test">تجربة الاتصال</button></div></form>`;
    },
    shop() {
      const s = data.shop;
      return `<form class="box" id="sform"><label>انستغرام<input name="instagram" dir="ltr" value="${esc(s.instagram)}"></label>
      <label>رقم الهاتف<input name="phone" dir="ltr" value="${esc(s.phone)}"></label>
      <label>توصيل مجاني ابتداءً من (دج) — 0 = بدون<input name="freeFrom" type="number" value="${s.freeFrom || 0}"></label><button class="btn">حفظ</button></form>`;
    }
  };

  const fields = () => { const p = $('#cform [name=provider]').value; $$('#cform [data-for]').forEach(e => e.hidden = !e.dataset.for.split(' ').includes(p)); };
  const courierForm = () => { const f = $('#cform'); return { ...Object.fromEntries(new FormData(f)), parentNew: f.parentNew.checked }; };

  function draw() {
    $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button class="chip${k === tab ? ' on' : ''}" data-tab="${k}">${v}</button>`).join('');
    $('#view').innerHTML = views[tab]();
    if (tab === 'courier') { fields(); $('#cform [name=provider]').onchange = fields; $('#cform').onsubmit = e => { e.preventDefault(); run(async () => { await api('courier', courierForm()); await load(); }, 'تحفظت ✓'); }; }
    if (tab === 'shop') $('#sform').onsubmit = e => { e.preventDefault(); run(async () => { await api('shop', Object.fromEntries(new FormData(e.target))); await load(); }, 'تحفظت ✓'); };
  }

  function csv() {
    const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const rows = [['رقم', 'التاريخ', 'الاسم', 'الهاتف', 'الولاية', 'البلدية', 'العنوان', 'المنتجات', 'المجموع', 'الحالة', 'التتبع'],
      ...data.orders.map(o => [o.id, o.date, o.name, o.phone, o.wilayaName, o.commune, o.address, o.items.map(i => i.qty + 'x ' + i.name).join(' + '), o.total, ST[o.status], o.tracking])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
    a.download = 'orders.csv'; a.click();
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.tab) { tab = t.dataset.tab; say(''); return draw(); }
    const act = t.dataset.act; if (!act) return;
    const box = t.closest('.box');
    if (act === 'refresh') run(load);
    if (act === 'csv') csv();
    if (act === 'add') { data.products.unshift({ id: 'n' + Date.now().toString(36), name: 'منتج جديد', cat: 'art', price: 1800, img: 'img/logo.jpg', frame: 'black', active: true }); draw(); }
    if (act === 'del' && confirm('تحذف المنتج؟')) { data.products.splice(+box.dataset.i, 1); draw(); say('اضغط "حفظ المنتجات" باش يتأكد الحذف'); }
    if (act === 'allprice' && +$('#all').value > 0) { data.products.forEach(p => p.price = +$('#all').value); draw(); say('اضغط "حفظ المنتجات"'); }
    if (act === 'saveProducts') run(() => api('products', { products: data.products }), 'تحفظت المنتجات ✓');
    if (act === 'saveDelivery') run(async () => {
      const d = {}; $$('tr[data-w]').forEach(r => d[r.dataset.w] = { home: +r.querySelector('.h').value, desk: +r.querySelector('.d').value, on: r.querySelector('.on').checked });
      await api('delivery', { delivery: d }); data.delivery = d;
    }, 'تحفظت الأسعار ✓');
    if (act === 'test') run(() => api('courier-test', courierForm()), 'الاتصال ناجح ✓');
    if (act === 'send') {
      t.disabled = true;
      run(async () => {
        await api('send', { id: box.dataset.id, commune: box.querySelector('.commune').value, stopdeskId: box.querySelector('.desk')?.value });
        await load();
      }, 'تبعث الطلب ✓').finally(() => t.disabled = false);
    }
  });

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'filter') { filter = t.value; return draw(); }
    if (t.classList.contains('status')) return run(async () => { await api('status', { id: t.closest('.box').dataset.id, status: t.value }); await load(); });
    const row = t.closest('.prod'); if (!row) return;
    const p = data.products[+row.dataset.i];
    if (t.type === 'file' && t.files[0]) return run(async () => {
      const bmp = await createImageBitmap(t.files[0]), k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = bmp.width * k; c.height = bmp.height * k;
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      p.img = (await api('upload', { data: c.toDataURL('image/jpeg', .85) })).img; p.photo = ''; draw();
    }, 'تحملت الصورة، اضغط "حفظ المنتجات"');
    if (t.dataset.f) p[t.dataset.f] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? +t.value : t.value;
  });
})();
