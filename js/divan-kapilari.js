(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var DEPO_ANAHTARI = 'baki_divan_kapilari_durum_v2';
  var YAKIN_ADIMLAR = [1, 1.2, 1.45, 1.7];
  var ZAR_YUZ_ACILARI = {
    1: { x: 0, y: 0 },
    2: { x: 0, y: 90 },
    3: { x: -90, y: 0 },
    4: { x: 90, y: 0 },
    5: { x: 0, y: -90 },
    6: { x: 0, y: 180 }
  };

  var kokEl = null;
  var kuruldu = false;
  var hareketHalinde = false;
  var yakinIndeks = 0;
  var kameraEgim = 40;
  var kameraDonus = 0;
  var duzGorunum = false;
  var zarTur = 0;
  var kameraSuruklendi = false;
  var ziplayanOyuncuId = -1;
  var sayacZamanlayici = null;
  var sayacKalan = 0;
  var sayacToplam = 0;
  var sayacCalisiyor = false;

  var durum = null;

  /* --- Veri ve Güvenli DOM Yardımcıları --- */
  function oyunVerisiAl() {
    var s = window.SITE || {};
    var dk = s.divanKapilari || {};
    return {
      hayat: s.hayat || { portre: '', portreAlt: '' },
      beyitler: Array.isArray(s.beyitler) ? s.beyitler : [],
      ad: dk.ad || "Bâkî'nin Divan Kapıları",
      altBaslik: dk.altBaslik || '4 Oyunculu Masa Oyunu',
      bitisEkMuhur: typeof dk.bitisEkMuhur === 'number' ? dk.bitisEkMuhur : 3,
      meclisMuhur: typeof dk.meclisMuhur === 'number' ? dk.meclisMuhur : 3,
      muhurhaneMuhur: typeof dk.muhurhaneMuhur === 'number' ? dk.muhurhaneMuhur : 2,
      piyonlar: Array.isArray(dk.piyonlar) ? dk.piyonlar : [],
      gorevTurleri: dk.gorevTurleri || {},
      tahta: Array.isArray(dk.tahta) ? dk.tahta : [],
      fermanKartlari: Array.isArray(dk.fermanKartlari) ? dk.fermanKartlari : [],
      kaderIkbalKartlari: Array.isArray(dk.kaderIkbalKartlari) ? dk.kaderIkbalKartlari : [],
      meclisSorulari: Array.isArray(dk.meclisSorulari) ? dk.meclisSorulari : []
    };
  }

  function beyitBul(id) {
    var beyitler = oyunVerisiAl().beyitler;
    for (var i = 0; i < beyitler.length; i++) {
      if (Number(beyitler[i].id) === Number(id)) return beyitler[i];
    }
    return {
      id: id,
      misralar: ['[YER TUTUCU: 1. mısra]', '[YER TUTUCU: 2. mısra]'],
      anlam: '[YER TUTUCU]',
      mazmun: '[YER TUTUCU]',
      edebiSanat: '[YER TUTUCU]',
      yasakliKelime: '[YER TUTUCU]'
    };
  }

  function piyonBul(piyonId) {
    var liste = oyunVerisiAl().piyonlar;
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].id === piyonId) return liste[i];
    }
    return liste[0] || { id: 'divit', ad: 'Divit', renk: '#6E1423' };
  }

  function ikiHane(n) {
    var s = String(n);
    return s.length < 2 ? '0' + s : s;
  }

  function el(etiket, ozellikler, cocuklar) {
    var d = document.createElement(etiket);
    if (ozellikler) {
      Object.keys(ozellikler).forEach(function (k) {
        var v = ozellikler[k];
        if (v === undefined || v === null) return;
        if (k === 'className') d.className = v;
        else if (k === 'text') d.textContent = String(v);
        else if (k === 'disabled') d.disabled = Boolean(v);
        else if (k === 'value') d.value = String(v);
        else if (k.indexOf('on') === 0 && typeof v === 'function') {
          d.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          d.setAttribute(k, String(v));
        }
      });
    }
    if (Array.isArray(cocuklar)) {
      cocuklar.forEach(function (c) {
        if (c !== null && c !== undefined) {
          d.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        }
      });
    }
    return d;
  }

  function svgEl(etiket, ozellikler, cocuklar) {
    var d = document.createElementNS(SVG_NS, etiket);
    if (ozellikler) {
      Object.keys(ozellikler).forEach(function (k) {
        if (ozellikler[k] !== undefined && ozellikler[k] !== null) {
          d.setAttribute(k, String(ozellikler[k]));
        }
      });
    }
    if (Array.isArray(cocuklar)) {
      cocuklar.forEach(function (c) {
        if (c) d.appendChild(c);
      });
    }
    return d;
  }

  function hareketAzaltildiMi() {
    return window.FX && typeof window.FX.hareketAzaltildiMi === 'function'
      ? window.FX.hareketAzaltildiMi()
      : false;
  }

  /* --- GERÇEK ÇOK YÜZEYLİ 3B OSMANLI PİYON MODELLERİ (Saf CSS 3D Geometri) --- */
  function prizma3D(yuzSayisi, r, yukseklik, zTaban, renkler, kenar, ekstraDonus) {
    var grup = el('div', {
      className: 'm3d-katman',
      style: 'transform: translateZ(' + zTaban + 'px)' + (ekstraDonus ? ' ' + ekstraDonus : '') + ';'
    });
    var kenarG = (2 * r * Math.tan(Math.PI / yuzSayisi) + 0.7).toFixed(2);
    var aciAdim = 360 / yuzSayisi;

    for (var i = 0; i < yuzSayisi; i++) {
      var renk = renkler[i % renkler.length];
      grup.appendChild(
        el('div', {
          className: 'm3d-duvar',
          style:
            '--w:' +
            kenarG +
            'px; --h:' +
            yukseklik +
            'px; --renk:' +
            renk +
            '; --kenar:' +
            (kenar || 'rgba(255,240,184,0.45)') +
            '; transform: rotateZ(' +
            (i * aciAdim).toFixed(1) +
            'deg) translateY(' +
            r.toFixed(2) +
            'px) rotateX(-90deg);'
        })
      );
    }
    return grup;
  }

  function piramit3D(yuzSayisi, r, yukseklik, zTaban, renkler) {
    var grup = el('div', {
      className: 'm3d-katman',
      style: 'transform: translateZ(' + zTaban + 'px);'
    });
    var kenarG = (2 * r * Math.tan(Math.PI / yuzSayisi) + 0.9).toFixed(2);
    var egikBoy = Math.sqrt(r * r + yukseklik * yukseklik).toFixed(2);
    var icEgimDeg = (Math.atan2(r, yukseklik) * 180) / Math.PI;
    var aciAdim = 360 / yuzSayisi;

    for (var i = 0; i < yuzSayisi; i++) {
      grup.appendChild(
        el('div', {
          className: 'm3d-ucgen',
          style:
            '--w:' +
            kenarG +
            'px; --h:' +
            egikBoy +
            'px; --renk:' +
            renkler[i % renkler.length] +
            '; transform: rotateZ(' +
            (i * aciAdim).toFixed(1) +
            'deg) translateY(' +
            r.toFixed(2) +
            'px) rotateX(' +
            (-90 + icEgimDeg).toFixed(2) +
            'deg);'
        })
      );
    }
    return grup;
  }

  function kapak3D(cap, zYukseklik, renk, kenar) {
    return el('div', {
      className: 'm3d-kapak',
      style:
        '--d:' +
        cap +
        'px; --renk:' +
        renk +
        '; --kenar:' +
        (kenar || 'rgba(255,240,184,0.75)') +
        '; transform: translateZ(' +
        zYukseklik +
        'px);'
    });
  }

  function piyon3DModelUret(piyonId) {
    var altinTonlar = ['#F0C95A', '#D9AD38', '#BD8D1E', '#966A12', '#B5851A', '#DCBA4E'];
    var model = el('div', { className: 'dk-m3d' });

    /* Tüm taşların ortak 6 yüzeyli 3B pirinç/altın kaidesi (0 -> 6px) */
    model.appendChild(prizma3D(6, 11.5, 6, 0, altinTonlar, 'rgba(60,34,12,0.55)'));
    model.appendChild(kapak3D(24, 6, 'radial-gradient(circle at 35% 30%, #FFF4C8 0%, #C99824 68%, #7C5510 100%)'));

    if (piyonId === 'divit') {
      /* 3B Bordo Altıgen Hokka (6 -> 22px) + 3B Eğik Altın Kamış Kalem */
      var bordoTonlar = ['#A82238', '#8F192D', '#701222', '#520B17', '#6E1322', '#941C30'];
      model.appendChild(prizma3D(6, 8.2, 16, 6, bordoTonlar, 'rgba(255,228,164,0.42)'));
      model.appendChild(kapak3D(17, 22, 'radial-gradient(circle, #18080B 0%, #18080B 38%, #E0B542 42%, #8F192D 100%)'));
      /* Hokkanın içinden eğik yükselen 4 yüzeyli 3B altın kamış kalem */
      var kalem = el('div', {
        className: 'm3d-katman',
        style: 'transform: translateZ(19px) rotateZ(-28deg) rotateY(22deg);'
      });
      kalem.appendChild(prizma3D(4, 2.2, 24, 0, ['#FFF2BD', '#E6BC4C', '#BA8B1E', '#D4A432'], 'rgba(60,34,12,0.5)'));
      kalem.appendChild(piramit3D(4, 2.2, 7, 24, ['#FFF9E2', '#F5D27A', '#C99824', '#E8C252']));
      model.appendChild(kalem);
    } else if (piyonId === 'kandil') {
      /* 3B Pirinç Ayak + 6 Yüzeyli Kehribar Cam Fener + İçinde 3B Çapraz Alev + Altın Külah */
      model.appendChild(prizma3D(6, 4.5, 7, 6, altinTonlar, 'rgba(60,34,12,0.5)'));
      model.appendChild(kapak3D(18, 13, '#C99824'));
      var camTonlar = [
        'rgba(246, 152, 54, 0.84)',
        'rgba(217, 119, 43, 0.8)',
        'rgba(184, 88, 26, 0.78)',
        'rgba(156, 68, 18, 0.78)',
        'rgba(196, 100, 32, 0.8)',
        'rgba(232, 136, 48, 0.84)'
      ];
      model.appendChild(prizma3D(6, 8.2, 18, 13, camTonlar, '#F5D27A'));
      /* Cam fenerin tam içinde iki dik açılı 3B alev düzlemi */
      var alevGrup = el('div', { className: 'm3d-katman', style: 'transform: translateZ(16px);' }, [
        el('div', { className: 'm3d-alev-duzlem', style: 'transform: rotateX(-90deg);' }),
        el('div', { className: 'm3d-alev-duzlem', style: 'transform: rotateZ(90deg) rotateX(-90deg);' })
      ]);
      model.appendChild(alevGrup);
      model.appendChild(piramit3D(6, 9.2, 11, 31, altinTonlar));
      model.appendChild(
        el('div', { className: 'm3d-alem-kure', style: 'transform: translateZ(41px) rotateX(-90deg);' })
      );
    } else if (piyonId === 'lale') {
      /* 3B Altın Gövde + 2 Yana Açılan Yaprak + 6 Taç Yapraklı 3B Çanak İznik Lalesi */
      model.appendChild(prizma3D(4, 2.3, 13, 6, altinTonlar, 'rgba(60,34,12,0.45)'));
      /* İki yan yeşil yaprak */
      var yaprakGrup = el('div', { className: 'm3d-katman', style: 'transform: translateZ(10px);' });
      [0, 180].forEach(function (aci) {
        yaprakGrup.appendChild(
          el('div', {
            className: 'm3d-yaprak',
            style:
              '--w:9px; --h:16px; --renk:linear-gradient(180deg, #2D8A7E 0%, #174E49 100%); transform: rotateZ(' +
              aci +
              'deg) translateY(3px) rotateX(-132deg);'
          })
        );
      });
      model.appendChild(yaprakGrup);

      /* 6 Taç Yapraklı 3B İznik Turkuazı Lale Çanağı (19 -> 39px) */
      var tacGrup = el('div', { className: 'm3d-katman', style: 'transform: translateZ(18px);' });
      var laleTonlar = [
        'linear-gradient(180deg, #42BDB6 0%, #1E7E7C 68%, #10494A 100%)',
        'linear-gradient(180deg, #32A6A0 0%, #176A69 68%, #0E3E40 100%)',
        'linear-gradient(180deg, #278C88 0%, #135858 68%, #0B3335 100%)'
      ];
      for (var p = 0; p < 6; p++) {
        tacGrup.appendChild(
          el('div', {
            className: 'm3d-yaprak',
            style:
              '--w:12px; --h:22px; --renk:' +
              laleTonlar[p % laleTonlar.length] +
              '; transform: rotateZ(' +
              p * 60 +
              'deg) translateY(3.6px) rotateX(-106deg);'
          })
        );
      }
      /* Çanağın ortasında altın tohum çekirdeği */
      tacGrup.appendChild(
        el('div', { className: 'm3d-alem-kure', style: 'transform: translateZ(7px) rotateX(-90deg);' })
      );
      model.appendChild(tacGrup);
    } else if (piyonId === 'ney') {
      /* 3B Eğik 6 Yüzeyli Boğumlu Kamış Ney + Koyu Başpare */
      var kamisTonlar = ['#DFB25C', '#C9963E', '#AD7928', '#8C5F1C', '#A67226', '#D4A44D'];
      var neyGrup = el('div', {
        className: 'm3d-katman',
        style: 'transform: translateZ(5px) rotateZ(20deg) rotateY(15deg);'
      });
      neyGrup.appendChild(prizma3D(6, 3.6, 32, 0, kamisTonlar, 'rgba(62,36,12,0.5)'));
      /* 3B Boğum halkaları */
      neyGrup.appendChild(kapak3D(9.2, 11, '#F5D27A', '#5C3D12'));
      neyGrup.appendChild(kapak3D(9.2, 22, '#F5D27A', '#5C3D12'));
      /* Koyu boynuz başpare */
      neyGrup.appendChild(prizma3D(6, 4.1, 7, 32, ['#3E2416', '#2B170D', '#1D0F08', '#24130A', '#321D11', '#4A2C1B'], '#F5D27A'));
      neyGrup.appendChild(kapak3D(9.2, 39, '#1A0E08', '#F5D27A'));
      model.appendChild(neyGrup);
    } else if (piyonId === 'muhur') {
      /* 3B Osmanlı Padişah Mührü: Geniş Pirinç Taban + İnce Sap + 6 Yüzeyli Lacivert Mücevher Baş */
      model.appendChild(prizma3D(6, 8.8, 7, 6, altinTonlar, 'rgba(60,34,12,0.5)'));
      model.appendChild(kapak3D(18, 13, '#F0C95A'));
      model.appendChild(prizma3D(6, 4.4, 12, 13, altinTonlar, 'rgba(60,34,12,0.45)'));
      model.appendChild(kapak3D(14, 25, '#FFF0B8'));
      /* 3B Lacivert Mücevher Topuz (Alt piramit + Üst piramit = gerçek 3B elmas baş) */
      var lapisTonlar = ['#305DA6', '#224682', '#173363', '#102447', '#1B3A6E', '#2A5396'];
      model.appendChild(prizma3D(6, 6.8, 7, 25, lapisTonlar, '#F5D27A'));
      model.appendChild(piramit3D(6, 7.0, 8, 32, lapisTonlar));
      model.appendChild(
        el('div', { className: 'm3d-alem-kure', style: 'transform: translateZ(39px) rotateX(-90deg);' })
      );
    } else {
      /* 3B Dilimli Osmanlı Kubbesi: 6 Yüzeyli Kasnak + 6 Dilimli Kubbe + Altın Alem */
      var kasnakTonlar = ['#274A84', '#1E3C6E', '#162D54', '#102140', '#1A3461', '#23447A'];
      model.appendChild(prizma3D(6, 9.2, 12, 6, kasnakTonlar, '#F5D27A'));
      model.appendChild(kapak3D(20, 18, '#C9A227'));
      model.appendChild(piramit3D(6, 9.6, 17, 18, ['#325FA8', '#254A87', '#1A3869', '#13294F', '#1E3E73', '#2B5396']));
      /* Tepedeki 3B altın alem */
      model.appendChild(prizma3D(4, 1.1, 8, 34, altinTonlar, 'none'));
      model.appendChild(
        el('div', { className: 'm3d-alem-kure', style: 'transform: translateZ(41px) rotateX(-90deg);' })
      );
    }

    return model;
  }

  function piyonSvgUret(piyonId) {
    var yollar = {
      divit: 'M19 3 L9 13 L6 20 L13 17 L21 7 Z M8 14 L12 18',
      kandil: 'M12 3 V7 M12 7 C8 11 8 15 12 17 C16 15 16 11 12 7 Z M8 17 H16 L14 21 H10 Z',
      lale: 'M12 21 V13 M12 13 C7 13 6 8 8 4 C10 7 11 7 12 4 C13 7 14 7 16 4 C18 8 17 13 12 13 Z',
      ney: 'M5 19 L19 5 M9 15 L10 14 M12 12 L13 11 M15 9 L16 8',
      muhur: 'M12 4 C14.5 4 15.5 6 14 9 L16 14 H8 L10 9 C8.5 6 9.5 4 12 4 Z M6 16 H18 V19 H6 Z',
      kubbe: 'M4 19 H20 M5 19 V14 C5 9 9 6 12 4 C15 6 19 9 19 14 V19 M12 4 V2'
    };
    return svgEl(
      'svg',
      { viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      [
        svgEl('path', {
          d: yollar[piyonId] || yollar.divit,
          stroke: 'currentColor',
          'stroke-width': '1.8',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        })
      ]
    );
  }

  function koseIkonSvg(kod) {
    var dYol = {
      baslangic: 'M12 3 L14.5 8.5 L20 6.5 L18 12 L21 15 L15.5 16 L12 21 L8.5 16 L3 15 L6 12 L4 6.5 L9.5 8.5 Z',
      meclis: 'M4 19 H20 M6 19 V11 C6 8 9 5 12 4 C15 5 18 8 18 11 V19 M10 19 V13 H14 V19',
      tefekkur: 'M15 4 A8 8 0 1 0 20 15 A6.2 6.2 0 1 1 15 4 Z',
      muhurhane: 'M12 4 C14.5 4 15.5 6.5 14 9.5 L16 14 H8 L10 9.5 C8.5 6.5 9.5 4 12 4 Z M6 16 H18 V19 H6 Z'
    };
    return svgEl('svg', { viewBox: '0 0 24 24', fill: 'none', class: 'dk-kose-ikon', 'aria-hidden': 'true' }, [
      svgEl('path', {
        d: dYol[kod] || dYol.baslangic,
        stroke: 'currentColor',
        'stroke-width': '1.5',
        'stroke-linejoin': 'round'
      })
    ]);
  }

  function zarSvgUret(deger) {
    var noktalar = {
      1: [[18, 18]],
      2: [[10, 10], [26, 26]],
      3: [[10, 10], [18, 18], [26, 26]],
      4: [[10, 10], [26, 10], [10, 26], [26, 26]],
      5: [[10, 10], [26, 10], [18, 18], [10, 26], [26, 26]],
      6: [[10, 9], [26, 9], [10, 18], [26, 18], [10, 27], [26, 27]]
    };
    var liste = noktalar[deger] || noktalar[1];
    return svgEl(
      'svg',
      { viewBox: '0 0 36 36', width: '34', height: '34', 'aria-hidden': 'true' },
      liste.map(function (p) {
        return svgEl('circle', { cx: String(p[0]), cy: String(p[1]), r: '3.2', fill: 'currentColor' });
      })
    );
  }

  function zarKupuUret() {
    var yuzler = [1, 2, 3, 4, 5, 6].map(function (n) {
      return el('div', { className: 'dk-zar-yuz dk-zar-yuz--' + n }, [zarSvgUret(n)]);
    });
    return el('div', { className: 'dk-zar-3d-sahne' }, [
      el('div', { className: 'dk-zar-3d-kup', id: 'dk-zar-3d-kup' }, yuzler)
    ]);
  }

  function zarKupunuDondur(deger, yuvarlanarak) {
    var kup = document.getElementById('dk-zar-3d-kup');
    if (!kup) return;
    var hedef = ZAR_YUZ_ACILARI[deger] || ZAR_YUZ_ACILARI[1];
    if (yuvarlanarak && !hareketAzaltildiMi()) {
      zarTur += 1;
      var rx = hedef.x + zarTur * 360;
      var ry = hedef.y + zarTur * 360;
      kup.classList.add('is-atiliyor');
      kup.style.transform =
        'translateZ(68px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
      window.setTimeout(function () {
        kup.classList.remove('is-atiliyor');
        kup.style.transform =
          'translateZ(var(--zar-yari)) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
      }, 430);
    } else {
      kup.classList.remove('is-atiliyor');
      kup.style.transform =
        'translateZ(var(--zar-yari)) rotateX(' +
        (hedef.x + zarTur * 360) +
        'deg) rotateY(' +
        (hedef.y + zarTur * 360) +
        'deg)';
    }
  }

  function kameraDurumunuUygula() {
    var kamera = document.getElementById('dk-tahta-3d-kamera');
    var gorunumBtn = document.getElementById('dk-gorunum-dugme');
    var yakinEtiket = document.getElementById('dk-yakin-yuzde');
    if (!kamera) return;

    var etkinEgim = hareketAzaltildiMi() || duzGorunum ? 0 : kameraEgim;
    var etkinDonus = hareketAzaltildiMi() || duzGorunum ? 0 : kameraDonus;
    var olcek = YAKIN_ADIMLAR[yakinIndeks] || 1;

    kamera.classList.toggle('is-duz-gorunum', etkinEgim < 6);
    kamera.style.setProperty('--dk-egim', etkinEgim.toFixed(1) + 'deg');
    kamera.style.setProperty('--dk-donus', etkinDonus.toFixed(1) + 'deg');
    kamera.style.setProperty('--dk-olcek', String(olcek));

    if (gorunumBtn) {
      gorunumBtn.classList.toggle('is-etkin', !duzGorunum);
      gorunumBtn.textContent = duzGorunum ? '3B Masa' : 'Üstten Bakış';
    }
    if (yakinEtiket) {
      yakinEtiket.textContent = '%' + Math.round(olcek * 100);
    }
  }

  /* --- 24 Kutu (7x7) Izgara Koordinatı (Saat yönünde, tüm yazılar düz) --- */
  function kareIzgaraKonumu(no) {
    if (no <= 6) return { row: 1, col: no + 1 };
    if (no <= 11) return { row: no - 5, col: 7 };
    if (no <= 18) return { row: 7, col: 19 - no };
    return { row: 25 - no, col: 1 };
  }

  function tahtaBoyutuAl() {
    var t = oyunVerisiAl().tahta;
    return t.length > 0 ? t.length : 24;
  }

  /* --- Kalıcı Oyun Durumu (localStorage) --- */
  function varsayilanDurumUret() {
    var piyonlar = oyunVerisiAl().piyonlar;
    return {
      asama: 'kurulum', /* 'kurulum' | 'oyun' | 'bitti' */
      oyuncular: [
        { id: 0, ad: '1. Oyuncu', piyon: (piyonlar[0] && piyonlar[0].id) || 'divit', konum: 0, muhur: 0, beklemeTuru: 0, bitirdi: false },
        { id: 1, ad: '2. Oyuncu', piyon: (piyonlar[1] && piyonlar[1].id) || 'kandil', konum: 0, muhur: 0, beklemeTuru: 0, bitirdi: false },
        { id: 2, ad: '3. Oyuncu', piyon: (piyonlar[2] && piyonlar[2].id) || 'lale', konum: 0, muhur: 0, beklemeTuru: 0, bitirdi: false },
        { id: 3, ad: '4. Oyuncu', piyon: (piyonlar[3] && piyonlar[3].id) || 'ney', konum: 0, muhur: 0, beklemeTuru: 0, bitirdi: false }
      ],
      aktifIndeks: 0,
      sonZar: 1,
      sonOlay: 'Oyun başlamaya hazır. Oyuncuları belirleyip ilk zarı atın.',
      fermanSirasi: 0,
      kaderSirasi: 0,
      meclisSirasi: 0,
      aktifOlay: null
    };
  }

  function durumuKaydet() {
    try {
      window.localStorage.setItem(DEPO_ANAHTARI, JSON.stringify(durum));
    } catch (e) {}
  }

  function durumuYukle() {
    try {
      window.localStorage.removeItem('baki_divan_kapilari_durum_v1');
      var ham = window.localStorage.getItem(DEPO_ANAHTARI);
      if (!ham) return varsayilanDurumUret();
      var parsed = JSON.parse(ham);
      var maks = tahtaBoyutuAl();
      if (parsed && Array.isArray(parsed.oyuncular) && parsed.oyuncular.length === 4) {
        parsed.oyuncular.forEach(function (o) {
          o.konum = Math.max(0, Math.min(maks - 1, Number(o.konum) || 0));
        });
        return parsed;
      }
    } catch (e) {}
    return varsayilanDurumUret();
  }

  /* --- Geri Sayım Sayacı Yönetimi --- */
  function sayaciDurdur() {
    if (sayacZamanlayici) {
      window.clearInterval(sayacZamanlayici);
      sayacZamanlayici = null;
    }
    sayacCalisiyor = false;
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && sayacCalisiyor) {
      sayaciDurdur();
      var btn = document.getElementById('dk-sayac-baslat-btn');
      if (btn) btn.textContent = 'Devam Et';
    }
  });

  function sureMetni(sn) {
    var d = Math.floor(sn / 60);
    var s = sn % 60;
    return ikiHane(d) + ':' + ikiHane(s);
  }

  function sayacKutusuUret(toplamSaniye) {
    sayaciDurdur();
    sayacToplam = toplamSaniye;
    sayacKalan = toplamSaniye;

    var rakamEl = el('span', { className: 'dk-sayac-rakam', id: 'dk-sayac-rakam', text: sureMetni(toplamSaniye) });
    var dolguEl = el('div', { className: 'dk-sayac-dolgu', id: 'dk-sayac-dolgu' });
    var baslatBtn = el('button', {
      type: 'button',
      className: 'dk-sayac-btn',
      id: 'dk-sayac-baslat-btn',
      text: 'Süreyi Başlat'
    });
    var sifirlaBtn = el('button', {
      type: 'button',
      className: 'dk-sayac-btn',
      text: 'Sıfırla'
    });

    function ekranGuncelle() {
      rakamEl.textContent = sayacKalan > 0 ? sureMetni(sayacKalan) : '00:00';
      rakamEl.classList.toggle('is-bitti', sayacKalan <= 0);
      dolguEl.style.width = ((sayacKalan / Math.max(1, sayacToplam)) * 100).toFixed(1) + '%';
    }

    baslatBtn.addEventListener('click', function () {
      if (sayacCalisiyor) {
        sayaciDurdur();
        baslatBtn.textContent = 'Devam Et';
        return;
      }
      if (sayacKalan <= 0) sayacKalan = sayacToplam;
      sayacCalisiyor = true;
      baslatBtn.textContent = 'Duraklat';
      ekranGuncelle();
      sayacZamanlayici = window.setInterval(function () {
        sayacKalan = Math.max(0, sayacKalan - 1);
        ekranGuncelle();
        if (sayacKalan <= 0) {
          sayaciDurdur();
          baslatBtn.textContent = 'Tekrar Başlat';
        }
      }, 1000);
    });

    sifirlaBtn.addEventListener('click', function () {
      sayaciDurdur();
      sayacKalan = sayacToplam;
      baslatBtn.textContent = 'Süreyi Başlat';
      ekranGuncelle();
    });

    return el('div', { className: 'dk-sayac-kutu' }, [
      rakamEl,
      el('div', { className: 'dk-sayac-dugmeler' }, [baslatBtn, sifirlaBtn]),
      el('div', { className: 'dk-sayac-cubuk' }, [dolguEl])
    ]);
  }

  /* --- 24 Kutuluk "Masa Başında" 3B Tahta + 4 Köşede Oyuncular + Alt Kontrol Dock'u --- */
  function anaArayuzuInsaEt() {
    if (!kokEl) return;
    var veri = oyunVerisiAl();
    kokEl.textContent = '';

    var tahtaEl = el('div', {
      className: 'dk-tahta',
      id: 'dk-tahta',
      role: 'grid',
      'aria-label': '24 kutuluk Divan Kapıları tahtası'
    });

    veri.tahta.forEach(function (kare) {
      var pos = kareIzgaraKonumu(kare.no);
      var sinif = 'dk-kutu';
      var cocuklar = [];

      if (kare.tip === 'kose') {
        sinif += ' dk-kutu--kose dk-kutu--kose-' + kare.kod;
        cocuklar.push(koseIkonSvg(kare.kod));
        cocuklar.push(el('span', { className: 'dk-kose-ad', text: kare.ad }));
        cocuklar.push(el('span', { className: 'dk-kutu-alt', text: kare.alt }));
      } else if (kare.tip === 'ferman') {
        sinif += ' dk-kutu--ferman';
        cocuklar.push(el('span', { className: 'dk-kutu-gorev', text: kare.ad }));
        cocuklar.push(el('span', { className: 'dk-kutu-alt', text: kare.alt }));
      } else if (kare.tip === 'kader') {
        sinif += ' dk-kutu--kader';
        cocuklar.push(el('span', { className: 'dk-kutu-gorev', text: kare.ad }));
        cocuklar.push(el('span', { className: 'dk-kutu-alt', text: kare.alt }));
      } else {
        var gorev = veri.gorevTurleri[kare.gorev] || { kisaAd: 'Görev', muhur: 2 };
        sinif += ' dk-kutu--beyit dk-kutu--muhur-' + gorev.muhur;
        cocuklar.push(el('span', { className: 'dk-kutu-serit', 'aria-hidden': 'true' }));
        cocuklar.push(
          el('div', { className: 'dk-kutu-ust' }, [
            el('span', { className: 'dk-kutu-beyit-no', text: 'B-' + ikiHane(kare.beyitId) }),
            el('span', { className: 'dk-kutu-muhur', text: gorev.muhur + 'M' })
          ])
        );
        cocuklar.push(el('span', { className: 'dk-kutu-gorev', text: gorev.kisaAd }));
      }

      cocuklar.push(el('div', { className: 'dk-kutu-piyonlar', id: 'dk-piyon-yuva-' + kare.no }));

      var kutuEl = el(
        'button',
        {
          type: 'button',
          className: sinif,
          id: 'dk-kutu-' + kare.no,
          style: 'grid-row: ' + pos.row + '; grid-column: ' + pos.col + ';',
          'aria-label': kareErisimEtiketi(kare, veri),
          onClick: function () {
            if (kameraSuruklendi) return;
            if (!hareketHalinde && !durum.aktifOlay && durum.asama === 'oyun') {
              kareOnizlemesiAc(kare);
            }
          }
        },
        cocuklar
      );

      tahtaEl.appendChild(kutuEl);
    });

    /* Ortadaki Bâkî Görseli + Kadife 3B Zar Tepsisi */
    var portreKutu = el('div', { className: 'dk-merkez-portre-kutu' });
    var portreSrc = veri.hayat && typeof veri.hayat.portre === 'string' ? veri.hayat.portre.trim() : '';
    function portreYerTutucuEkle() {
      portreKutu.textContent = '';
      portreKutu.appendChild(
        svgEl(
          'svg',
          { viewBox: '0 0 160 200', preserveAspectRatio: 'none', fill: 'none', class: 'dk-portre-kemer-svg', 'aria-hidden': 'true' },
          [
            svgEl('path', {
              d: 'M8 194 V82 C8 42 42 18 80 6 C118 18 152 42 152 82 V194 Z',
              stroke: 'currentColor',
              'stroke-width': '1.2'
            })
          ]
        )
      );
      portreKutu.appendChild(el('span', { className: 'dk-portre-ad', text: 'Bâkî' }));
      portreKutu.appendChild(el('span', { className: 'dk-portre-yer-tutucu', text: '[YER TUTUCU: Bâkî Görseli]' }));
    }

    if (portreSrc) {
      var img = el('img', { alt: veri.hayat.portreAlt || 'Bâkî portresi' });
      img.addEventListener('error', portreYerTutucuEkle);
      img.src = portreSrc;
      portreKutu.appendChild(img);
    } else {
      portreYerTutucuEkle();
    }

    var koseYol = 'M2 36 V2 H36 M9 25 V9 H25';
    var merkezAlan = el('div', { className: 'dk-merkez-alan' }, [
      svgEl('svg', { viewBox: '0 0 38 38', fill: 'none', class: 'dk-merkez-kose dk-merkez-kose--su', 'aria-hidden': 'true' }, [
        svgEl('path', { d: koseYol, stroke: 'currentColor', 'stroke-width': '1.2' })
      ]),
      svgEl('svg', { viewBox: '0 0 38 38', fill: 'none', class: 'dk-merkez-kose dk-merkez-kose--sagu', 'aria-hidden': 'true' }, [
        svgEl('path', { d: koseYol, stroke: 'currentColor', 'stroke-width': '1.2' })
      ]),
      svgEl('svg', { viewBox: '0 0 38 38', fill: 'none', class: 'dk-merkez-kose dk-merkez-kose--sa', 'aria-hidden': 'true' }, [
        svgEl('path', { d: koseYol, stroke: 'currentColor', 'stroke-width': '1.2' })
      ]),
      svgEl('svg', { viewBox: '0 0 38 38', fill: 'none', class: 'dk-merkez-kose dk-merkez-kose--saga', 'aria-hidden': 'true' }, [
        svgEl('path', { d: koseYol, stroke: 'currentColor', 'stroke-width': '1.2' })
      ]),
      el('div', { className: 'dk-merkez-baslik-blok' }, [
        el('span', { className: 'dk-merkez-etiket', text: 'BÂKÎ KALAN KUBBE' }),
        el('h1', { className: 'dk-merkez-baslik', text: veri.ad })
      ]),
      el('div', { className: 'dk-merkez-orta-satir' }, [
        portreKutu,
        el('div', { className: 'dk-zar-tepsi', 'aria-label': '3B zar tepsisi' }, [zarKupuUret()])
      ]),
      el('p', { className: 'dk-merkez-alt-durum', id: 'dk-merkez-zar-metin', text: 'Masayı sürükleyerek çevirebilirsiniz.' })
    ]);
    tahtaEl.appendChild(merkezAlan);

    /* 28px Kalınlıklı 3B Ceviz Ahşap & Altın Tahta */
    var tahtaCerceve = el('div', { className: 'dk-tahta-cerceve', id: 'dk-tahta-cerceve' }, [
      el('div', { className: 'dk-tahta-golge', 'aria-hidden': 'true' }),
      el('div', { className: 'dk-tahta-yan dk-tahta-yan--on', 'aria-hidden': 'true' }),
      el('div', { className: 'dk-tahta-yan dk-tahta-yan--arka', 'aria-hidden': 'true' }),
      el('div', { className: 'dk-tahta-yan dk-tahta-yan--sol', 'aria-hidden': 'true' }),
      el('div', { className: 'dk-tahta-yan dk-tahta-yan--sag', 'aria-hidden': 'true' }),
      tahtaEl
    ]);
    var kameraEl = el('div', { className: 'dk-tahta-3d-kamera', id: 'dk-tahta-3d-kamera' }, [tahtaCerceve]);
    var kapsayiciEl = el('div', { className: 'dk-tahta-kapsayici', id: 'dk-tahta-kapsayici' }, [kameraEl]);

    /* Sürükleyerek 3B Masa Döndürme ve Eğim Kontrolü (Fare / Dokunmatik) */
    (function kameraSuruklemeKur() {
      var aktif = false;
      var pointerId = null;
      var basX = 0;
      var basY = 0;
      var basDonus = 0;
      var basEgim = 40;

      kapsayiciEl.addEventListener('pointerdown', function (e) {
        if (hareketAzaltildiMi() || (e.pointerType === 'mouse' && e.button !== 0)) return;
        aktif = true;
        kameraSuruklendi = false;
        pointerId = e.pointerId;
        basX = e.clientX;
        basY = e.clientY;
        basDonus = kameraDonus;
        basEgim = duzGorunum ? 0 : kameraEgim;
      });

      window.addEventListener(
        'pointermove',
        function (e) {
          if (!aktif || e.pointerId !== pointerId) return;
          var dx = e.clientX - basX;
          var dy = e.clientY - basY;
          if (!kameraSuruklendi && Math.hypot(dx, dy) > 7) {
            kameraSuruklendi = true;
            duzGorunum = false;
            kapsayiciEl.classList.add('is-surukleniyor');
          }
          if (!kameraSuruklendi) return;
          kameraDonus = basDonus + dx * 0.24;
          kameraEgim = Math.max(0, Math.min(54, basEgim - dy * 0.22));
          kameraDurumunuUygula();
        },
        { passive: true }
      );

      function bitir(e) {
        if (!aktif || (pointerId !== null && e.pointerId !== pointerId)) return;
        aktif = false;
        pointerId = null;
        kapsayiciEl.classList.remove('is-surukleniyor');
        if (kameraSuruklendi) {
          window.setTimeout(function () {
            kameraSuruklendi = false;
          }, 80);
        }
      }

      window.addEventListener('pointerup', bitir);
      window.addEventListener('pointercancel', bitir);
    })();

    /* Klavye 3B Kamera Kısayolları */
    window.addEventListener('keydown', function (e) {
      if (!document.body.classList.contains('ek-sekme-acik')) return;
      var modal = document.getElementById('dk-modal-arka');
      if (modal && !modal.hidden) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

      if (e.key === 'q' || e.key === 'Q') {
        duzGorunum = false;
        kameraDonus -= 24;
        kameraDurumunuUygula();
      } else if (e.key === 'e' || e.key === 'E') {
        duzGorunum = false;
        kameraDonus += 24;
        kameraDurumunuUygula();
      } else if (e.key === 'v' || e.key === 'V') {
        duzGorunum = !duzGorunum;
        kameraDurumunuUygula();
      } else if (e.key === 'r' || e.key === 'R') {
        duzGorunum = hareketAzaltildiMi();
        kameraEgim = 40;
        kameraDonus = 0;
        yakinIndeks = 0;
        kameraDurumunuUygula();
      }
    });

    /* Masanın 4 Köşesinde Oturan 4 Oyuncu Katmanı */
    var koltukKatmani = el('div', {
      className: 'dk-koltuk-katmani',
      id: 'dk-oyuncu-listesi',
      'aria-label': 'Masanın dört köşesindeki oyuncular'
    });

    /* Alt Merkez Floating Masa Dock'u */
    var yakinMetin = el('span', { className: 'dk-yakin-etiket', id: 'dk-yakin-yuzde', text: '%100' });
    function yakinUygula(yeniIndeks) {
      yakinIndeks = Math.max(0, Math.min(YAKIN_ADIMLAR.length - 1, yeniIndeks));
      kameraDurumunuUygula();
    }

    var altDock = el('div', { className: 'dk-masa-alt-dock' }, [
      el('p', { className: 'dk-son-olay', id: 'dk-son-olay', 'aria-live': 'polite' }),
      el('div', { className: 'dk-alt-eylem-satir' }, [
        el('button', {
          type: 'button',
          className: 'dk-masa-btn is-etkin',
          id: 'dk-gorunum-dugme',
          text: 'Üstten Bakış',
          onClick: function () {
            duzGorunum = !duzGorunum;
            if (!duzGorunum && kameraEgim < 14) kameraEgim = 40;
            kameraDurumunuUygula();
          }
        }),
        el('button', {
          type: 'button',
          className: 'dk-masa-btn',
          'aria-label': 'Masayı sola döndür',
          text: '⟲',
          onClick: function () {
            duzGorunum = false;
            kameraDonus -= 30;
            kameraDurumunuUygula();
          }
        }),
        el('button', {
          type: 'button',
          className: 'dk-masa-btn',
          'aria-label': 'Masayı sağa döndür',
          text: '⟳',
          onClick: function () {
            duzGorunum = false;
            kameraDonus += 30;
            kameraDurumunuUygula();
          }
        }),
        el('button', {
          type: 'button',
          className: 'dk-zar-at-dugme',
          id: 'dk-zar-at-dugme',
          text: 'Zar At',
          onClick: zarAtIslemi
        }),
        el('button', {
          type: 'button',
          className: 'dk-masa-btn',
          'aria-label': 'Tahtayı uzaklaştır',
          text: '−',
          onClick: function () {
            yakinUygula(yakinIndeks - 1);
          }
        }),
        yakinMetin,
        el('button', {
          type: 'button',
          className: 'dk-masa-btn',
          'aria-label': 'Tahtayı yakınlaştır',
          text: '+',
          onClick: function () {
            yakinUygula(yakinIndeks + 1);
          }
        }),
        el('button', {
          type: 'button',
          className: 'dk-masa-btn',
          id: 'dk-nasil-dugme',
          text: 'Nasıl Oynanır?',
          onClick: nasilOynanirAc
        }),
        el('button', {
          type: 'button',
          className: 'dk-masa-btn',
          id: 'dk-yeni-oyun-dugme',
          text: 'Yeni Oyun',
          onClick: yeniOyunBaslat
        })
      ])
    ]);

    var modalArka = el('div', {
      className: 'dk-modal-arka',
      id: 'dk-modal-arka',
      role: 'dialog',
      'aria-modal': 'true',
      hidden: 'hidden'
    });

    kokEl.appendChild(el('div', { className: 'dk-masa-sahne' }, [koltukKatmani, kapsayiciEl, altDock]));
    kokEl.appendChild(modalArka);
    kuruldu = true;
  }

  function kareErisimEtiketi(kare, veri) {
    if (kare.tip === 'beyit') {
      var g = veri.gorevTurleri[kare.gorev] || { kisaAd: 'Görev', muhur: 2 };
      return 'Kare ' + kare.no + ': Beyit ' + kare.beyitId + ', ' + g.kisaAd + ', ' + g.muhur + ' mühür';
    }
    return 'Kare ' + kare.no + ': ' + kare.ad;
  }

  /* --- Arayüzü Mevcut Duruma Göre Senkronla --- */
  function arayuzuGuncelle() {
    if (!kuruldu) return;
    var veri = oyunVerisiAl();
    var kareSayisi = tahtaBoyutuAl();
    var aktifOyuncu = durum.oyuncular[durum.aktifIndeks] || durum.oyuncular[0];

    /* 24 kutudaki 3B piyon figürlerini güncelle */
    var karePiyonSayilari = {};
    durum.oyuncular.forEach(function (o) {
      karePiyonSayilari[o.konum] = (karePiyonSayilari[o.konum] || 0) + 1;
    });

    for (var i = 0; i < kareSayisi; i++) {
      var yuva = document.getElementById('dk-piyon-yuva-' + i);
      var kutu = document.getElementById('dk-kutu-' + i);
      if (yuva) {
        yuva.textContent = '';
        yuva.classList.toggle('is-kalabalik', (karePiyonSayilari[i] || 0) > 2);
      }
      if (kutu) kutu.classList.toggle('is-aktif-kare', aktifOyuncu && aktifOyuncu.konum === i && durum.asama === 'oyun');
    }

    durum.oyuncular.forEach(function (o, idx) {
      var yuva = document.getElementById('dk-piyon-yuva-' + o.konum);
      var piyon = piyonBul(o.piyon);
      if (yuva) {
        var sirada = idx === durum.aktifIndeks && durum.asama === 'oyun';
        var zipliyor = o.id === ziplayanOyuncuId;
        yuva.appendChild(
          el(
            'span',
            {
              className:
                'dk-piyon-3d' +
                (sirada ? ' is-sirada' : '') +
                (zipliyor ? ' is-zipliyor' : ''),
              title: o.ad + ' (' + piyon.ad + ')'
            },
            [
              el('span', { className: 'dk-piyon-golge', 'aria-hidden': 'true' }),
              el('span', { className: 'dk-piyon-halka', 'aria-hidden': 'true' }),
              el('span', { className: 'dk-piyon-govde-sarmal', 'aria-hidden': 'true' }, [
                piyon3DModelUret(piyon.id)
              ])
            ]
          )
        );
      }
    });

    /* Masanın 4 köşesinde oturan oyuncu kartları */
    var listeEl = document.getElementById('dk-oyuncu-listesi');
    if (listeEl) {
      listeEl.textContent = '';
      durum.oyuncular.forEach(function (o, idx) {
        var piyon = piyonBul(o.piyon);
        var sirada = idx === durum.aktifIndeks && durum.asama === 'oyun';
        var durumMetni = sirada
          ? 'Sırada · Kare ' + o.konum
          : o.beklemeTuru > 0
            ? '1 tur bekleme'
            : 'Kare ' + o.konum + ' / ' + kareSayisi;

        listeEl.appendChild(
          el(
            'div',
            {
              className: 'dk-oyuncu-koltuk dk-oyuncu-koltuk--' + idx + (sirada ? ' is-sirada' : '')
            },
            [
              el('div', { className: 'dk-oyuncu-piyon-daire', style: 'background-color: ' + piyon.renk + ';' }, [
                piyonSvgUret(piyon.id)
              ]),
              el('div', {}, [
                el('span', { className: 'dk-oyuncu-ad', text: o.ad }),
                el('span', { className: 'dk-oyuncu-durum', text: durumMetni })
              ]),
              el('span', { className: 'dk-oyuncu-muhur', text: o.muhur + ' M' })
            ]
          )
        );
      });
    }

    var zarMetin = document.getElementById('dk-merkez-zar-metin');
    var sonOlay = document.getElementById('dk-son-olay');
    var zarBtn = document.getElementById('dk-zar-at-dugme');

    if (zarMetin) {
      var kare = veri.tahta[aktifOyuncu.konum];
      zarMetin.textContent =
        durum.asama === 'bitti'
          ? 'Oyun tamamlandı — sıralama sonuç ekranında.'
          : 'Sıra: ' +
            aktifOyuncu.ad +
            ' · ' +
            (kare ? (kare.tip === 'beyit' ? 'Beyit ' + ikiHane(kare.beyitId) : kare.ad) : 'Başlangıç');
    }
    if (sonOlay) {
      sonOlay.textContent = durum.sonOlay || '';
    }
    if (zarBtn) {
      zarBtn.disabled = hareketHalinde || durum.asama !== 'oyun' || Boolean(durum.aktifOlay);
      zarBtn.textContent =
        aktifOyuncu.beklemeTuru > 0 && durum.asama === 'oyun'
          ? 'Bekleme Turunu Geç (' + aktifOyuncu.ad + ')'
          : 'Zar At (' + aktifOyuncu.ad + ')';
    }
  }

  /* --- Modal Yardımcıları --- */
  function modalAc(icerikKart) {
    var arka = document.getElementById('dk-modal-arka');
    if (!arka) return;
    arka.textContent = '';
    arka.appendChild(icerikKart);
    arka.hidden = false;
  }

  function modalKapat() {
    sayaciDurdur();
    var arka = document.getElementById('dk-modal-arka');
    if (arka) {
      arka.hidden = true;
      arka.textContent = '';
    }
  }

  /* --- 1. KURULUM EKRANI (4 Oyuncu Adı + Farklı Piyon Seçimi) --- */
  function kurulumModaliniAc() {
    var veri = oyunVerisiAl();
    var seciliPiyonlar = durum.oyuncular.map(function (o) {
      return o.piyon;
    });
    var adlar = durum.oyuncular.map(function (o) {
      return o.ad;
    });

    var gridEl = el('div', { className: 'dk-kurulum-grid' });

    function kartlariCiz() {
      gridEl.textContent = '';
      for (var i = 0; i < 4; i++) {
        (function (idx) {
          var girdi = el('input', {
            type: 'text',
            className: 'dk-ad-girdi',
            value: adlar[idx],
            maxlength: '20',
            'aria-label': idx + 1 + '. oyuncunun adı'
          });
          girdi.addEventListener('input', function () {
            adlar[idx] = girdi.value;
          });

          var piyonSatir = el('div', { className: 'dk-piyon-secici' });
          veri.piyonlar.forEach(function (p) {
            var baskasiSecti = seciliPiyonlar.some(function (seciliId, bIdx) {
              return bIdx !== idx && seciliId === p.id;
            });
            var secili = seciliPiyonlar[idx] === p.id;

            piyonSatir.appendChild(
              el(
                'button',
                {
                  type: 'button',
                  className: 'dk-piyon-sec-btn' + (secili ? ' is-secili' : ''),
                  disabled: baskasiSecti,
                  onClick: function () {
                    seciliPiyonlar[idx] = p.id;
                    kartlariCiz();
                  }
                },
                [piyonSvgUret(p.id), p.ad]
              )
            );
          });

          gridEl.appendChild(
            el('div', { className: 'dk-kurulum-kart' }, [
              el('label', { className: 'dk-kurulum-etiket', text: idx + 1 + '. Oyuncu' }),
              girdi,
              piyonSatir
            ])
          );
        })(i);
      }
    }

    kartlariCiz();

    var baslatBtn = el('button', {
      type: 'button',
      className: 'eylem-dugme',
      text: 'Oyunu Başlat',
      onClick: function () {
        for (var i = 0; i < 4; i++) {
          var temizAd = (adlar[i] || '').trim();
          durum.oyuncular[i].ad = temizAd || i + 1 + '. Oyuncu';
          durum.oyuncular[i].piyon = seciliPiyonlar[i];
          durum.oyuncular[i].konum = 0;
          durum.oyuncular[i].muhur = 0;
          durum.oyuncular[i].beklemeTuru = 0;
          durum.oyuncular[i].bitirdi = false;
        }
        durum.aktifIndeks = 0;
        durum.asama = 'oyun';
        durum.aktifOlay = null;
        durum.sonOlay = durum.oyuncular[0].ad + ' için ilk zar bekleniyor.';
        durumuKaydet();
        modalKapat();
        arayuzuGuncelle();
      }
    });

    var nasilBtn = el('button', {
      type: 'button',
      className: 'dk-ikincil-dugme',
      text: 'Nasıl Oynanır?',
      onClick: nasilOynanirAc
    });

    modalAc(
      el('div', { className: 'dk-modal-kart' }, [
        el('div', { className: 'dk-modal-ust' }, [
          el('div', {}, [
            el('span', { className: 'dk-modal-etiket', text: '4 OYUNCULU MASA OYUNU' }),
            el('h2', { className: 'dk-modal-baslik', text: veri.ad })
          ]),
          el('span', { className: 'dk-muhur-etiket-buyuk', text: tahtaBoyutuAl() + ' Kutu' })
        ]),
        el('p', {
          className: 'dk-gorev-yonerge',
          text: 'Dört oyuncunun adını yazın ve her oyuncu için farklı bir piyon seçin. Oyun kaldığı yerden otomatik kaydedilir.'
        }),
        gridEl,
        el('div', { className: 'dk-modal-alt' }, [nasilBtn, baslatBtn])
      ])
    );
  }

  /* --- 2. ZAR ATMA VE PİYON HAREKETİ --- */
  function sirayiIlerlet() {
    durum.aktifOlay = null;
    durum.aktifIndeks = (durum.aktifIndeks + 1) % 4;
    durumuKaydet();
    modalKapat();
    arayuzuGuncelle();
  }

  function oyunuBitir(bitirenIndeks) {
    var veri = oyunVerisiAl();
    var oyuncu = durum.oyuncular[bitirenIndeks];
    oyuncu.konum = 0;
    oyuncu.bitirdi = true;
    oyuncu.muhur += veri.bitisEkMuhur;
    durum.asama = 'bitti';
    durum.aktifOlay = null;
    durum.sonOlay = oyuncu.ad + ' Bitiş karesine ulaştı ve +' + veri.bitisEkMuhur + ' ek mühür kazandı!';
    durumuKaydet();
    arayuzuGuncelle();
    sonucEkraniniAc();
  }

  function adimAdimTasi(oyuncuIndeks, adimSayisi, bitince) {
    var oyuncu = durum.oyuncular[oyuncuIndeks];
    if (adimSayisi === 0) {
      bitince(false);
      return;
    }

    var kareSayisi = tahtaBoyutuAl();
    var yon = adimSayisi > 0 ? 1 : -1;
    var kalan = Math.abs(adimSayisi);
    var bekleme = hareketAzaltildiMi() ? 0 : 230;

    function tekAdim() {
      if (kalan <= 0) {
        ziplayanOyuncuId = -1;
        arayuzuGuncelle();
        bitince(false);
        return;
      }
      kalan -= 1;
      ziplayanOyuncuId = oyuncu.id;

      if (yon > 0) {
        if (oyuncu.konum + 1 >= kareSayisi) {
          oyuncu.konum = 0;
          arayuzuGuncelle();
          ziplayanOyuncuId = -1;
          bitince(true);
          return;
        }
        oyuncu.konum += 1;
      } else {
        oyuncu.konum = Math.max(0, oyuncu.konum - 1);
      }

      arayuzuGuncelle();
      if (bekleme === 0) {
        tekAdim();
      } else {
        window.setTimeout(tekAdim, bekleme);
      }
    }

    tekAdim();
  }

  function zarAtIslemi() {
    if (hareketHalinde || durum.asama !== 'oyun' || durum.aktifOlay) return;
    var oyuncu = durum.oyuncular[durum.aktifIndeks];

    /* Tefekkür Köşesi bekleme turu */
    if (oyuncu.beklemeTuru > 0) {
      oyuncu.beklemeTuru -= 1;
      durum.sonOlay = oyuncu.ad + ' Tefekkür Köşesi nedeniyle bu turu bekledi; sıra sonraki oyuncuya geçti.';
      sirayiIlerlet();
      return;
    }

    hareketHalinde = true;
    arayuzuGuncelle();

    var zarSonuc = Math.floor(Math.random() * 6) + 1;
    var zarSuresi = hareketAzaltildiMi() ? 0 : 680;

    durum.sonZar = zarSonuc;
    zarKupunuDondur(zarSonuc, true);

    window.setTimeout(function () {
      durum.sonOlay = oyuncu.ad + ' zar attı: ' + zarSonuc + '.';
      arayuzuGuncelle();

      adimAdimTasi(durum.aktifIndeks, zarSonuc, function (turuTamamladi) {
        hareketHalinde = false;
        if (turuTamamladi) {
          oyunuBitir(durum.aktifIndeks);
          return;
        }
        kareOlayiniBaslat(oyuncu.konum);
      });
    }, zarSuresi);
  }

  /* --- 3. KARE OLAYLARI (Beyit, Ferman, Kader ve İkbal, 4 Köşe) --- */
  function kareOlayiniBaslat(kareNo) {
    var veri = oyunVerisiAl();
    var kare = veri.tahta[kareNo];
    if (!kare) {
      sirayiIlerlet();
      return;
    }

    if (kare.tip === 'beyit') {
      durum.aktifOlay = { tip: 'beyit', kareNo: kareNo };
      durumuKaydet();
      beyitGorevModaliniAc(kare);
      return;
    }

    if (kare.tip === 'ferman') {
      var fKart = veri.fermanKartlari[durum.fermanSirasi % Math.max(1, veri.fermanKartlari.length)];
      durum.fermanSirasi = (durum.fermanSirasi + 1) % Math.max(1, veri.fermanKartlari.length);
      durum.aktifOlay = { tip: 'ferman', kartId: fKart ? fKart.id : 1 };
      durumuKaydet();
      fermanModaliniAc(fKart);
      return;
    }

    if (kare.tip === 'kader') {
      var kKart = veri.kaderIkbalKartlari[durum.kaderSirasi % Math.max(1, veri.kaderIkbalKartlari.length)];
      durum.kaderSirasi = (durum.kaderSirasi + 1) % Math.max(1, veri.kaderIkbalKartlari.length);
      durum.aktifOlay = { tip: 'kader', kartId: kKart ? kKart.id : 1 };
      durumuKaydet();
      kaderModaliniAc(kKart);
      return;
    }

    /* Köşeler */
    if (kare.kod === 'meclis') {
      var mSoru = veri.meclisSorulari[durum.meclisSirasi % Math.max(1, veri.meclisSorulari.length)];
      durum.meclisSirasi = (durum.meclisSirasi + 1) % Math.max(1, veri.meclisSorulari.length);
      durum.aktifOlay = { tip: 'meclis', soruId: mSoru ? mSoru.id : 1 };
      durumuKaydet();
      meclisModaliniAc(mSoru);
      return;
    }

    if (kare.kod === 'tefekkur') {
      durum.aktifOlay = { tip: 'tefekkur' };
      durumuKaydet();
      tefekkurModaliniAc();
      return;
    }

    if (kare.kod === 'muhurhane') {
      durum.aktifOlay = { tip: 'muhurhane' };
      durumuKaydet();
      muhurhaneModaliniAc();
      return;
    }

    sirayiIlerlet();
  }

  /* 3 Hakem Oylama Bileşeni (Diğer 3 oyuncu değerlendirir; en az 2 Başarılı -> mühür kazanılır) */
  function oylamaBlokuUret(odulMuhur, tamamlaCb) {
    var hakemler = durum.oyuncular.filter(function (_, idx) {
      return idx !== durum.aktifIndeks;
    });
    var oylar = {};

    var ozetEl = el('p', { className: 'dk-oylama-ozet', text: 'Değerlendirme bekleniyor (0 / 3 hakem oy verdi).' });
    var onaylaBtn = el('button', {
      type: 'button',
      className: 'eylem-dugme',
      disabled: true,
      text: 'Değerlendirmeyi Tamamla',
      onClick: function () {
        var basarili = 0;
        Object.keys(oylar).forEach(function (k) {
          if (oylar[k] === true) basarili += 1;
        });
        tamamlaCb(basarili >= 2, basarili);
      }
    });

    function oylariGuncelle() {
      var verilen = Object.keys(oylar).length;
      var basarili = 0;
      Object.keys(oylar).forEach(function (k) {
        if (oylar[k] === true) basarili += 1;
      });
      if (verilen < 3) {
        ozetEl.textContent = 'Oy veren hakem: ' + verilen + ' / 3 · Başarılı: ' + basarili + ' (En az 2 gerekli)';
        onaylaBtn.disabled = true;
      } else {
        ozetEl.textContent =
          basarili >= 2
            ? 'Sonuç: Başarılı (' + basarili + '/3) — +' + odulMuhur + ' mühür kazanılır!'
            : 'Sonuç: Yetersiz (' + basarili + '/3) — Mühür eklenmez.';
        onaylaBtn.disabled = false;
      }
    }

    var satirlar = hakemler.map(function (h) {
      var btnEvet = el('button', { type: 'button', className: 'dk-oy-btn is-basarili', text: 'Başarılı' });
      var btnHayir = el('button', { type: 'button', className: 'dk-oy-btn is-yetersiz', text: 'Yetersiz' });

      btnEvet.addEventListener('click', function () {
        oylar[h.id] = true;
        btnEvet.classList.add('is-secili');
        btnHayir.classList.remove('is-secili');
        oylariGuncelle();
      });
      btnHayir.addEventListener('click', function () {
        oylar[h.id] = false;
        btnHayir.classList.add('is-secili');
        btnEvet.classList.remove('is-secili');
        oylariGuncelle();
      });

      return el('div', { className: 'dk-hakem-satir' }, [
        el('span', { className: 'dk-hakem-ad', text: h.ad }),
        el('div', { className: 'dk-oy-secenekler' }, [btnEvet, btnHayir])
      ]);
    });

    return {
      alan: el('div', { className: 'dk-oylama-alani' }, [
        el('p', { className: 'dk-oylama-baslik', text: 'Hakem Değerlendirmesi (Diğer 3 Oyuncu — En az 2 Başarılı)' }),
        el('div', {}, satirlar),
        ozetEl
      ]),
      onaylaBtn: onaylaBtn
    };
  }

  /* Beyit Görev Penceresi */
  function beyitGorevModaliniAc(kare) {
    var veri = oyunVerisiAl();
    var oyuncu = durum.oyuncular[durum.aktifIndeks];
    var beyit = beyitBul(kare.beyitId);
    var gorev = veri.gorevTurleri[kare.gorev] || {
      baslik: 'Beyit Görevi',
      muhur: 2,
      zorluk: 'Kolay',
      sure: 0,
      yonerge: ''
    };

    var beyitKutu = el(
      'div',
      { className: 'dk-beyit-kutu' },
      (beyit.misralar || []).map(function (m) {
        return el('p', { className: 'dk-beyit-misra', text: m });
      })
    );

    var cocuklar = [
      el('div', { className: 'dk-modal-ust' }, [
        el('div', {}, [
          el('span', {
            className: 'dk-modal-etiket',
            text: oyuncu.ad + ' · BEYİT ' + ikiHane(kare.beyitId) + ' · ' + gorev.zorluk.toUpperCase()
          }),
          el('h2', { className: 'dk-modal-baslik', text: gorev.baslik })
        ]),
        el('span', { className: 'dk-muhur-etiket-buyuk', text: '+' + gorev.muhur + ' Mühür' })
      ]),
      beyitKutu,
      el('p', { className: 'dk-gorev-yonerge', text: gorev.yonerge })
    ];

    if (kare.gorev === 'yasakli-kelime') {
      cocuklar.push(
        el('div', {
          className: 'dk-yasakli-kutu',
          text: 'Yasaklı Kelime: ' + (beyit.yasakliKelime || '[YER TUTUCU: Yasaklı kelime]')
        })
      );
    }

    if (gorev.sure > 0) {
      cocuklar.push(sayacKutusuUret(gorev.sure));
    }

    /* Hakemler için açılır anlam / mazmun / edebî sanat kontrol alanı (yalnız data.js verisi) */
    var ipucuMetinler = ['Günümüz Türkçesi:\n' + (beyit.anlam || '[YER TUTUCU]')];
    if (kare.gorev === 'mazmun') {
      ipucuMetinler.push('\nMazmun Notu: ' + (beyit.mazmun || '[YER TUTUCU]'));
    } else if (kare.gorev === 'edebi-sanat') {
      ipucuMetinler.push('\nEdebî Sanat Notu: ' + (beyit.edebiSanat || '[YER TUTUCU]'));
    }

    cocuklar.push(
      el('details', { className: 'dk-ipucu-detay' }, [
        el('summary', { text: 'Hakemler İçin Günümüz Türkçesi ve Bilgi Notunu Göster' }),
        el('p', { className: 'dk-ipucu-icerik', text: ipucuMetinler.join('\n') })
      ])
    );

    var oylama = oylamaBlokuUret(gorev.muhur, function (kazandi, basariliSayisi) {
      if (kazandi) {
        oyuncu.muhur += gorev.muhur;
        durum.sonOlay =
          oyuncu.ad + ', Beyit ' + kare.beyitId + ' görevinde (' + basariliSayisi + '/3) +' + gorev.muhur + ' mühür kazandı.';
      } else {
        durum.sonOlay =
          oyuncu.ad + ', Beyit ' + kare.beyitId + ' görevinden mühür alamadı (' + basariliSayisi + '/3).';
      }
      sirayiIlerlet();
    });

    cocuklar.push(oylama.alan);
    cocuklar.push(el('div', { className: 'dk-modal-alt' }, [oylama.onaylaBtn]));

    modalAc(el('div', { className: 'dk-modal-kart' }, cocuklar));
  }

  /* Ferman Meydan Okuma Kartı Penceresi */
  function fermanModaliniAc(kart) {
    var oyuncu = durum.oyuncular[durum.aktifIndeks];
    var fKart = kart || {
      kategori: 'Ferman',
      baslik: 'Ferman Kartı',
      metin: '[YER TUTUCU: Ferman sorusu]',
      ipucu: '[YER TUTUCU]',
      muhur: 3,
      sure: 30
    };

    var cocuklar = [
      el('div', { className: 'dk-modal-ust' }, [
        el('div', {}, [
          el('span', { className: 'dk-modal-etiket', text: oyuncu.ad + ' · FERMAN · ' + fKart.kategori }),
          el('h2', { className: 'dk-modal-baslik', text: fKart.baslik })
        ]),
        el('span', { className: 'dk-muhur-etiket-buyuk', text: '+' + fKart.muhur + ' Mühür' })
      ]),
      el('div', { className: 'dk-beyit-kutu' }, [
        el('p', { className: 'dk-gorev-yonerge', text: fKart.metin })
      ])
    ];

    if (fKart.sure > 0) {
      cocuklar.push(sayacKutusuUret(fKart.sure));
    }

    cocuklar.push(
      el('details', { className: 'dk-ipucu-detay' }, [
        el('summary', { text: 'Hakemler İçin Cevap Notunu Göster' }),
        el('p', { className: 'dk-ipucu-icerik', text: fKart.ipucu || '[YER TUTUCU]' })
      ])
    );

    var oylama = oylamaBlokuUret(fKart.muhur, function (kazandi, basariliSayisi) {
      if (kazandi) {
        oyuncu.muhur += fKart.muhur;
        durum.sonOlay = oyuncu.ad + ' Ferman görevini başardı (' + basariliSayisi + '/3) ve +' + fKart.muhur + ' mühür kazandı.';
      } else {
        durum.sonOlay = oyuncu.ad + ' Ferman görevinden mühür alamadı (' + basariliSayisi + '/3).';
      }
      sirayiIlerlet();
    });

    cocuklar.push(oylama.alan);
    cocuklar.push(el('div', { className: 'dk-modal-alt' }, [oylama.onaylaBtn]));

    modalAc(el('div', { className: 'dk-modal-kart' }, cocuklar));
  }

  /* Kader ve İkbal Şans Kartı Penceresi */
  function kaderModaliniAc(kart) {
    var oyuncu = durum.oyuncular[durum.aktifIndeks];
    var kKart = kart || { baslik: 'Kader ve İkbal', metin: '2 mühür kazanırsın.', etki: 'muhur', deger: 2 };
    var etiket =
      kKart.etki === 'muhur'
        ? (kKart.deger >= 0 ? '+' : '') + kKart.deger + ' Mühür'
        : (kKart.deger >= 0 ? '+' : '') + kKart.deger + ' Kare';

    var uygulaBtn = el('button', {
      type: 'button',
      className: 'eylem-dugme',
      text: 'Kartı Uygula',
      onClick: function () {
        if (kKart.etki === 'muhur') {
          oyuncu.muhur = Math.max(0, oyuncu.muhur + kKart.deger);
          durum.sonOlay = oyuncu.ad + ' — Kader ve İkbal (' + kKart.baslik + '): ' + etiket + '.';
          sirayiIlerlet();
          return;
        }
        /* İleri / geri hareket */
        durum.aktifOlay = null;
        modalKapat();
        hareketHalinde = true;
        arayuzuGuncelle();
        adimAdimTasi(durum.aktifIndeks, kKart.deger, function (turuTamamladi) {
          hareketHalinde = false;
          if (turuTamamladi) {
            oyunuBitir(durum.aktifIndeks);
            return;
          }
          durum.sonOlay = oyuncu.ad + ' — Kader ve İkbal (' + kKart.baslik + '): ' + etiket + ' hareket etti.';
          sirayiIlerlet();
        });
      }
    });

    modalAc(
      el('div', { className: 'dk-modal-kart' }, [
        el('div', { className: 'dk-modal-ust' }, [
          el('div', {}, [
            el('span', { className: 'dk-modal-etiket', text: oyuncu.ad + ' · KADER VE İKBAL' }),
            el('h2', { className: 'dk-modal-baslik', text: kKart.baslik })
          ]),
          el('span', { className: 'dk-muhur-etiket-buyuk', text: etiket })
        ]),
        el('div', { className: 'dk-beyit-kutu' }, [
          el('p', { className: 'dk-gorev-yonerge', text: kKart.metin })
        ]),
        el('div', { className: 'dk-modal-alt' }, [uygulaBtn])
      ])
    );
  }

  /* Divan Meclisi (Köşe 10: Dört oyuncunun katıldığı ortak soru, ilk doğru cevaba 3 mühür) */
  function meclisModaliniAc(soru) {
    var veri = oyunVerisiAl();
    var mSoru = soru || {
      baslik: 'Divan Meclisi — Ortak Soru',
      soru: '[YER TUTUCU: Dört oyuncunun katıldığı ortak soru]',
      ipucu: '[YER TUTUCU]'
    };
    var secilenOyuncu = null;

    var onaylaBtn = el('button', {
      type: 'button',
      className: 'eylem-dugme',
      disabled: true,
      text: 'Sonucu Onayla',
      onClick: function () {
        if (secilenOyuncu === 'kimse') {
          durum.sonOlay = 'Divan Meclisi ortak sorusunda doğru cevap çıkmadı.';
        } else {
          var kazanan = durum.oyuncular[secilenOyuncu];
          kazanan.muhur += veri.meclisMuhur;
          durum.sonOlay = 'Divan Meclisi: ' + kazanan.ad + ' ilk doğru cevabı vererek +' + veri.meclisMuhur + ' mühür kazandı!';
        }
        sirayiIlerlet();
      }
    });

    var gridEl = el('div', { className: 'dk-meclis-grid' });
    var butonlar = [];

    function secimiAyarla(deger, aktifBtn) {
      secilenOyuncu = deger;
      butonlar.forEach(function (b) {
        b.classList.toggle('is-secili', b === aktifBtn);
      });
      onaylaBtn.disabled = false;
    }

    durum.oyuncular.forEach(function (o, idx) {
      var piyon = piyonBul(o.piyon);
      var btn = el(
        'button',
        {
          type: 'button',
          className: 'dk-meclis-oyuncu-btn',
          onClick: function () {
            secimiAyarla(idx, btn);
          }
        },
        [
          el('span', { className: 'dk-meclis-rozet', style: 'background-color: ' + piyon.renk + ';' }, [
            piyonSvgUret(piyon.id)
          ]),
          o.ad + ' (+' + veri.meclisMuhur + ' Mühür)'
        ]
      );
      butonlar.push(btn);
      gridEl.appendChild(btn);
    });

    var kimseBtn = el('button', {
      type: 'button',
      className: 'dk-ikincil-dugme',
      text: 'Doğru Cevap Çıkmadı (0 Mühür)',
      onClick: function () {
        secimiAyarla('kimse', kimseBtn);
      }
    });
    butonlar.push(kimseBtn);

    modalAc(
      el('div', { className: 'dk-modal-kart' }, [
        el('div', { className: 'dk-modal-ust' }, [
          el('div', {}, [
            el('span', { className: 'dk-modal-etiket', text: 'KÖŞE · DİVAN MECLİSİ (4 OYUNCU ORTAK)' }),
            el('h2', { className: 'dk-modal-baslik', text: mSoru.baslik })
          ]),
          el('span', { className: 'dk-muhur-etiket-buyuk', text: '+' + veri.meclisMuhur + ' Mühür' })
        ]),
        el('div', { className: 'dk-beyit-kutu' }, [
          el('p', { className: 'dk-gorev-yonerge', text: mSoru.soru })
        ]),
        el('details', { className: 'dk-ipucu-detay' }, [
          el('summary', { text: 'Doğru Cevap Notunu Göster' }),
          el('p', { className: 'dk-ipucu-icerik', text: mSoru.ipucu || '[YER TUTUCU]' })
        ]),
        el('p', { className: 'dk-oylama-baslik', text: 'İlk doğru cevabı veren oyuncuyu seçin:' }),
        gridEl,
        el('div', { className: 'dk-modal-alt' }, [kimseBtn, onaylaBtn])
      ])
    );
  }

  /* Tefekkür Köşesi (Köşe 20: Bir tur bekleme) */
  function tefekkurModaliniAc() {
    var oyuncu = durum.oyuncular[durum.aktifIndeks];
    modalAc(
      el('div', { className: 'dk-modal-kart' }, [
        el('div', { className: 'dk-modal-ust' }, [
          el('div', {}, [
            el('span', { className: 'dk-modal-etiket', text: oyuncu.ad + ' · KÖŞE' }),
            el('h2', { className: 'dk-modal-baslik', text: 'Tefekkür Köşesi' })
          ]),
          el('span', { className: 'dk-muhur-etiket-buyuk', text: '1 Tur Bekle' })
        ]),
        el('div', { className: 'dk-beyit-kutu' }, [
          el('p', {
            className: 'dk-gorev-yonerge',
            text: oyuncu.ad + ' tefekkür için bir tur dinlenir; sıradaki kendi turunda zar atmadan bekler.'
          })
        ]),
        el('div', { className: 'dk-modal-alt' }, [
          el('button', {
            type: 'button',
            className: 'eylem-dugme',
            text: 'Devam Et',
            onClick: function () {
              oyuncu.beklemeTuru = 1;
              durum.sonOlay = oyuncu.ad + ' Tefekkür Köşesi’ne geldi (gelecek tur bekleyecek).';
              sirayiIlerlet();
            }
          })
        ])
      ])
    );
  }

  /* Mühürhane (Köşe 30: Görevsiz 2 mühür) */
  function muhurhaneModaliniAc() {
    var veri = oyunVerisiAl();
    var oyuncu = durum.oyuncular[durum.aktifIndeks];
    modalAc(
      el('div', { className: 'dk-modal-kart' }, [
        el('div', { className: 'dk-modal-ust' }, [
          el('div', {}, [
            el('span', { className: 'dk-modal-etiket', text: oyuncu.ad + ' · KÖŞE' }),
            el('h2', { className: 'dk-modal-baslik', text: 'Mühürhane' })
          ]),
          el('span', { className: 'dk-muhur-etiket-buyuk', text: '+' + veri.muhurhaneMuhur + ' Mühür' })
        ]),
        el('div', { className: 'dk-beyit-kutu' }, [
          el('p', {
            className: 'dk-gorev-yonerge',
            text: oyuncu.ad + ' Mühürhane’ye ulaştı ve görevsiz +' + veri.muhurhaneMuhur + ' mühür kazandı.'
          })
        ]),
        el('div', { className: 'dk-modal-alt' }, [
          el('button', {
            type: 'button',
            className: 'eylem-dugme',
            text: 'Mühürleri Al ve Devam Et',
            onClick: function () {
              oyuncu.muhur += veri.muhurhaneMuhur;
              durum.sonOlay = oyuncu.ad + ' Mühürhane’den görevsiz +' + veri.muhurhaneMuhur + ' mühür aldı.';
              sirayiIlerlet();
            }
          })
        ])
      ])
    );
  }

  /* Kare Önizleme Penceresi (Tahtadaki herhangi bir kutuya tıklayınca) */
  function kareOnizlemesiAc(kare) {
    var veri = oyunVerisiAl();
    var kapatBtn = el('button', { type: 'button', className: 'eylem-dugme', text: 'Kapat', onClick: modalKapat });

    if (kare.tip === 'beyit') {
      var beyit = beyitBul(kare.beyitId);
      var gorev = veri.gorevTurleri[kare.gorev] || { baslik: 'Görev', muhur: 2, zorluk: 'Kolay', yonerge: '' };
      modalAc(
        el('div', { className: 'dk-modal-kart' }, [
          el('div', { className: 'dk-modal-ust' }, [
            el('div', {}, [
              el('span', { className: 'dk-modal-etiket', text: 'KARE ' + kare.no + ' · BEYİT ' + ikiHane(kare.beyitId) }),
              el('h2', { className: 'dk-modal-baslik', text: gorev.baslik })
            ]),
            el('span', { className: 'dk-muhur-etiket-buyuk', text: gorev.muhur + ' Mühür' })
          ]),
          el(
            'div',
            { className: 'dk-beyit-kutu' },
            (beyit.misralar || []).map(function (m) {
              return el('p', { className: 'dk-beyit-misra', text: m });
            })
          ),
          el('p', { className: 'dk-gorev-yonerge', text: gorev.yonerge }),
          el('div', { className: 'dk-modal-alt' }, [kapatBtn])
        ])
      );
      return;
    }

    modalAc(
      el('div', { className: 'dk-modal-kart' }, [
        el('div', { className: 'dk-modal-ust' }, [
          el('div', {}, [
            el('span', { className: 'dk-modal-etiket', text: 'KARE ' + kare.no }),
            el('h2', { className: 'dk-modal-baslik', text: kare.ad })
          ]),
          el('span', { className: 'dk-muhur-etiket-buyuk', text: kare.alt })
        ]),
        el('div', { className: 'dk-modal-alt' }, [kapatBtn])
      ])
    );
  }

  /* --- 4. SONUÇ EKRANI (Eşitlikte Zafer Paylaşılır + Yeniden Oyna) --- */
  function sonucEkraniniAc() {
    var sirali = durum.oyuncular.slice().sort(function (a, b) {
      return b.muhur - a.muhur;
    });
    var enYuksek = sirali[0].muhur;
    var kazananlar = sirali.filter(function (o) {
      return o.muhur === enYuksek;
    });

    var baslikMetin =
      kazananlar.length > 1
        ? 'Zafer Paylaşıldı!'
        : kazananlar[0].ad + ' Kazandı!';
    var aciklamaMetin =
      kazananlar.length > 1
        ? kazananlar
            .map(function (k) {
              return k.ad;
            })
            .join(' ve ') +
          ' ' +
          enYuksek +
          ' mühürle birinciliği paylaştı.'
        : kazananlar[0].ad + ' toplam ' + enYuksek + ' mühürle Divan Kapıları’nın galibi oldu.';

    var listeEl = el(
      'div',
      { className: 'dk-sonuc-liste' },
      sirali.map(function (o, idx) {
        var kazandi = o.muhur === enYuksek;
        return el('div', { className: 'dk-sonuc-satir' + (kazandi ? ' is-kazanan' : '') }, [
          el('span', { className: 'dk-sonuc-sira', text: '#' + (idx + 1) }),
          el('div', {}, [
            el('span', { className: 'dk-oyuncu-ad', text: o.ad + (o.bitirdi ? ' (+3 Bitiş Mührü)' : '') })
          ]),
          el('span', { className: 'dk-oyuncu-muhur', text: o.muhur + ' Mühür' })
        ]);
      })
    );

    modalAc(
      el('div', { className: 'dk-modal-kart' }, [
        el('div', { className: 'dk-modal-ust' }, [
          el('div', {}, [
            el('span', { className: 'dk-modal-etiket', text: 'OYUN SONU · MÜHÜR SIRALAMASI' }),
            el('h2', { className: 'dk-modal-baslik', text: baslikMetin })
          ]),
          el('span', { className: 'dk-muhur-etiket-buyuk', text: enYuksek + ' Mühür' })
        ]),
        el('p', { className: 'dk-gorev-yonerge', text: aciklamaMetin }),
        listeEl,
        el('div', { className: 'dk-modal-alt' }, [
          el('button', {
            type: 'button',
            className: 'eylem-dugme',
            text: 'Yeniden Oyna',
            onClick: yeniOyunBaslat
          })
        ])
      ])
    );
  }

  /* --- 5. NASIL OYNANIR? PENCERESİ --- */
  function nasilOynanirAc() {
    var kapatBtn = el('button', {
      type: 'button',
      className: 'eylem-dugme',
      text: 'Anladım',
      onClick: function () {
        modalKapat();
        aktifDurumPenceresiniGeriYukle();
      }
    });

    modalAc(
      el('div', { className: 'dk-modal-kart' }, [
        el('div', { className: 'dk-modal-ust' }, [
          el('div', {}, [
            el('span', { className: 'dk-modal-etiket', text: 'OYUN REHBERİ' }),
            el('h2', { className: 'dk-modal-baslik', text: 'Nasıl Oynanır?' })
          ])
        ]),
        el('ol', { className: 'dk-kural-liste' }, [
          el('li', { text: '4 oyuncu adlarını yazar ve her biri farklı bir piyon seçer. Sırası gelen oyuncu tek zar (1–6) atar.' }),
          el('li', { text: '16 Beyit Kutusu (10 beytin tamamı): Beytin tamamı ve görevi açılır. Kolay görevler 2, orta görevler 3, zor görevler 5 mühür değerindedir. Süreli görevlerde geri sayım sayacı kullanılır.' }),
          el('li', { text: 'Hakem Oylaması: Görevi yapan dışındaki 3 oyuncu performansı değerlendirir. En az 2 oyuncu "Başarılı" derse mühür eklenir.' }),
          el('li', { text: 'Ferman (2 kutu): Bâkî’nin hayatı, sanat anlayışı ve beyitlerle ilgili meydan okuma kartı çekilir. Kader ve İkbal (2 kutu): Mühür kazanma/kaybetme veya ileri/geri gitme kartı çekilir.' }),
          el('li', { text: '4 Köşe: Divan Meclisi (dört oyuncuya ortak soru, ilk doğru cevaba +3 mühür), Tefekkür Köşesi (1 tur bekleme), Mühürhane (görevsiz +2 mühür) ve Başlangıç / Bitiş.' }),
          el('li', { text: 'Oyunun Sonu: Bir oyuncu 24 karelik turu tamamlayıp Bitiş’e ulaşınca (tam sayı atması gerekmez) +3 ek mühür alır ve oyun biter. En çok mührü toplayan kazanır; eşitlikte zafer paylaşılır.' })
        ]),
        el('div', { className: 'dk-modal-alt' }, [kapatBtn])
      ])
    );
  }

  function yeniOyunBaslat() {
    sayaciDurdur();
    hareketHalinde = false;
    durum = varsayilanDurumUret();
    durumuKaydet();
    arayuzuGuncelle();
    kurulumModaliniAc();
  }

  function aktifDurumPenceresiniGeriYukle() {
    var veri = oyunVerisiAl();
    if (durum.asama === 'kurulum') {
      kurulumModaliniAc();
      return;
    }
    if (durum.asama === 'bitti') {
      sonucEkraniniAc();
      return;
    }
    if (!durum.aktifOlay) return;

    var olay = durum.aktifOlay;
    if (olay.tip === 'beyit' && veri.tahta[olay.kareNo]) {
      beyitGorevModaliniAc(veri.tahta[olay.kareNo]);
    } else if (olay.tip === 'ferman') {
      var fk = veri.fermanKartlari.filter(function (k) { return k.id === olay.kartId; })[0];
      fermanModaliniAc(fk);
    } else if (olay.tip === 'kader') {
      var kk = veri.kaderIkbalKartlari.filter(function (k) { return k.id === olay.kartId; })[0];
      kaderModaliniAc(kk);
    } else if (olay.tip === 'meclis') {
      var ms = veri.meclisSorulari.filter(function (s) { return s.id === olay.soruId; })[0];
      meclisModaliniAc(ms);
    } else if (olay.tip === 'tefekkur') {
      tefekkurModaliniAc();
    } else if (olay.tip === 'muhurhane') {
      muhurhaneModaliniAc();
    }
  }

  /* --- Sekme Yaşam Döngüsü (window.SERGI.sekmeKaydet ile bağlanır) --- */
  function sahneyiAc() {
    kokEl = document.getElementById('divan-kapilari-sahne');
    if (!kokEl) return;
    if (!durum) durum = durumuYukle();
    if (!kuruldu) anaArayuzuInsaEt();

    kokEl.hidden = false;
    duzGorunum = hareketAzaltildiMi();
    kameraDurumunuUygula();
    zarKupunuDondur(durum.sonZar || 1, false);
    arayuzuGuncelle();
    aktifDurumPenceresiniGeriYukle();
  }

  function sahneyiKapat() {
    sayaciDurdur();
    if (kokEl) kokEl.hidden = true;
    modalKapat();
  }

  function kayitEt() {
    if (window.SERGI && typeof window.SERGI.sekmeKaydet === 'function') {
      window.SERGI.sekmeKaydet('divan-kapilari', {
        ac: sahneyiAc,
        kapat: sahneyiKapat
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', kayitEt);
  } else {
    kayitEt();
  }
})();
