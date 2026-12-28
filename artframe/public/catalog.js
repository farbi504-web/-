/* البيانات الافتراضية — تتبدل من لوحة التحكم. الأسعار تجريبية. */
(function (root) {
  const P = 1800;
  const list = [
    ['p01','Trust The Process','art'],['p02','I\'m Just a Girl — قلب','girls'],['p03','I Am Just a Girl — فيونكة','girls'],
    ['p04','Audi RS7','cars'],['p05','Ambiance Room','art'],['p06','Lionel Messi','football'],
    ['p07','Eminem','music'],['p08','Mona Lisa Money','art'],['p09','Porsche 911 Turbo S','cars'],
    ['p10','Nike Green','art'],['p11','George Russell F1','cars'],['p12','Barça Legacy','football'],
    ['p13','Skelestride Sneakers','art'],['p14','José Mourinho','football'],['p15','Drake — For All The Dogs','music'],
    ['p16','BMW M5 Competition','cars'],['p17','Porsche 911 GT3 RS','cars'],['p18','Porsche GT3 RS Black','cars']
  ].map(([id,name,cat]) => ({ id, name, cat, price: P, img: 'art/' + id + '.jpg', photo: 'img/' + id + '.jpg', frame: (id === 'p02' || id === 'p03') ? 'white' : 'black', active: true }));

  // أسعار التوصيل [للمنزل, للمكتب] حسب المنطقة
  const zones = [
    [[16],400,250],
    [[2,6,9,10,15,18,19,21,23,25,26,27,31,35,36,42,43,44,46,48],600,400],
    [[4,5,7,12,13,14,17,20,22,24,28,29,34,38,40,41,59,61,62,63,64,65,66,67,68,69],750,450],
    [[3,30,32,39,47,51,55,57,58,60],950,650],
    [[1,8,45,49,52],1100,800],
    [[11,33,37,50,53,54,56],1500,1100]
  ];
  const delivery = {};
  zones.forEach(([ws,h,d]) => ws.forEach(w => delivery[w] = { home: h, desk: d, on: true }));

  const data = {
    products: list, delivery,
    cats: { cars: 'سيارات', football: 'كرة القدم', music: 'موسيقى', art: 'فن وديكور', girls: 'للبنات' },
    shop: { instagram: 'artframe_mm', phone: '', freeFrom: 0 }
  };
  if (typeof module !== 'undefined') module.exports = data; else root.DEFAULTS = data;
})(this);
