// ==UserScript==
// @name         AgroHesab — hamısı bir yerdə
// @namespace    agrohesab-hamisi
// @version      3.8
// @description  Sayt açılanda: İzləmə tabı, Son = indi, İnterval = 5, sahə rəngləri bağlı, desktop görünüşü, yalnız mənim texnikalarım. Üstəlik xəritədə sahə ölçəndə "New measurement" yanında KML düyməsi — ölçülən sahəni KML faylı kimi yaddaşa endirir və ölçü çəkilərkən "↶ Geri" düyməsi — son nöqtəni silir və İzləmə panelində "Səpin yoxla" — kontur içində trayektoriya uzunluğu × aqreqat eni ilə işlənmiş sahə və boşluq yoxlaması (KML düyməsi "Sahələr" cədvəlində də var). Saytda heç nəyi dəyişmir.
// @match        https://agrohesab.primecotton.az/
// @match        https://agrohesab.primecotton.az/?*
// @match        https://agrohesab.primecotton.az/#*
// @updateURL    https://raw.githubusercontent.com/xelilabbasov005-byte/Cl-kh1/main/agrohesab.user.js
// @downloadURL  https://raw.githubusercontent.com/xelilabbasov005-byte/Cl-kh1/main/agrohesab.user.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// ===== 1-ci hissə: texnikalar, tarix, interval, görünüş =====
(function () {
  var TEXNIKALAR = ['22-AB-203', '90-N-869', '90-N-872', '22-T-948', '10-R-085', '10-R-347', '10-R-348', '90-K-811', '10-C-476'];
  var INTERVAL = 5; // saniyə

  function hazirdir() {
    return typeof window.izgridkk !== 'undefined' &&
      window.izgridkk.dataSource &&
      window.izgridkk.dataSource.data().length > 0 &&
      typeof window.$x === 'function';
  }

  // Desktop görünüşü: səhifəni 1280px enində göstər (telefon ekranına sığdırır)
  var vp = document.querySelector('meta[name=viewport]');
  if (!vp) { vp = document.createElement('meta'); vp.name = 'viewport'; document.head.appendChild(vp); }
  vp.content = 'width=1280';

  function sonIndi() {
    $x('#izehto').datetimepicker('setDate', new Date());
    // "Sahələri göstər" qatını (qırmızı/yaşıl sahələr) bağlı saxla
    if (window.saheler) window.saheler.visible = false;
    // İnterval = 5 saniyə (xəritədəki texnika mövqeləri tez yenilənsin)
    var nt = jQuery('#izrefresh').data('kendoNumericTextBox');
    if (nt) nt.value(INTERVAL);
    if (window.wsses && wsses.options) wsses.options.eventsTimeout = INTERVAL;
  }

  function tetbiqEt() {
    var ts = jQuery('#tabstrip').data('kendoTabStrip');
    if (ts) ts.select(3);
    // Sayt yüklənəndə tarixi özü sonradan yenidən yazır — ona görə bir neçə dəfə təkrarla
    sonIndi();
    [1500, 4000, 8000].forEach(function (ms) { setTimeout(sonIndi, ms); });
    izgridkk.dataSource.filter({
      logic: 'or',
      filters: TEXNIKALAR.map(function (dn) { return { field: 'DN', operator: 'eq', value: dn }; })
    });
  }

  var cehd = 0;
  var t = setInterval(function () {
    cehd++;
    if (hazirdir()) { clearInterval(t); tetbiqEt(); }
    else if (cehd > 1200) { clearInterval(t); } // 10 dəqiqəyə qədər gözlə
  }, 500);
})();

// ===== 2-ci hissə: ölçülən sahəni KML kimi endir (xəritədəki ölçü + Sahələr cədvəli) =====
(function () {
  'use strict';

  function hazirdir() {
    return window.saheler && typeof window.saheler.queryFeatures === 'function' &&
      typeof window.jQuery === 'function' && jQuery('#mced').data('kendoGrid') &&
      jQuery('#mced .k-grid-toolbar').length > 0;
  }

  function xml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fayladi(s) {
    return String(s || 'sahe').replace(/[^0-9A-Za-zƏəÖöÜüĞğİıŞşÇç _.-]/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'sahe';
  }
  function tarix(d) {
    if (!d) return '';
    var t = new Date(d);
    return isNaN(t) ? '' : t.toLocaleString('az-AZ');
  }

  // Esri polygon halqaları: xarici halqa saat əqrəbi istiqamətində, deşiklər əksinə
  function isareliSahe(r) {
    var s = 0;
    for (var i = 0, n = r.length; i < n; i++) {
      var a = r[i], b = r[(i + 1) % n];
      s += (b[0] - a[0]) * (b[1] + a[1]);
    }
    return s; // > 0 → saat əqrəbi istiqamətində (xarici)
  }
  function halqaKml(r) {
    var pts = r.slice();
    var f = pts[0], l = pts[pts.length - 1];
    if (f[0] !== l[0] || f[1] !== l[1]) pts.push(f);
    return '<LinearRing><coordinates>' + pts.map(function (p) { return p[0].toFixed(7) + ',' + p[1].toFixed(7) + ',0'; }).join(' ') + '</coordinates></LinearRing>';
  }
  function poliqonlar(rings) {
    var xarici = [];
    rings.forEach(function (r) {
      if (r.length < 3) return;
      if (isareliSahe(r) > 0 || !xarici.length) xarici.push({ out: r, ic: [] });
      else xarici[xarici.length - 1].ic.push(r);
    });
    return xarici.map(function (p) {
      return '<Polygon><tessellate>1</tessellate><outerBoundaryIs>' + halqaKml(p.out) + '</outerBoundaryIs>' +
        p.ic.map(function (h) { return '<innerBoundaryIs>' + halqaKml(h) + '</innerBoundaryIs>'; }).join('') + '</Polygon>';
    }).join('');
  }

  var SAHELER = ['OBJECTID', 'kod', 'ad', 'avtoad', 'isAd', 'DistrictName', 'VillageName', 'sahe', 'metod', 'vez', 'QosquEn', 'basla', 'son', 'Square', 'geozona'];
  var BASLIQ = { OBJECTID: 'İD', kod: 'Kod', ad: 'Ad.S.A.', avtoad: 'Texnika', isAd: 'İş', DistrictName: 'Rayon', VillageName: 'Kənd',
    sahe: 'Sahə (ha)', metod: 'Ölçmə metodu', vez: 'Vəziyyət', QosquEn: 'Qoşqu eni (m)', basla: 'Başlama', son: 'Son', Square: 'Müqavilə sahəsi (ha)', geozona: 'Geozona sahəsi (ha)' };

  function placemark(f) {
    var a = f.attributes;
    var ad = (a.kod || a.OBJECTID) + ' — ' + (a.ad || '') + ' — ' + (a.sahe != null ? a.sahe + ' ha' : '');
    var ext = SAHELER.map(function (k) {
      var v = (k === 'basla' || k === 'son') ? tarix(a[k]) : a[k];
      return '<Data name="' + xml(BASLIQ[k]) + '"><value>' + xml(v) + '</value></Data>';
    }).join('');
    var g = poliqonlar(f.geometry.rings);
    if (g.indexOf('<Polygon>') !== g.lastIndexOf('<Polygon>')) g = '<MultiGeometry>' + g + '</MultiGeometry>';
    return '<Placemark><name>' + xml(ad) + '</name><styleUrl>#sahe</styleUrl><ExtendedData>' + ext + '</ExtendedData>' + g + '</Placemark>';
  }

  function kmlBas(basliq) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>' + xml(basliq) + '</name>' +
      '<Style id="sahe"><LineStyle><color>ff00ffff</color><width>2</width></LineStyle><PolyStyle><color>4000ff00</color></PolyStyle></Style>';
  }
  function kmlYarat(features, basliq) {
    return kmlBas(basliq) + features.map(placemark).join('\n') + '</Document></kml>';
  }

  function endir(metn, ad) {
    var blob = new Blob([metn], { type: 'application/vnd.google-earth.kml+xml' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = ad; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
  }

  async function kmlEndir() {
    var grid = jQuery('#mced').data('kendoGrid');
    var secilen = grid.select().toArray().map(function (tr) { return grid.dataItem(tr); }).filter(Boolean);
    var setirler = secilen;
    if (!setirler.length) {
      var sehife = grid.dataSource.view();
      if (!sehife.length) { alert('Cədvəldə sahə yoxdur.'); return; }
      if (!confirm('Sətir seçilməyib. Bu səhifədəki ' + sehife.length + ' sahənin hamısı KML-ə yazılsın?')) return;
      setirler = sehife.toJSON ? sehife.toJSON() : sehife;
    }
    var idler = setirler.map(function (r) { return r.OBJECTID; }).filter(function (x) { return x != null; });
    if (!idler.length) { alert('Sahə İD-si tapılmadı.'); return; }
    var d = UI.duyme; d.textContent = 'KML…'; d.style.pointerEvents = 'none';
    try {
      var r = await saheler.queryFeatures({
        where: 'OBJECTID IN (' + idler.join(',') + ')', returnGeometry: true,
        outSpatialReference: { wkid: 4326 }, outFields: SAHELER
      });
      var fs = r.features.filter(function (f) { return f.geometry && f.geometry.rings && f.geometry.rings.length; });
      if (!fs.length) { alert('Bu sahə(lər)in konturu yoxdur.'); return; }
      var ad = fs.length === 1
        ? fayladi((fs[0].attributes.kod || fs[0].attributes.OBJECTID) + '_' + (fs[0].attributes.ad || '')) + '.kml'
        : 'saheler_' + new Date().toISOString().slice(0, 10) + '_' + fs.length + '.kml';
      endir(kmlYarat(fs, ad.replace(/\.kml$/, '')), ad);
      if (fs.length < idler.length) alert((idler.length - fs.length) + ' sahənin konturu yoxdur, KML-ə düşmədi.');
    } catch (e) {
      alert('KML alınmadı: ' + (e && e.message ? e.message : e) + '\nSayta yenidən daxil olmaq lazım ola bilər.');
    } finally { d.textContent = 'KML'; d.style.pointerEvents = ''; }
  }


  // ---------- xəritədə ölçülən sahə (Sahənin ölçülməsi aləti) ----------
  function olcuVidceti() {
    if (!window.mapview || !mapview.ui) return null;
    var hamisi = [];
    ['top-right', 'top-left', 'bottom-right', 'bottom-left', 'manual'].forEach(function (p) {
      try { hamisi = hamisi.concat(mapview.ui.getComponents(p) || []); } catch (e) { }
    });
    return hamisi.find(function (c) { return c && c.declaredClass === 'esri.widgets.AreaMeasurement2D'; }) || null;
  }
  // ölçmə alətinin daxili hissələri (ArcGIS 4.30): tool._vertices[].coord, tool._draw.activeAction
  function olcuAleti(w) { return w && w.viewModel && w.viewModel.tool || null; }
  function noqteler(w) {
    var t = olcuAleti(w);
    var v = t && Array.isArray(t._vertices) ? t._vertices : [];
    return v.map(function (x) {
      var c = x && x.coord;
      if (!c) return null;
      return Array.isArray(c) ? [c[0], c[1]] : (c.x != null ? [c.x, c.y] : null);
    }).filter(Boolean);
  }
  function olcuGeometriyasi(w) {
    var vm = w && w.viewModel;
    if (!vm) return null;
    // telefonda iki dəfə toxunuş ölçünü həmişə "bitmiş" etmir — 3 və daha çox nöqtə varsa, kontur hazır sayılır
    if (vm.state !== 'measured' && !(vm.state === 'measuring' && noqteler(w).length >= 3)) return null;
    var g = vm.measurement && vm.measurement.geometry;
    if (g && g.rings && g.rings.length && g.rings[0].length >= 3) return g;
    var n = noqteler(w);
    if (n.length < 3) return null;
    return { type: 'polygon', rings: [n.concat([n[0]])], spatialReference: mapview.spatialReference };
  }
  function geriAl() {
    var t = olcuAleti(olcuVidceti());
    var act = t && t._draw && t._draw.activeAction;
    if (act && typeof act.undo === 'function') {
      var ola = typeof act.canUndo === 'function' ? act.canUndo() : act.canUndo;
      if (ola === false) return;
      act.undo();
      return;
    }
    alert('Geri almaq yalnız ölçü çəkilərkən işləyir. Ölçü bitibsə, nöqtələri sürüşdürüb düzəldə bilərsiniz.');
  }
  function esriYukle(mods) {
    return new Promise(function (res, rej) { window.require(mods, function () { res([].slice.call(arguments)); }, rej); });
  }
  async function olcuKmlEndir() {
    var w = olcuVidceti(), g = olcuGeometriyasi(w);
    if (!g) { alert('Əvvəl xəritədə sahəni ölçün (nöqtələri qoyub iki dəfə klikləyin).'); return; }
    try {
      var m = await esriYukle(['esri/geometry/projection', 'esri/geometry/SpatialReference', 'esri/geometry/geometryEngine']);
      var projection = m[0], SR = m[1], ge = m[2];
      await projection.load();
      if (!g.declaredClass) { var P = (await esriYukle(['esri/geometry/Polygon']))[0]; g = new P({ rings: g.rings, spatialReference: g.spatialReference }); }
      var g84 = g.spatialReference && g.spatialReference.wkid === 4326 ? g : projection.project(g, new SR({ wkid: 4326 }));
      var ha = Math.abs(ge.geodesicArea(g84, 'hectares'));
      var per = ge.geodesicLength(g84, 'meters');
      var indi = new Date();
      var vaxt = indi.toLocaleString('az-AZ');
      var ad = 'Ölçü ' + ha.toFixed(2) + ' ha';
      var f = {
        attributes: { ad: ad, sahe: ha.toFixed(2), perimetr: per.toFixed(1), vaxt: vaxt },
        geometry: { rings: g84.rings }
      };
      var pm = '<Placemark><name>' + xml(ad) + '</name><styleUrl>#sahe</styleUrl><ExtendedData>' +
        '<Data name="Sahə (ha)"><value>' + f.attributes.sahe + '</value></Data>' +
        '<Data name="Perimetr (m)"><value>' + f.attributes.perimetr + '</value></Data>' +
        '<Data name="Ölçmə vaxtı"><value>' + xml(vaxt) + '</value></Data></ExtendedData>' +
        poliqonlar(g84.rings) + '</Placemark>';
      var fayl = 'olcu_' + ha.toFixed(2).replace('.', ',') + 'ha_' +
        indi.getFullYear() + '-' + String(indi.getMonth() + 1).padStart(2, '0') + '-' + String(indi.getDate()).padStart(2, '0') + '_' +
        String(indi.getHours()).padStart(2, '0') + '-' + String(indi.getMinutes()).padStart(2, '0') + '.kml';
      endir(kmlBas(fayl.replace(/\.kml$/, '')) + pm + '</Document></kml>', fayl);
    } catch (e) {
      alert('KML alınmadı: ' + (e && e.message ? e.message : e));
    }
  }
  function duymeYarat(sinif, metn, reng, f) {
    var b = document.createElement('button');
    b.className = sinif; b.type = 'button'; b.textContent = metn;
    b.style.cssText = 'flex:0 0 auto;margin:0;padding:0 12px;min-height:32px;border:0;border-radius:2px;background:' + reng + ';color:#fff;font-size:14px;cursor:pointer;white-space:nowrap';
    b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); f(); };
    ['pointerdown', 'mousedown', 'touchstart'].forEach(function (ev) { b.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    return b;
  }
  function olcuDuymesi() {
    var w = olcuVidceti();
    if (!w || !w.container) return;
    var yer = w.container.querySelector('.esri-measurement-widget-content__actions');
    if (!yer) return; // "New measurement" sətri ölçü çəkilərkən də, bitəndən sonra da var
    yer.style.display = 'flex'; yer.style.flexDirection = 'row'; yer.style.alignItems = 'center'; yer.style.flexWrap = 'wrap'; yer.style.gap = '6px';
    var geri = w.container.querySelector('.agro-olcu-geri');
    if (!geri) { geri = duymeYarat('agro-olcu-geri', '↶ Geri', '#555', geriAl); geri.title = 'Son qoyulan nöqtəni sil'; }
    if (geri.parentNode !== yer) yer.appendChild(geri);
    var kml = w.container.querySelector('.agro-olcu-kml');
    if (!kml) { kml = duymeYarat('agro-olcu-kml', 'KML endir', '#2e7d32', olcuKmlEndir); kml.title = 'Ölçülən sahəni KML faylı kimi yaddaşa endir'; }
    if (kml.parentNode !== yer) yer.appendChild(kml);
    var nm = yer.querySelector('calcite-button');
    if (nm) { nm.style.flex = '1 1 auto'; nm.style.minWidth = '120px'; nm.style.height = 'auto'; } // dar ekranda yanındakı düymələr sığsın
    var vm = w.viewModel, cekilir = vm && vm.state === 'measuring' && noqteler(w).length > 0;
    geri.style.display = cekilir ? '' : 'none';
    kml.style.display = olcuGeometriyasi(w) ? '' : 'none';
  }
  setInterval(olcuDuymesi, 700);

  // "Səpin yoxla" düyməsi: İzləmə panelində, İnterval xanasının altında
  function sepinDuymesi() {
    if (document.getElementById('agro-sepin-btn')) return;
    var inp = document.getElementById('izrefresh');
    var tb = inp && inp.closest('.k-grid-toolbar, .k-toolbar');
    if (!tb) return;
    var setir = document.createElement('div');
    setir.style.cssText = 'flex-basis:100%;width:100%;margin-top:4px';
    var b = document.createElement('a');
    b.id = 'agro-sepin-btn'; b.href = '#'; b.className = 'k-button'; b.textContent = '📏 Səpin yoxla';
    b.title = 'Ölçmə aləti ilə çəkilmiş kontur içində trayektoriya uzunluğu × aqreqat eni';
    b.style.cssText = 'background:#1565c0;color:#fff;border-color:#1565c0;font-weight:600';
    b.onclick = function (e) { e.preventDefault(); sepinAc(); return false; };
    setir.appendChild(b);
    if (getComputedStyle(tb).display.indexOf('flex') >= 0) tb.style.flexWrap = 'wrap';
    tb.appendChild(setir);
  }
  setInterval(sepinDuymesi, 1500);

  // ---------- Səpin yoxla: kontur içində trayektoriya uzunluğu × aqreqat eni ----------
  var EN_ACAR = 'agrohesab_aqreqat_eni';
  function enOxu() { try { var v = parseFloat(localStorage.getItem(EN_ACAR)); return v > 0 ? v : 3.4; } catch (e) { return 3.4; } }
  function enYaz(v) { try { localStorage.setItem(EN_ACAR, String(v)); } catch (e) { } }

  // xəritədəki mavi trayektoriya qatları (sayt onları Texnikalar tabında "L"+id, İzləmə tabında "izl"+id adı ilə yaradır)
  function trayektoriyaQatlari() {
    if (!window.viewmap) return [];
    return viewmap.layers.toArray().filter(function (l) { return l && /^(L|izl)/.test(String(l.id)) && l.type === 'feature' && l.geometryType === 'polyline' && l.visible !== false; });
  }
  async function qatAdi(l) {
    try {
      if (window.avtos) {
        var a = avtos.find(function (x) { return 'L' + x.id === l.id; });
        if (a) return a.DN || a.Name || a.ad || l.id;
      }
      var r = await l.queryFeatures({ where: '1=1', outFields: ['ad'], returnGeometry: false, num: 1 });
      return (r.features[0] && r.features[0].attributes.ad) || l.id;
    } catch (e) { return l.id; }
  }

  var SP = {};
  function sepinPaneli() {
    if (SP.kok) { SP.kok.style.display = 'block'; return; }
    var k = SP.kok = document.createElement('div');
    k.style.cssText = 'position:fixed;left:50%;top:60px;transform:translateX(-50%);z-index:2147483000;background:#fff;color:#222;border:1px solid #888;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.35);padding:10px 12px;width:min(92vw,340px);font:14px system-ui,Arial,sans-serif';
    k.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b>Səpin yoxla</b>' +
      '<button type="button" data-x style="border:0;background:#c33;color:#fff;border-radius:4px;padding:2px 9px;font-size:15px">✕</button></div>' +
      '<label style="display:block;margin:4px 0">Aqreqat eni (m): <input data-en type="number" step="0.1" min="0.5" style="width:80px;font-size:15px;padding:2px 4px"></label>' +
      '<div style="font-size:12px;color:#555;margin:6px 0 2px">Texnika (xəritədəki mavi xətlər):</div>' +
      '<div data-tex style="max-height:120px;overflow:auto;border:1px solid #ddd;border-radius:4px;padding:4px"></div>' +
      '<button type="button" data-h style="margin-top:8px;width:100%;min-height:36px;border:0;border-radius:4px;background:#1565c0;color:#fff;font-size:15px">Hesabla</button>' +
      '<div data-n style="margin-top:8px;line-height:1.5"></div>';
    ['pointerdown', 'mousedown', 'touchstart', 'wheel'].forEach(function (ev) { k.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    document.body.appendChild(k);
    SP.en = k.querySelector('[data-en]'); SP.tex = k.querySelector('[data-tex]'); SP.net = k.querySelector('[data-n]');
    SP.en.value = enOxu();
    k.querySelector('[data-x]').onclick = function () { k.style.display = 'none'; };
    k.querySelector('[data-h]').onclick = sepinHesabla;
  }
  async function sepinAc() {
    sepinPaneli();
    SP.net.innerHTML = '';
    var qatlar = trayektoriyaQatlari();
    if (!qatlar.length) {
      SP.tex.innerHTML = '<i style="color:#b00">Xəritədə trayektoriya yoxdur. Əvvəl tarix aralığını seçib texnikanın trayektoriyasını açın.</i>';
      return;
    }
    SP.tex.innerHTML = '';
    for (var i = 0; i < qatlar.length; i++) {
      var ad = await qatAdi(qatlar[i]);
      var lb = document.createElement('label');
      lb.style.cssText = 'display:block;padding:2px 0';
      lb.innerHTML = '<input type="checkbox" checked> ' + xml(ad);
      lb.firstChild.dataset.qat = qatlar[i].id;
      SP.tex.appendChild(lb);
    }
  }
  async function sepinHesabla() {
    var en = parseFloat(String(SP.en.value).replace(',', '.'));
    if (!(en > 0)) { alert('Aqreqat enini düzgün yazın.'); return; }
    enYaz(en);
    var w = olcuVidceti(), g = olcuGeometriyasi(w);
    if (!g) { SP.net.innerHTML = '<span style="color:#b00">Əvvəl xəritədə "Sahənin ölçülməsi" aləti ilə sahənin konturunu çəkin (bitirmək üçün iki dəfə toxunun), sonra Hesabla basın.</span>'; return; }
    var secilen = [].slice.call(SP.tex.querySelectorAll('input[type=checkbox]:checked')).map(function (c) { return viewmap.findLayerById(c.dataset.qat); }).filter(Boolean);
    if (!secilen.length) { SP.net.innerHTML = '<span style="color:#b00">Ən azı bir texnika seçin.</span>'; return; }
    SP.net.textContent = 'Hesablanır…';
    try {
      var m = await esriYukle(['esri/geometry/projection', 'esri/geometry/SpatialReference', 'esri/geometry/geometryEngine', 'esri/geometry/Polygon']);
      var projection = m[0], SR = m[1], ge = m[2], Polygon = m[3];
      await projection.load();
      var wgs = new SR({ wkid: 4326 });
      if (!g.declaredClass) g = new Polygon({ rings: g.rings, spatialReference: g.spatialReference });
      var kontur = g.spatialReference && g.spatialReference.wkid === 4326 ? g : projection.project(g, wgs);
      var konturHa = Math.abs(ge.geodesicArea(kontur, 'hectares'));
      var uzunluq = 0, setir = [];
      for (var i = 0; i < secilen.length; i++) {
        var l = secilen[i];
        var r = await l.queryFeatures({ where: '1=1', returnGeometry: true, outSpatialReference: wgs });
        var u = 0;
        r.features.forEach(function (f) {
          var x = f.geometry;
          if (!x || !x.paths || !x.paths.length) return;
          if (x.spatialReference && x.spatialReference.wkid !== 4326) x = projection.project(x, wgs);
          var ic = ge.intersect(x, kontur);
          if (ic) u += ge.geodesicLength(ic, 'meters');
        });
        uzunluq += u;
        setir.push(xml(await qatAdi(l)) + ': ' + (u / 1000).toFixed(2) + ' km');
      }
      var islenen = uzunluq * en / 10000;
      var faiz = konturHa > 0 ? islenen / konturHa * 100 : 0;
      var ortaAra = uzunluq > 0 ? konturHa * 10000 / uzunluq : 0; // keçidlər arası orta məsafə
      var ferq = islenen - konturHa;
      var reng = faiz < 95 ? '#c62828' : (faiz > 110 ? '#ef6c00' : '#2e7d32');
      var hokm = faiz < 95 ? 'Boşluq qala bilər' : (faiz > 110 ? 'Üst-üstə düşmə var' : 'Normal');
      SP.net.innerHTML =
        '<div>Kontur sahəsi: <b>' + konturHa.toFixed(2) + ' ha</b></div>' +
        '<div>Kontur içində yol: <b>' + (uzunluq / 1000).toFixed(2) + ' km</b></div>' +
        (setir.length > 1 ? '<div style="font-size:12px;color:#555;padding-left:8px">' + setir.join('<br>') + '</div>' : '') +
        '<div>İşlənmiş sahə (yol × ' + en + ' m): <b>' + islenen.toFixed(2) + ' ha</b></div>' +
        '<div>Örtülmə: <b style="color:' + reng + '">' + faiz.toFixed(0) + '%</b> — <b style="color:' + reng + '">' + hokm + '</b></div>' +
        '<div>' + (ferq < 0 ? 'İşlənməmiş qalan: <b>' + (-ferq).toFixed(2) + ' ha</b>' : 'Artıq (təkrar) keçid: <b>' + ferq.toFixed(2) + ' ha</b>') + '</div>' +
        '<div>Keçidlər arası orta məsafə: <b>' + ortaAra.toFixed(2) + ' m</b> (aqreqat eni ' + en + ' m)</div>' +
        '<div style="font-size:11px;color:#666;margin-top:6px">Sahə başında dönmələr kontur içindədirsə, onlar da yola daxil olur və nəticəni bir az artırır. Konturu dönmə zolağını çıxmaqla çəkmək daha dəqiq nəticə verir. GPS-in yanlara sürüşməsi uzunluğa demək olar təsir etmir.</div>';
    } catch (e) {
      SP.net.innerHTML = '<span style="color:#b00">Hesablanmadı: ' + xml(e && e.message ? e.message : e) + '</span>';
    }
  }

  var UI = {};
  function qur() {
    if (document.getElementById('agro-kml-btn')) return;
    var b = document.createElement('a');
    b.id = 'agro-kml-btn'; b.className = 'k-button'; b.href = '#'; b.textContent = 'KML';
    b.title = 'Seçilmiş sahəni (seçilməyibsə, bu səhifədəkiləri) KML faylı kimi endir';
    b.style.cssText = 'margin-left:4px;font-weight:600';
    b.onclick = function (e) { e.preventDefault(); kmlEndir(); return false; };
    var geo = jQuery('#mced .k-grid-toolbar a[onclick*="SaheExport"]')[0];
    if (geo) geo.parentNode.insertBefore(b, geo.nextSibling);
    else jQuery('#mced .k-grid-toolbar')[0].appendChild(b);
    UI.duyme = b;
  }

  // test üçün (konsol): window.__agroKml
  window.__agroKml = { kmlYarat: kmlYarat, kmlEndir: kmlEndir, olcuKmlEndir: olcuKmlEndir, olcuDuymesi: olcuDuymesi, geriAl: geriAl, sepinAc: sepinAc, sepinHesabla: sepinHesabla };

  var cehd = 0;
  var t = setInterval(function () {
    cehd++;
    if (hazirdir()) { clearInterval(t); qur(); }
    else if (cehd > 1200) clearInterval(t);
  }, 500);
  // cədvəl yenidən çəkiləndə düymə itərsə, geri qoy
  setInterval(function () { if (hazirdir()) qur(); }, 3000);
})();
