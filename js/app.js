(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  var ROMA_RAKAMLARI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

  /* 10 pencere için 16. yüzyıl Osmanlı revzen/çini renk uyumları (mor ve neon yok) */
  var VITRAY_PALETLERI = [
    { ana: '#C99824', ikincil: '#224E78', vurgu: '#D9772B', isikRgb: '232, 184, 72' },
    { ana: '#1F5282', ikincil: '#C9A227', vurgu: '#2D6E78', isikRgb: '88, 162, 214' },
    { ana: '#B85527', ikincil: '#C98B27', vurgu: '#7E351B', isikRgb: '218, 128, 62' },
    { ana: '#8F2233', ikincil: '#C67E44', vurgu: '#B3433B', isikRgb: '208, 92, 96' },
    { ana: '#1E6F6B', ikincil: '#A6343B', vurgu: '#C9A227', isikRgb: '72, 182, 166' },
    { ana: '#9A282E', ikincil: '#D4952A', vurgu: '#6E1423', isikRgb: '216, 122, 82' },
    { ana: '#22634A', ikincil: '#C9A227', vurgu: '#2D7D66', isikRgb: '86, 178, 134' },
    { ana: '#D4A432', ikincil: '#1F4A75', vurgu: '#C9792B', isikRgb: '234, 192, 84' },
    { ana: '#9C2C38', ikincil: '#2B6B64', vurgu: '#C9953B', isikRgb: '196, 108, 94' },
    { ana: '#1F5B6B', ikincil: '#C77832', vurgu: '#2A7278', isikRgb: '96, 174, 186' }
  ];

  var kubbeMotoru = null;
  var tozSistemi = null;
  var pencereKayitlari = []; /* [{ id, el, kemerEl, zeminIzEl, listeDurumEl, noktaEl }] */
  var kafesKayitlari = []; /* [{ el, solNo, sagNo }] */
  var tavanDilimKayitlari = []; /* [{ id, el, huzmeEl, cekirdekEl, kasnakEl }] */
  var tavanKaburgaKayitlari = []; /* [{ el, bagli: [solNo, sagNo] }] */
  var aktifBeyitId = null;
  var aktifDurak = 1;
  var enYuksekDurak = 1;
  var cozYuzdeDegeri = 50;
  var gecitIslemde = false;
  var ekSekmeler = {};
  var aktifEkSekme = null;
  var duyuruZamanlayici = null;

  /* --- Güvenli Veri ve DOM Yardımcıları (Tüm metinler textContent ile basılır) --- */
  function veriAl() {
    var s = window.SITE || {};
    return {
      kapak: s.kapak || { baslik: 'Beyt-i Baki', altBaslik: '16. yüzyılın büyük divan şairi' },
      hayat: s.hayat || { portre: '', portreAlt: '', metin: '' },
      eserlerGiris: typeof s.eserlerGiris === 'string' ? s.eserlerGiris : '',
      eserler: Array.isArray(s.eserler) ? s.eserler : [],
      eserlerSonuc: typeof s.eserlerSonuc === 'string' ? s.eserlerSonuc : '',
      edebiKisilik: typeof s.edebiKisilik === 'string' ? s.edebiKisilik : '',
      beyitler: Array.isArray(s.beyitler) ? s.beyitler : []
    };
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

  function durumBildir(mesaj) {
    var kutu = document.getElementById('durum-duyuru');
    if (!kutu) return;
    kutu.textContent = mesaj;
    kutu.hidden = false;
    if (duyuruZamanlayici) window.clearTimeout(duyuruZamanlayici);
    duyuruZamanlayici = window.setTimeout(function () {
      kutu.hidden = true;
    }, 2800);
  }

  /* --- Numaralı, 4/5 Oranlı Çizim Çerçevesi (Boş görselde <img> üretilmez) --- */
  function cizimCercevesiUret(beyit, no) {
    var cerceve = el('div', { className: 'cizim-cercevesi' });
    var src = beyit && typeof beyit.gorsel === 'string' ? beyit.gorsel.trim() : '';
    var roma = ROMA_RAKAMLARI[no - 1] || String(no);

    function yerTutucuBas() {
      var icSvg = svgEl(
        'svg',
        {
          viewBox: '0 0 200 250',
          preserveAspectRatio: 'none',
          fill: 'none',
          class: 'cizim-yer-tutucu-svg',
          'aria-hidden': 'true'
        },
        [
          svgEl('path', {
            d: 'M12 240 V102 C12 54 52 22 100 10 C148 22 188 54 188 102 V240 Z',
            class: 'yer-tutucu-ic-kemer',
            stroke: 'currentColor',
            'stroke-width': '1.2',
            'stroke-opacity': '0.92'
          }),
          svgEl('polygon', {
            points: '100,40 105,49 115,45 111,55 120,60 111,65 115,75 105,71 100,80 95,71 85,75 89,65 80,60 89,55 85,45 95,49',
            stroke: 'currentColor',
            'stroke-width': '1.1',
            'stroke-opacity': '0.8'
          })
        ]
      );

      cerceve.appendChild(
        el('div', { className: 'cizim-yer-tutucu' }, [
          icSvg,
          el('span', { className: 'cizim-no-damga', text: roma }),
          el('span', { className: 'cizim-etiket-metin', text: '[YER TUTUCU: Çizim ' + ikiHane(no) + ']' })
        ])
      );
    }

    if (!src) {
      yerTutucuBas();
      return cerceve;
    }

    var img = el('img', {
      className: 'cizim-gercek-img',
      alt: beyit && typeof beyit.alt === 'string' && beyit.alt.trim() ? beyit.alt.trim() : 'Çizim ' + ikiHane(no)
    });

    img.addEventListener('error', function () {
      if (img.parentNode === cerceve) cerceve.removeChild(img);
      if (!cerceve.querySelector('.cizim-yer-tutucu')) yerTutucuBas();
    });

    img.src = src;
    cerceve.appendChild(img);
    return cerceve;
  }

  /* Vitray renkli geometrik cam bölmeleri (yer tutucu ve cam zemini) */
  function vitrayCamKatmaniUret() {
    var camSvg = svgEl(
      'svg',
      {
        viewBox: '0 0 270 396',
        preserveAspectRatio: 'none',
        class: 'vitray-cam-svg',
        'aria-hidden': 'true'
      },
      [
        /* Üst taç ve omuz cam bölmeleri */
        svgEl('polygon', { points: '135,4 205,40 135,104 65,40', fill: 'var(--vitray-vurgu)', 'fill-opacity': '0.58' }),
        svgEl('polygon', { points: '65,40 135,104 34,126 14,108', fill: 'var(--vitray-ikincil)', 'fill-opacity': '0.54' }),
        svgEl('polygon', { points: '205,40 256,108 236,126 135,104', fill: 'var(--vitray-ikincil)', 'fill-opacity': '0.54' }),
        svgEl('polygon', { points: '14,108 34,126 42,196 2,186', fill: 'var(--vitray-ana)', 'fill-opacity': '0.46' }),
        svgEl('polygon', { points: '256,108 268,186 228,196 236,126', fill: 'var(--vitray-ana)', 'fill-opacity': '0.46' }),
        /* Orta rozet ve yan baklava camları */
        svgEl('polygon', { points: '135,104 236,126 232,196 135,142', fill: 'var(--vitray-ana)', 'fill-opacity': '0.42' }),
        svgEl('polygon', { points: '135,104 135,142 38,196 34,126', fill: 'var(--vitray-ana)', 'fill-opacity': '0.42' }),
        svgEl('polygon', { points: '135,142 232,226 135,312 38,226', fill: 'var(--vitray-vurgu)', 'fill-opacity': '0.36' }),
        svgEl('polygon', { points: '2,186 38,196 38,226 42,306 2,316', fill: 'var(--vitray-ikincil)', 'fill-opacity': '0.52' }),
        svgEl('polygon', { points: '268,186 268,316 228,306 232,226 232,196', fill: 'var(--vitray-ikincil)', 'fill-opacity': '0.52' }),
        /* Alt etek geometrik vitray bölmeleri */
        svgEl('polygon', { points: '38,226 135,312 68,346 42,306', fill: 'var(--vitray-ana)', 'fill-opacity': '0.50' }),
        svgEl('polygon', { points: '232,226 228,306 202,346 135,312', fill: 'var(--vitray-ana)', 'fill-opacity': '0.50' }),
        svgEl('polygon', { points: '135,312 202,346 135,394 68,346', fill: 'var(--vitray-vurgu)', 'fill-opacity': '0.56' }),
        svgEl('polygon', { points: '2,316 42,306 68,346 135,394 2,394', fill: 'var(--vitray-ikincil)', 'fill-opacity': '0.58' }),
        svgEl('polygon', { points: '268,316 268,394 135,394 202,346 228,306', fill: 'var(--vitray-ikincil)', 'fill-opacity': '0.58' })
      ]
    );
    return el('div', { className: 'vitray-cam-katman', 'aria-hidden': 'true' }, [camSvg]);
  }

  /* İnce kurşun çizgili vitray ızgarası (hem gerçek çizimler hem yer tutucular üstünde) */
  function vitrayKursunKatmaniUret() {
    var kursunCizgiler = [
      [135, 4, 135, 104],
      [65, 40, 135, 104],
      [205, 40, 135, 104],
      [14, 108, 34, 126],
      [256, 108, 236, 126],
      [34, 126, 135, 104],
      [236, 126, 135, 104],
      [34, 126, 38, 196],
      [236, 126, 232, 196],
      [2, 186, 38, 196],
      [268, 186, 232, 196],
      [38, 196, 38, 226],
      [232, 196, 232, 226],
      [38, 196, 135, 142],
      [232, 196, 135, 142],
      [38, 226, 42, 306],
      [232, 226, 228, 306],
      [2, 316, 42, 306],
      [268, 316, 228, 306],
      [42, 306, 68, 346],
      [228, 306, 202, 346],
      [68, 346, 135, 312],
      [202, 346, 135, 312],
      [68, 346, 135, 394],
      [202, 346, 135, 394],
      [68, 346, 2, 394],
      [202, 346, 268, 394]
    ];

    var elemanlar = [
      svgEl('polygon', {
        points: '135,142 232,226 135,312 38,226',
        stroke: '#090D16',
        'stroke-width': '2.2',
        'stroke-opacity': '0.92',
        fill: 'none'
      })
    ];

    kursunCizgiler.forEach(function (c) {
      elemanlar.push(
        svgEl('line', {
          x1: String(c[0]),
          y1: String(c[1]),
          x2: String(c[2]),
          y2: String(c[3]),
          stroke: '#090D16',
          'stroke-width': '2',
          'stroke-opacity': '0.9'
        })
      );
      elemanlar.push(
        svgEl('line', {
          x1: String(c[0]),
          y1: String(c[1]),
          x2: String(c[2]),
          y2: String(c[3]),
          stroke: '#D4B66A',
          'stroke-width': '0.55',
          'stroke-opacity': '0.28'
        })
      );
    });

    var kursunSvg = svgEl(
      'svg',
      {
        viewBox: '0 0 270 396',
        preserveAspectRatio: 'none',
        fill: 'none',
        class: 'vitray-kursun-svg',
        'aria-hidden': 'true'
      },
      elemanlar
    );

    return el('div', { className: 'vitray-kursun-katman', 'aria-hidden': 'true' }, [kursunSvg]);
  }

  /* Pencereler arası sade girih ara kafes SVG üretici (%15 opaklık) */
  function araKafesSvgUret() {
    return svgEl(
      'svg',
      {
        viewBox: '0 0 110 440',
        preserveAspectRatio: 'none',
        fill: 'none',
        class: 'kafes-paneli-svg'
      },
      [
        svgEl('path', {
          d: 'M12,428 V88 C12,56 31,34 55,22 C79,34 98,56 98,88 V428 Z',
          stroke: 'currentColor',
          'stroke-width': '1',
          fill: 'none'
        }),
        svgEl('rect', {
          x: '12',
          y: '64',
          width: '86',
          height: '362',
          fill: 'url(#girih-kafes-deseni)',
          'clip-path': 'url(#kafes-ic-kemer-kesit)'
        }),
        svgEl('use', {
          href: '#yildiz-madalyon',
          x: '41',
          y: '30',
          width: '28',
          height: '28'
        })
      ]
    );
  }

  /* --- 3. AŞAMA: GERÇEK 3B TAVAN KUBBESİ (10 Dilimli Tezhip + Yönlü Işık + 10 Kasnak Penceresi) --- */
  function tavanIpucuGuncelle(pencereNo) {
    var ipucuEl = document.getElementById('tavan-ipucu-satir');
    if (!ipucuEl) return;
    if (!pencereNo) {
      ipucuEl.textContent = 'Kubbeyi çevirmek için sürükleyin · pencereye inmek için bir dilime tıklayın';
      return;
    }
    var romen = ROMA_RAKAMLARI[pencereNo - 1] || String(pencereNo);
    var yanmis = window.FX.Ilerleme.yanmisMi(pencereNo);
    ipucuEl.textContent =
      romen +
      ' · PENCERE ' +
      ikiHane(pencereNo) +
      (yanmis ? ' — Aydınlandı (gitmek için tıklayın)' : ' — Sönük (gitmek için tıklayın)');
  }

  function tavanTezhibiniInsaEt() {
    var dilimlerGrup = document.getElementById('tavan-dilimler-grubu');
    var merkezGrup = document.getElementById('tavan-merkez-gobek');
    var huzmelerGrup = document.getElementById('tavan-isik-huzmeleri');
    var kaburgalarGrup = document.getElementById('tavan-kaburgalar-grubu');
    var mukarnasGrup = document.getElementById('tavan-mukarnas-grubu');
    var kabukSvg = document.getElementById('tavan-kabuk-svg');
    var kasnakKapsayici = document.getElementById('tavan-kasnak-pencereler');
    if (!dilimlerGrup || !merkezGrup) return;

    dilimlerGrup.textContent = '';
    merkezGrup.textContent = '';
    if (huzmelerGrup) huzmelerGrup.textContent = '';
    if (kaburgalarGrup) kaburgalarGrup.textContent = '';
    if (mukarnasGrup) mukarnasGrup.textContent = '';
    if (kasnakKapsayici) kasnakKapsayici.textContent = '';
    tavanDilimKayitlari = [];
    tavanKaburgaKayitlari = [];

    var kabukDefs = kabukSvg ? kabukSvg.querySelector('defs') : null;
    if (kabukDefs) {
      var eskiGradlar = kabukDefs.querySelectorAll('[data-huzme-grad="1"]');
      for (var g = 0; g < eskiGradlar.length; g++) {
        eskiGradlar[g].parentNode.removeChild(eskiGradlar[g]);
      }
    }

    /* Dış korniş mukarnas dişleri (içi boş korniş katmanında) */
    if (mukarnasGrup) {
      for (var m = 0; m < 20; m++) {
        var mAci = m * 18;
        mukarnasGrup.appendChild(
          svgEl('path', {
            d: 'M 326 24 Q 360 11 394 24',
            class: 'tavan-mukarnas-dis',
            transform: 'rotate(' + mAci + ' 360 360)'
          })
        );
      }
    }

    /* 10 yapısal kubbe kaburgası (her iki pencere arasında: 18°, 54°, ...) */
    if (kaburgalarGrup) {
      for (var kb = 0; kb < 10; kb++) {
        var kbAci = kb * 36 + 18;
        var solPencere = kb + 1;
        var sagPencere = ((kb + 1) % 10) + 1;

        var golge = svgEl('line', {
          x1: '360',
          y1: '24',
          x2: '360',
          y2: '272',
          class: 'tavan-kaburga-golge',
          transform: 'rotate(' + kbAci + ' 360 360)'
        });
        var cizgi = svgEl('line', {
          x1: '360',
          y1: '24',
          x2: '360',
          y2: '272',
          class: 'tavan-kaburga-cizgi',
          transform: 'rotate(' + kbAci + ' 360 360)'
        });
        kaburgalarGrup.appendChild(golge);
        kaburgalarGrup.appendChild(cizgi);
        tavanKaburgaKayitlari.push({ el: cizgi, bagli: [solPencere, sagPencere] });
      }
    }

    /* Yukarı bakan tek dilim (720×720 merkez 360,360; iç yarıçap 86 -> dış sivri uç 310) */
    var disYaprakYolu =
      'M 336.0 277.4 L 282.4 93.1 Q 324 76 360 50 Q 396 76 437.6 93.1 L 384.0 277.4 A 86 86 0 0 0 336.0 277.4 Z';
    var icYaprakYolu =
      'M 341.8 275.8 L 320.2 184.0 Q 342 166 360 140 Q 378 166 399.8 184.0 L 378.2 275.8 A 86 86 0 0 0 341.8 275.8 Z';
    var rumiSusYolu =
      'M 360 128 C 340 135 324 116 333 101 C 340 90 353 95 350 106 ' +
      'M 360 128 C 380 135 396 116 387 101 C 380 90 367 95 370 106 ' +
      'M 360 158 C 342 178 338 212 348 244 M 360 158 C 378 178 382 212 372 244 ' +
      'M 360 202 C 348 196 344 210 353 216 M 360 202 C 372 196 376 210 367 216';
    var tigYolu = 'M 355 46 Q 360 26 360 18 Q 360 26 365 46 Q 360 50 355 46 Z';

    for (var i = 0; i < 10; i++) {
      var no = i + 1;
      var derece = i * 36;
      var yanmis = window.FX.Ilerleme.yanmisMi(no);
      var palet = VITRAY_PALETLERI[i % VITRAY_PALETLERI.length];

      /* Her pencerenin kendi yönünden kubbe içine akan yumuşak ışık huzmesi */
      var huzmeEl = null;
      var cekirdekEl = null;
      if (kabukDefs && huzmelerGrup) {
        var gradId = 'tavan-huzme-grad-' + no;
        var grad = svgEl(
          'radialGradient',
          {
            id: gradId,
            cx: '360',
            cy: '28',
            r: '330',
            gradientUnits: 'userSpaceOnUse',
            'data-huzme-grad': '1'
          },
          [
            svgEl('stop', { offset: '0%', 'stop-color': '#FFF4C8', 'stop-opacity': '0.88' }),
            svgEl('stop', { offset: '26%', 'stop-color': palet.ana, 'stop-opacity': '0.56' }),
            svgEl('stop', { offset: '62%', 'stop-color': '#E7BE4A', 'stop-opacity': '0.24' }),
            svgEl('stop', { offset: '100%', 'stop-color': '#C9A227', 'stop-opacity': '0' })
          ]
        );
        kabukDefs.appendChild(grad);

        huzmeEl = svgEl('path', {
          d: 'M 360 360 L 238 22 A 352 352 0 0 1 482 22 Z',
          fill: 'url(#' + gradId + ')',
          filter: 'url(#tavan-isik-yumusat)',
          class: 'tavan-isik-huzme' + (yanmis ? ' is-yanmis' : ''),
          transform: 'rotate(' + derece + ' 360 360)'
        });
        cekirdekEl = svgEl('path', {
          d: 'M 360 354 L 306 28 A 340 340 0 0 1 414 28 Z',
          fill: 'url(#' + gradId + ')',
          class: 'tavan-isik-huzme-cekirdek' + (yanmis ? ' is-yanmis' : ''),
          transform: 'rotate(' + derece + ' 360 360)'
        });
        huzmelerGrup.appendChild(huzmeEl);
        huzmelerGrup.appendChild(cekirdekEl);
      }

      (function (hedefIndeks, pencereNo, aciDeg, pPalet, hEl, cEl) {
        var dilimG = svgEl(
          'g',
          {
            class: 'tezhip-dilim' + (yanmis ? ' is-yanmis' : ''),
            'data-dilim-id': String(pencereNo),
            transform: 'rotate(' + aciDeg + ' 360 360)',
            role: 'button',
            tabindex: '0',
            'aria-label': 'Pencere ' + ikiHane(pencereNo) + ' kubbe dilimi'
          },
          [
            svgEl('path', { d: disYaprakYolu, class: 'tezhip-dis-yaprak' }),
            svgEl('path', { d: disYaprakYolu, class: 'tezhip-altin-dolgu-katman' }),
            svgEl('path', { d: disYaprakYolu, fill: pPalet.ana, class: 'tezhip-vitray-parilti' }),
            svgEl('path', { d: icYaprakYolu, class: 'tezhip-ic-yaprak' }),
            svgEl('path', { d: icYaprakYolu, class: 'tezhip-ic-altin-katman' }),
            svgEl('path', { d: rumiSusYolu, class: 'tezhip-rumi-sus' }),
            svgEl('path', { d: tigYolu, class: 'tezhip-tig' }),
            svgEl(
              'text',
              {
                x: '360',
                y: '84',
                class: 'tezhip-roma',
                transform: 'rotate(' + -aciDeg + ' 360 84)'
              },
              [document.createTextNode(ROMA_RAKAMLARI[hedefIndeks])]
            )
          ]
        );

        function dilimSec() {
          if (kubbeMotoru) {
            kubbeMotoru.tavanModunuAyarla(false);
            kubbeMotoru.pencereyeGit(hedefIndeks, false);
          }
        }

        dilimG.addEventListener('click', dilimSec);
        dilimG.addEventListener('mouseenter', function () {
          tavanIpucuGuncelle(pencereNo);
        });
        dilimG.addEventListener('focus', function () {
          tavanIpucuGuncelle(pencereNo);
        });
        dilimG.addEventListener('mouseleave', function () {
          tavanIpucuGuncelle(null);
        });
        dilimG.addEventListener('blur', function () {
          tavanIpucuGuncelle(null);
        });
        dilimG.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            dilimSec();
          }
        });

        dilimlerGrup.appendChild(dilimG);

        /* Eğik 3B Kasnak Penceresi (içe doğru eğimli sivri kemer vitray pencere) */
        var kasnakBtn = null;
        if (kasnakKapsayici) {
          var kemerIcYolu = 'M 6 6 H 78 V 50 C 78 72 60 86 42 93 C 24 86 6 72 6 50 Z';
          var kasnakSvg = svgEl(
            'svg',
            { viewBox: '0 0 84 96', fill: 'none', class: 'tavan-kasnak-svg', 'aria-hidden': 'true' },
            [
              svgEl('path', { d: kemerIcYolu, class: 'tavan-kasnak-cam' }),
              svgEl('path', {
                d: 'M 10 10 H 74 V 48 C 74 68 58 81 42 87 C 26 81 10 68 10 48 Z',
                fill: pPalet.ana,
                class: 'tavan-kasnak-vitray'
              }),
              svgEl('path', {
                d: 'M 26 10 H 58 V 52 C 58 64 50 74 42 79 C 34 74 26 64 26 52 Z',
                fill: pPalet.ikincil,
                class: 'tavan-kasnak-vitray'
              }),
              svgEl('line', { x1: '42', y1: '6', x2: '42', y2: '91', stroke: '#0A101E', 'stroke-width': '1.6' }),
              svgEl('line', { x1: '8', y1: '36', x2: '76', y2: '36', stroke: '#0A101E', 'stroke-width': '1.4' }),
              svgEl('line', { x1: '10', y1: '60', x2: '74', y2: '60', stroke: '#0A101E', 'stroke-width': '1.3' }),
              svgEl('path', { d: kemerIcYolu, class: 'tavan-kasnak-cerceve' })
            ]
          );

          kasnakBtn = el(
            'button',
            {
              type: 'button',
              className: 'tavan-kasnak-pencere' + (yanmis ? ' is-yanmis' : ''),
              'data-kasnak-id': String(pencereNo),
              'aria-label': 'Kasnak penceresi ' + ikiHane(pencereNo),
              style: '--kasnak-aci: ' + aciDeg + 'deg; --kasnak-isik-rgb: ' + pPalet.isikRgb + ';'
            },
            [kasnakSvg]
          );

          kasnakBtn.addEventListener('click', dilimSec);
          kasnakBtn.addEventListener('mouseenter', function () {
            tavanIpucuGuncelle(pencereNo);
          });
          kasnakBtn.addEventListener('focus', function () {
            tavanIpucuGuncelle(pencereNo);
          });
          kasnakBtn.addEventListener('mouseleave', function () {
            tavanIpucuGuncelle(null);
          });
          kasnakBtn.addEventListener('blur', function () {
            tavanIpucuGuncelle(null);
          });

          kasnakKapsayici.appendChild(kasnakBtn);
        }

        tavanDilimKayitlari.push({
          id: pencereNo,
          el: dilimG,
          huzmeEl: hEl,
          cekirdekEl: cEl,
          kasnakEl: kasnakBtn
        });
      })(i, no, derece, palet, huzmeEl, cekirdekEl);
    }

    /* En derindeki 20 köşeli şemse kubbe göbeği (720×720 merkez 360,360) */
    var disYildiz = [];
    for (var k = 0; k < 40; k++) {
      var r = k % 2 === 0 ? 70 : 42;
      var rad = ((k * 9 - 90) * Math.PI) / 180;
      disYildiz.push((360 + Math.cos(rad) * r).toFixed(1) + ',' + (360 + Math.sin(rad) * r).toFixed(1));
    }
    var icYildiz = [];
    for (var m2 = 0; m2 < 20; m2++) {
      var r2 = m2 % 2 === 0 ? 34 : 18;
      var rad2 = ((m2 * 18 - 90) * Math.PI) / 180;
      icYildiz.push((360 + Math.cos(rad2) * r2).toFixed(1) + ',' + (360 + Math.sin(rad2) * r2).toFixed(1));
    }

    merkezGrup.appendChild(
      svgEl('circle', { cx: '360', cy: '360', r: '150', fill: 'url(#tavan-gobek-isik)', class: 'tavan-gobek-hale' })
    );
    merkezGrup.appendChild(svgEl('circle', { cx: '360', cy: '360', r: '88', class: 'tavan-gobek-dis' }));
    merkezGrup.appendChild(svgEl('circle', { cx: '360', cy: '360', r: '78', class: 'tavan-gobek-ic-halka' }));
    merkezGrup.appendChild(svgEl('polygon', { points: disYildiz.join(' '), class: 'tavan-gobek-yildiz' }));
    merkezGrup.appendChild(
      svgEl('polygon', {
        points: icYildiz.join(' '),
        fill: 'rgba(255, 240, 184, 0.22)',
        stroke: '#FFF0B8',
        'stroke-width': '1.05'
      })
    );
    merkezGrup.appendChild(svgEl('circle', { cx: '360', cy: '360', r: '10', class: 'tavan-gobek-cekirdek' }));
  }

  function tozRenginiEsitle() {
    if (!tozSistemi) return;
    var aktifIndeks = kubbeMotoru ? kubbeMotoru.aktifIndeksAl() : 0;
    var palet = VITRAY_PALETLERI[aktifIndeks % VITRAY_PALETLERI.length];
    tozSistemi.renkGuncelle(palet ? palet.isikRgb : '245, 222, 152', window.FX.Ilerleme.yanmisMi(aktifIndeks + 1));
  }

  function tavanDugmesiniGuncelle(acik) {
    var btn = document.getElementById('tavan-bak-dugme');
    if (btn) {
      btn.setAttribute('aria-pressed', String(Boolean(acik)));
      btn.textContent = acik ? '↓ Pencerelere dön' : '↑ Yukarı bak';
    }
    if (tozSistemi) tozSistemi.durumuGuncelle();
  }

  /* --- 1. KUBBE KASNAĞI, 10 İLERLEME NOKTASI VE ZEMİN İNŞASI --- */
  function kubbeSahnesiniInsaEt() {
    var veri = veriAl();
    var kasnak = document.getElementById('pencere-kasnagi');
    var zeminHavuz = document.getElementById('zemin-isik-havuzu');
    var listeSatirlari = document.getElementById('liste-satirlari');
    var noktaKapsayici = document.getElementById('ilerleme-noktalari');

    var baslikEl = document.getElementById('acilis-baslik');
    var altBaslikEl = document.getElementById('acilis-altbaslik');
    var koseKimlik = document.getElementById('kose-kimlik');
    if (baslikEl) baslikEl.textContent = veri.kapak.baslik || 'Beyt-i Baki';
    if (altBaslikEl) altBaslikEl.textContent = veri.kapak.altBaslik || '16. yüzyılın büyük divan şairi';
    if (koseKimlik) koseKimlik.textContent = veri.kapak.baslik || 'Beyt-i Baki';

    if (!kasnak || !zeminHavuz) return;
    kasnak.textContent = '';
    zeminHavuz.textContent = '';
    if (listeSatirlari) listeSatirlari.textContent = '';
    if (noktaKapsayici) noktaKapsayici.textContent = '';
    pencereKayitlari = [];
    kafesKayitlari = [];

    for (var i = 0; i < 10; i++) {
      var no = i + 1;
      var komsuNo = ((i + 1) % 10) + 1;
      var beyit = veri.beyitler[i] || {
        id: no,
        misralar: ['[YER TUTUCU]', '[YER TUTUCU]'],
        anaDuygu: '[YER TUTUCU]',
        anlam: '[YER TUTUCU]',
        bugun: '[YER TUTUCU]',
        gorsel: ''
      };
      var duygu =
        typeof beyit.anaDuygu === 'string' && beyit.anaDuygu.trim()
          ? beyit.anaDuygu.trim()
          : '[YER TUTUCU]';

      var palet = VITRAY_PALETLERI[i % VITRAY_PALETLERI.length];

      /* 3B Pencere Paneli: Tek Kemer Çerçevesi + Vitray + Altında Büyük İtalik Ana Duygu */
      var panel = el('div', {
        className: 'pencere-paneli' + (window.FX.Ilerleme.yanmisMi(no) ? ' is-yanmis' : ''),
        'data-pencere-id': String(no),
        style:
          '--vitray-ana: ' +
          palet.ana +
          '; --vitray-ikincil: ' +
          palet.ikincil +
          '; --vitray-vurgu: ' +
          palet.vurgu +
          '; --vitray-isik-rgb: ' +
          palet.isikRgb +
          '; transform: rotateY(' +
          -i * 36 +
          'deg) translateZ(calc(-1 * var(--yaricap)));'
      });

      var kemerCerceveSvg = svgEl(
        'svg',
        {
          viewBox: '0 0 270 396',
          preserveAspectRatio: 'none',
          fill: 'none',
          class: 'pencere-cerceve-svg',
          'aria-hidden': 'true'
        },
        [
          svgEl('path', {
            d: 'M135 3 L170 15 L205 39 L235 70 L256 108 L266 147 L268 186 L268 394 L2 394 L2 186 L4 147 L14 108 L35 70 L65 39 L100 15 Z',
            class: 'pencere-tek-kemer-cizgi'
          })
        ]
      );

      var cizimCerceveEl = cizimCercevesiUret(beyit, no);
      var gercekGorselVar = Boolean(beyit && typeof beyit.gorsel === 'string' && beyit.gorsel.trim());
      var cizimYuva = el(
        'div',
        { className: 'pencere-cizim-yuva' + (gercekGorselVar ? ' has-gercek-gorsel' : '') },
        [cizimCerceveEl]
      );
      if (gercekGorselVar) {
        var cizimImg = cizimCerceveEl.querySelector('img');
        if (cizimImg) {
          cizimImg.addEventListener('error', function () {
            cizimYuva.classList.remove('has-gercek-gorsel');
          });
        }
      }

      var kemerGovde = el(
        'div',
        {
          className: 'pencere-kemer-govde',
          'aria-label': 'Pencere ' + ikiHane(no) + ' — ' + duygu
        },
        [
          vitrayCamKatmaniUret(),
          vitrayKursunKatmaniUret(),
          kemerCerceveSvg,
          el('span', {
            className: 'pencere-ust-no',
            text: ROMA_RAKAMLARI[i] + ' · PENCERE ' + ikiHane(no)
          }),
          cizimYuva
        ]
      );

      var altDuygu = el('p', { className: 'pencere-alt-duygu', text: duygu });
      var huzme = el('div', { className: 'pencere-isik-huzmesi', 'aria-hidden': 'true' });

      panel.appendChild(kemerGovde);
      panel.appendChild(altDuygu);
      panel.appendChild(huzme);
      kasnak.appendChild(panel);

      /* Komşu iki pencere arasındaki ara kafes paneli (%15 opaklık) */
      var kafesPanel = el(
        'div',
        {
          className: 'kafes-paneli',
          'aria-hidden': 'true',
          style: 'transform: rotateY(' + -(i * 36 + 18) + 'deg) translateZ(calc(-1 * var(--yaricap)));'
        },
        [araKafesSvgUret()]
      );
      kasnak.appendChild(kafesPanel);
      kafesKayitlari.push({
        el: kafesPanel,
        solNo: no,
        sagNo: komsuNo
      });

      /* Alt kontrol çubuğundaki 10 ilerleme noktası */
      var noktaBtn = null;
      if (noktaKapsayici) {
        (function (hedefIndeks, pencereNo) {
          noktaBtn = el('button', {
            type: 'button',
            className:
              'ilerleme-nokta' +
              (hedefIndeks === 0 ? ' is-etkin' : '') +
              (window.FX.Ilerleme.yanmisMi(pencereNo) ? ' is-yanmis' : ''),
            'aria-label': 'Pencere ' + ikiHane(pencereNo),
            onClick: function () {
              if (kubbeMotoru) {
                kubbeMotoru.pencereyeGit(hedefIndeks, false);
              }
            }
          });
          noktaKapsayici.appendChild(noktaBtn);
        })(i, no);
      }

      /* Zemin Taş Derzi ve Kalıcı Eğik Işık Havuzu */
      var rad = (i * 36 * Math.PI) / 180;
      var sin = Math.sin(rad);
      var cos = Math.cos(rad);
      var derz = svgEl('line', {
        x1: (500 + sin * 190).toFixed(1),
        y1: (500 - cos * 190).toFixed(1),
        x2: (500 + sin * 460).toFixed(1),
        y2: (500 - cos * 460).toFixed(1),
        stroke: '#C9A227',
        'stroke-width': '1',
        'stroke-opacity': '0.16'
      });
      zeminHavuz.appendChild(derz);

      var solRad = ((i * 36 - 11) * Math.PI) / 180;
      var sagRad = ((i * 36 + 11) * Math.PI) / 180;
      var icSolRad = ((i * 36 - 5) * Math.PI) / 180;
      var icSagRad = ((i * 36 + 5) * Math.PI) / 180;

      var izNoktalar = [
        (500 + Math.sin(solRad) * 455).toFixed(1) + ',' + (500 - Math.cos(solRad) * 455).toFixed(1),
        (500 + Math.sin(sagRad) * 455).toFixed(1) + ',' + (500 - Math.cos(sagRad) * 455).toFixed(1),
        (500 + Math.sin(icSagRad) * 198).toFixed(1) + ',' + (500 - Math.cos(icSagRad) * 198).toFixed(1),
        (500 + Math.sin(icSolRad) * 198).toFixed(1) + ',' + (500 - Math.cos(icSolRad) * 198).toFixed(1)
      ].join(' ');

      var zeminIz = svgEl('polygon', {
        points: izNoktalar,
        class: 'zemin-pencere-izi' + (window.FX.Ilerleme.yanmisMi(no) ? ' is-yanmis' : ''),
        style: '--vitray-isik-rgb: ' + palet.isikRgb + ';'
      });
      zeminHavuz.appendChild(zeminIz);

      /* Liste Görünümü Satırı */
      var listeDurumEl = el('span', {
        className: 'liste-satir-durum',
        text: window.FX.Ilerleme.yanmisMi(no) ? 'Pencere aydınlandı' : 'İncelemeye açık'
      });

      if (listeSatirlari) {
        (function (pencereNo) {
          var satirDugme = el('button', {
            type: 'button',
            className: 'eylem-dugme liste-satir-eylem',
            text: 'Pencereden içeri',
            onClick: function () {
              pencereSeciminiIsle(pencereNo);
            }
          });

          listeSatirlari.appendChild(
            el('div', { className: 'liste-satir' }, [
              el('span', { className: 'liste-satir-no', text: ROMA_RAKAMLARI[pencereNo - 1] }),
              el('div', {}, [
                el('p', { className: 'liste-satir-duygu', text: duygu }),
                listeDurumEl
              ]),
              satirDugme
            ])
          );
        })(no);
      }

      pencereKayitlari.push({
        id: no,
        el: panel,
        kemerEl: kemerGovde,
        zeminIzEl: zeminIz,
        listeDurumEl: listeDurumEl,
        noktaEl: noktaBtn
      });
    }

    tavanTezhibiniInsaEt();
    isikSayaciniGuncelle();
  }

  function isikSayaciniGuncelle() {
    var yananSayi = window.FX.Ilerleme.sayi();
    var sayacEl = document.getElementById('aydinlanan-sayac');
    var sifirlaEl = document.getElementById('ilerleme-sifirla-dugme');
    var mekan = document.getElementById('kubbe-mekani');
    var tavanSahne = document.getElementById('tavan-sahne');
    var tavanDurum = document.getElementById('tavan-durum-satir');

    if (sayacEl) {
      sayacEl.textContent = yananSayi + ' / 10 PENCERE AYDINLANDI';
    }
    if (tavanDurum) {
      tavanDurum.textContent = yananSayi + ' / 10 DİLİM AYDINLANDI';
    }
    if (sifirlaEl) {
      sifirlaEl.hidden = yananSayi === 0;
    }

    pencereKayitlari.forEach(function (k) {
      var yanmis = window.FX.Ilerleme.yanmisMi(k.id);
      k.el.classList.toggle('is-yanmis', yanmis);
      k.zeminIzEl.classList.toggle('is-yanmis', yanmis);
      if (k.noktaEl) {
        k.noktaEl.classList.toggle('is-yanmis', yanmis);
      }
      if (k.listeDurumEl) {
        k.listeDurumEl.textContent = yanmis ? 'Pencere aydınlandı' : 'İncelemeye açık';
      }
    });

    tavanDilimKayitlari.forEach(function (d) {
      var dYanmis = window.FX.Ilerleme.yanmisMi(d.id);
      d.el.classList.toggle('is-yanmis', dYanmis);
      if (d.huzmeEl) d.huzmeEl.classList.toggle('is-yanmis', dYanmis);
      if (d.cekirdekEl) d.cekirdekEl.classList.toggle('is-yanmis', dYanmis);
      if (d.kasnakEl) d.kasnakEl.classList.toggle('is-yanmis', dYanmis);
    });

    tavanKaburgaKayitlari.forEach(function (kb) {
      var kbYanmis = kb.bagli.some(function (id) {
        return window.FX.Ilerleme.yanmisMi(id);
      });
      kb.el.classList.toggle('is-yanmis-kaburga', kbYanmis);
    });

    if (mekan) {
      mekan.classList.toggle('is-tam-aydinlik', yananSayi === 10);
    }
    if (tavanSahne) {
      tavanSahne.classList.toggle('is-tam-parlak', yananSayi === 10);
      tavanSahne.style.setProperty('--tavan-aydinlik', (yananSayi / 10).toFixed(2));
    }
    tozRenginiEsitle();
  }

  function yaziKusaginiGuncelle(indeks) {
    var veri = veriAl();
    var beyit = veri.beyitler[indeks];
    var misralar =
      beyit && Array.isArray(beyit.misralar) && beyit.misralar.length
        ? beyit.misralar
        : ['[YER TUTUCU]', '[YER TUTUCU]'];

    var m1 = typeof misralar[0] === 'string' ? misralar[0] : '';
    var m2 = typeof misralar[1] === 'string' ? misralar[1] : '';

    var kusakAlan = document.getElementById('yazi-kusagi-alan');
    var textPathEl = document.getElementById('yazi-kusagi-textpath');
    var metinEl = document.getElementById('yazi-kusagi-metin');
    var mobilM1 = document.getElementById('kusak-mobil-m1');
    var mobilM2 = document.getElementById('kusak-mobil-m2');

    if (textPathEl) {
      textPathEl.textContent = m2 ? m1 + '   ·   ' + m2 : m1;
    }
    if (metinEl && textPathEl) {
      metinEl.style.fontSize = '';
      try {
        var boy = textPathEl.getComputedTextLength();
        if (boy > 1070) {
          var olcekli = Math.max(20.5, (25 * 1070) / boy);
          metinEl.style.fontSize = olcekli.toFixed(1) + 'px';
        }
      } catch (e) {}
    }

    if (mobilM1) mobilM1.textContent = m1;
    if (mobilM2) mobilM2.textContent = m2;

    /* Altın harflerin soldan sağa belirme geçişini yeniden başlat */
    if (kusakAlan) {
      kusakAlan.classList.remove('is-kusak-acik');
      void kusakAlan.offsetWidth;
      kusakAlan.classList.add('is-kusak-acik');
    }
  }

  function aktifPencereAltCubugunuGuncelle(indeks) {
    var no = indeks + 1;
    var sayac = document.getElementById('aktif-pencere-sayac');
    var girDugme = document.getElementById('pencere-gir-dugme');

    if (sayac) {
      sayac.textContent = 'PENCERE ' + ikiHane(no) + ' / 10';
    }
    if (girDugme) {
      girDugme.textContent = 'Pencereden içeri';
    }

    yaziKusaginiGuncelle(indeks);
    tozRenginiEsitle();

    pencereKayitlari.forEach(function (k, idx) {
      if (!k.noktaEl) return;
      var etkin = idx === indeks;
      k.noktaEl.classList.toggle('is-etkin', etkin);
      if (etkin) {
        k.noktaEl.setAttribute('aria-current', 'true');
      } else {
        k.noktaEl.removeAttribute('aria-current');
      }
    });
  }

  function pencereSeciminiIsle(pencereNo) {
    if (gecitIslemde) return;
    if (pencereNo < 1 || pencereNo > 10) return;
    window.location.hash = '#/beyit/' + pencereNo;
  }

  /* ==========================================================================
     2. PENCEREDEN İÇERİ: ÜÇ DURAKLI BEYİT SAHNESİ (I. OKU · II. ÇÖZ · III. GÖR)
     ========================================================================== */
  function cozPerdesiniAyarla(yuzde) {
    var ham = Number(yuzde);
    if (Number.isNaN(ham)) ham = 50;
    cozYuzdeDegeri = Math.min(100, Math.max(0, ham));
    var kutu = document.getElementById('coz-perde-kutu');
    var menzil = document.getElementById('coz-menzil');
    if (kutu) kutu.style.setProperty('--coz-yuzde', cozYuzdeDegeri.toFixed(2) + '%');
    if (menzil) menzil.value = String(Math.round(cozYuzdeDegeri));
  }

  function durakGoster(hedefDurak) {
    aktifDurak = hedefDurak;
    if (hedefDurak > enYuksekDurak) enYuksekDurak = hedefDurak;

    for (var d = 1; d <= 3; d++) {
      var sahne = document.getElementById('durak-' + d);
      var btn = document.getElementById('durak-btn-' + d);
      if (sahne) {
        if (d === hedefDurak) {
          sahne.hidden = false;
          void sahne.offsetWidth;
          sahne.classList.add('is-gorunur');
        } else {
          sahne.classList.remove('is-gorunur');
          sahne.hidden = true;
        }
      }
      if (btn) {
        btn.classList.toggle('is-etkin', d === hedefDurak);
        btn.classList.toggle('is-acildi', d <= enYuksekDurak);
      }
    }

    /* 3. durağa geçildiğinde hareket azaltma etkinse doğrudan aydınlat ve pencereyi yak */
    if (hedefDurak === 3 && window.FX.hareketAzaltildiMi()) {
      kandiliTamamla();
    }
  }

  var kandilGezilenMesafe = 0;
  var kandilTamamlandi = false;

  function kandiliTamamla() {
    if (kandilTamamlandi) return;
    kandilTamamlandi = true;

    var kandilCerceve = document.getElementById('kandil-cerceve');
    var durumEtiket = document.getElementById('kandil-durum-etiket');
    var tumuDugme = document.getElementById('kandil-tumu-dugme');
    var yanmaNotu = document.getElementById('pencere-yanma-notu');

    if (kandilCerceve) kandilCerceve.classList.add('is-tam-acik');
    if (durumEtiket) durumEtiket.textContent = 'ÇİZİM TAMAMEN AYDINLANDI';
    if (tumuDugme) tumuDugme.hidden = true;
    if (yanmaNotu) yanmaNotu.hidden = false;

    /* Üç durak tamamlandı: Pencere yanmış sayılır ve kubbe zeminine ışık düşer */
    if (aktifBeyitId) {
      window.FX.Ilerleme.yak(aktifBeyitId);
      isikSayaciniGuncelle();
      if (kubbeMotoru) kubbeMotoru.yenidenCiz();
    }
  }

  function beyitIceriginiHazirla(pencereNo) {
    var veri = veriAl();
    var beyit = veri.beyitler[pencereNo - 1] || {
      id: pencereNo,
      misralar: ['[YER TUTUCU: 1. mısra]', '[YER TUTUCU: 2. mısra]'],
      anaDuygu: '[YER TUTUCU]',
      anlam: '[YER TUTUCU]',
      bugun: '[YER TUTUCU]',
      gorsel: ''
    };

    var etiket = document.getElementById('beyit-pencere-etiket');
    if (etiket) etiket.textContent = 'PENCERE ' + ikiHane(pencereNo) + ' / 10';

    var misralar =
      Array.isArray(beyit.misralar) && beyit.misralar.length
        ? beyit.misralar
        : ['[YER TUTUCU: 1. mısra]', '[YER TUTUCU: 2. mısra]'];

    /* I. Durak: OKU */
    var okuBlok = document.getElementById('oku-beyit-blok');
    if (okuBlok) {
      okuBlok.textContent = '';
      misralar.forEach(function (m) {
        okuBlok.appendChild(el('p', { className: 'oku-misra', text: m }));
      });
    }

    /* II. Durak: ÇÖZ (Her mısra ayrı satır, anlam veriden olduğu gibi) */
    var cozDivan = document.getElementById('coz-divan-metin');
    var cozAnlam = document.getElementById('coz-anlam-metin');
    if (cozDivan) {
      cozDivan.textContent = '';
      misralar.forEach(function (m) {
        cozDivan.appendChild(el('p', { className: 'coz-divan-satir', text: m }));
      });
    }
    if (cozAnlam) {
      cozAnlam.textContent = '';
      cozAnlam.appendChild(
        el('p', {
          className: 'coz-gunumuz-paragraf',
          text:
            typeof beyit.anlam === 'string' && beyit.anlam.length > 0
              ? beyit.anlam
              : '[YER TUTUCU: Günümüz Türkçesiyle anlamı]'
        })
      );
    }
    cozPerdesiniAyarla(50);

    /* III. Durak: GÖR */
    var aydinlikKatman = document.getElementById('gor-cizim-aydinlik');
    var kandilCerceve = document.getElementById('kandil-cerceve');
    var durumEtiket = document.getElementById('kandil-durum-etiket');
    var tumuDugme = document.getElementById('kandil-tumu-dugme');
    var bugunMetin = document.getElementById('gor-bugun-metin');
    var yanmaNotu = document.getElementById('pencere-yanma-notu');

    kandilGezilenMesafe = 0;
    kandilTamamlandi = false;

    if (aydinlikKatman) {
      aydinlikKatman.textContent = '';
      aydinlikKatman.appendChild(cizimCercevesiUret(beyit, pencereNo));
    }
    if (kandilCerceve) {
      var eskiTaban = kandilCerceve.querySelector('.gor-los-taban');
      if (eskiTaban) kandilCerceve.removeChild(eskiTaban);
      var losTaban = el('div', { className: 'gor-los-taban', 'aria-hidden': 'true' }, [
        cizimCercevesiUret(beyit, pencereNo)
      ]);
      kandilCerceve.insertBefore(losTaban, kandilCerceve.firstChild);

      kandilCerceve.classList.remove('is-tam-acik');
      kandilCerceve.style.setProperty('--kx', '50%');
      kandilCerceve.style.setProperty('--ky', '48%');
    }
    if (durumEtiket) {
      durumEtiket.textContent = 'ÇİZİM LOŞ — PARMAĞINIZI VEYA İMLECİ KANDİL GİBİ GEZDİRİN';
    }
    if (tumuDugme) tumuDugme.hidden = false;
    if (bugunMetin) {
      bugunMetin.textContent =
        typeof beyit.bugun === 'string' && beyit.bugun.trim()
          ? beyit.bugun.trim()
          : '[YER TUTUCU: Bugün ne demek?]';
    }
    if (yanmaNotu) {
      yanmaNotu.hidden = !window.FX.Ilerleme.yanmisMi(pencereNo);
    }

    enYuksekDurak = 1;
    durakGoster(1);
  }

  function beyitEtkilesimleriniBagla() {
    /* Durak rayı düğmeleri */
    [1, 2, 3].forEach(function (d) {
      var btn = document.getElementById('durak-btn-' + d);
      if (btn) {
        btn.addEventListener('click', function () {
          durakGoster(d);
        });
      }
    });

    var okuIleri = document.getElementById('oku-ileri-dugme');
    var cozIleri = document.getElementById('coz-ileri-dugme');
    if (okuIleri) {
      okuIleri.addEventListener('click', function () {
        durakGoster(2);
      });
    }
    if (cozIleri) {
      cozIleri.addEventListener('click', function () {
        durakGoster(3);
      });
    }

    /* II. Durak: ÇÖZ Çizgi Sürükleme + Klavye/Düğme Eşdeğerleri */
    var cozKutu = document.getElementById('coz-perde-kutu');
    var cozMenzil = document.getElementById('coz-menzil');
    var cozSifirla = document.getElementById('coz-sifirla-dugme');
    var cozTamamla = document.getElementById('coz-tamamla-dugme');

    if (cozKutu) {
      var cozSurukleniyor = false;
      function pointerIleCoz(clientX) {
        if (window.innerWidth <= 760) return;
        var r = cozKutu.getBoundingClientRect();
        var yuzde = ((clientX - r.left) / Math.max(1, r.width)) * 100;
        cozPerdesiniAyarla(yuzde);
      }

      cozKutu.addEventListener('pointerdown', function (e) {
        if (window.innerWidth <= 760) return;
        cozSurukleniyor = true;
        if (cozKutu.setPointerCapture) {
          try {
            cozKutu.setPointerCapture(e.pointerId);
          } catch (err) {}
        }
        pointerIleCoz(e.clientX);
      });

      cozKutu.addEventListener('pointermove', function (e) {
        if (!cozSurukleniyor) return;
        pointerIleCoz(e.clientX);
      });

      cozKutu.addEventListener('pointerup', function () {
        cozSurukleniyor = false;
      });
      cozKutu.addEventListener('pointercancel', function () {
        cozSurukleniyor = false;
      });
    }

    if (cozMenzil) {
      cozMenzil.addEventListener('input', function () {
        cozPerdesiniAyarla(cozMenzil.value);
      });
    }
    if (cozSifirla) {
      cozSifirla.addEventListener('click', function () {
        cozPerdesiniAyarla(0);
      });
    }
    if (cozTamamla) {
      cozTamamla.addEventListener('click', function () {
        cozPerdesiniAyarla(100);
      });
    }

    /* III. Durak: GÖR Kandil Gezdirme + Tamamını Aydınlat Düğmesi */
    var kandilCerceve = document.getElementById('kandil-cerceve');
    var kandilTumu = document.getElementById('kandil-tumu-dugme');
    if (kandilCerceve) {
      var sonKx = null;
      var sonKy = null;

      function kandilTasi(clientX, clientY) {
        if (kandilTamamlandi) return;
        var r = kandilCerceve.getBoundingClientRect();
        var x = Math.max(0, Math.min(r.width, clientX - r.left));
        var y = Math.max(0, Math.min(r.height, clientY - r.top));

        kandilCerceve.style.setProperty('--kx', ((x / Math.max(1, r.width)) * 100).toFixed(1) + '%');
        kandilCerceve.style.setProperty('--ky', ((y / Math.max(1, r.height)) * 100).toFixed(1) + '%');

        if (sonKx !== null && sonKy !== null) {
          var dx = x - sonKx;
          var dy = y - sonKy;
          kandilGezilenMesafe += Math.sqrt(dx * dx + dy * dy);
          if (kandilGezilenMesafe > 250) {
            kandiliTamamla();
          }
        }
        sonKx = x;
        sonKy = y;
      }

      kandilCerceve.addEventListener(
        'pointermove',
        function (e) {
          kandilTasi(e.clientX, e.clientY);
        },
        { passive: true }
      );

      kandilCerceve.addEventListener('pointerdown', function (e) {
        sonKx = null;
        sonKy = null;
        kandilTasi(e.clientX, e.clientY);
      });
    }

    if (kandilTumu) {
      kandilTumu.addEventListener('click', kandiliTamamla);
    }

    /* Kapatma ve Sonraki Pencere Eylemleri */
    var kubbeyeDon = document.getElementById('kubbeye-don-dugme');
    var sonrakiGec = document.getElementById('sonraki-pencere-gec-dugme');

    if (kubbeyeDon) {
      kubbeyeDon.addEventListener('click', function () {
        window.location.hash = '#/kubbe';
      });
    }

    if (sonrakiGec) {
      sonrakiGec.addEventListener('click', function () {
        kandiliTamamla();
        var mevcut = aktifBeyitId || 1;
        var sonrakiNo = (mevcut % 10) + 1;
        window.location.hash = '#/beyit/' + sonrakiNo;
      });
    }

    /* Esc ile Beyit sahnesinden Kubbeye geri küçülme */
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && aktifBeyitId !== null && !gecitIslemde) {
        window.location.hash = '#/kubbe';
      }
    });
  }

  /* ==========================================================================
     HASH YÖNLENDİRME VE KEMER GEÇİDİ KOORDİNASYONU
     ========================================================================== */
  function beyitSahnesiniAc(pencereNo) {
    var sahneEl = document.getElementById('beyit-sahnesi');
    var icEl = document.getElementById('beyit-oda-ic');
    if (!sahneEl || !icEl) return;

    var zatenAcik = !sahneEl.hidden && document.body.classList.contains('beyit-acik');

    if (kubbeMotoru) {
      kubbeMotoru.tavanModunuAyarla(false);
      kubbeMotoru.uyandir();
      kubbeMotoru.pencereyeGit(pencereNo - 1, true);
    }

    aktifBeyitId = pencereNo;

    if (zatenAcik) {
      beyitIceriginiHazirla(pencereNo);
      sahneEl.scrollTop = 0;
      return;
    }

    beyitIceriginiHazirla(pencereNo);

    var kayit = pencereKayitlari[pencereNo - 1];
    var kaynakKemer = kayit ? kayit.kemerEl : null;

    gecitIslemde = true;
    window.FX.kemerGecidiAc(kaynakKemer, sahneEl, icEl, function () {
      gecitIslemde = false;
      if (tozSistemi) tozSistemi.durumuGuncelle();
      var geriBtn = document.getElementById('kubbeye-don-dugme');
      if (geriBtn) geriBtn.focus();
    });
    if (tozSistemi) tozSistemi.durumuGuncelle();
  }

  function beyitSahnesiniKapat() {
    var sahneEl = document.getElementById('beyit-sahnesi');
    var icEl = document.getElementById('beyit-oda-ic');
    if (!sahneEl || !icEl || sahneEl.hidden) {
      aktifBeyitId = null;
      return;
    }

    var kapananNo = aktifBeyitId || 1;
    aktifBeyitId = null;

    if (kubbeMotoru) {
      kubbeMotoru.pencereyeGit(kapananNo - 1, true);
    }

    var kayit = pencereKayitlari[kapananNo - 1];
    var hedefKemer = kayit ? kayit.kemerEl : null;

    gecitIslemde = true;
    window.FX.kemerGecidiKapat(hedefKemer, sahneEl, icEl, function () {
      gecitIslemde = false;
      if (tozSistemi) tozSistemi.durumuGuncelle();
      var girBtn = document.getElementById('pencere-gir-dugme');
      if (girBtn) girBtn.focus();
    });
  }

  function menuEtkinliginiGuncelle(bolum) {
    var baglantilar = document.querySelectorAll('.kose-baglanti');
    for (var i = 0; i < baglantilar.length; i++) {
      var b = baglantilar[i];
      b.classList.toggle('is-etkin', b.getAttribute('data-bolum') === bolum);
    }
  }

  function ekSekmeyiKapat() {
    if (!aktifEkSekme) return;
    var kayit = ekSekmeler[aktifEkSekme];
    aktifEkSekme = null;
    document.body.classList.remove('ek-sekme-acik');
    if (kayit && typeof kayit.kapat === 'function') {
      kayit.kapat();
    }
    if (tozSistemi) tozSistemi.durumuGuncelle();
  }

  function rotayiUygula() {
    var ham = (window.location.hash || '#/kubbe').replace(/^#\/?/, '').trim();
    var parcalar = ham ? ham.split('/') : ['kubbe'];
    var bolum = parcalar[0] || 'kubbe';
    var param = parcalar[1] ? Number(parcalar[1]) : null;

    if (bolum === 'beyit' && param >= 1 && param <= 10) {
      ekSekmeyiKapat();
      menuEtkinliginiGuncelle('kubbe');
      if (aktifBeyitId !== param) {
        beyitSahnesiniAc(param);
      }
      return;
    }

    if (ekSekmeler[bolum]) {
      var acilisSahne = document.getElementById('acilis-sahne');
      if (acilisSahne && !acilisSahne.hidden) {
        acilisSahne.click();
      }
      if (aktifEkSekme && aktifEkSekme !== bolum) {
        ekSekmeyiKapat();
      }
      beyitSahnesiniKapat();
      if (kubbeMotoru) kubbeMotoru.tavanModunuAyarla(false);
      var listePanel = document.getElementById('liste-gorunumu-panel');
      if (listePanel && !listePanel.hidden) {
        listePanel.hidden = true;
        document.body.classList.remove('liste-acik');
      }
      aktifEkSekme = bolum;
      document.body.classList.add('ek-sekme-acik');
      menuEtkinliginiGuncelle(bolum);
      if (tozSistemi) tozSistemi.durumuGuncelle();
      if (typeof ekSekmeler[bolum].ac === 'function') {
        ekSekmeler[bolum].ac(param);
      }
      return;
    }

    /* Varsayılan: Kubbe sahnesi */
    ekSekmeyiKapat();
    menuEtkinliginiGuncelle('kubbe');
    if (aktifBeyitId !== null) {
      beyitSahnesiniKapat();
    }
    if (kubbeMotoru) {
      window.requestAnimationFrame(kubbeMotoru.olcuYenile);
    }
  }

  /* Yeni bölümler ve masa oyunu sekmesi tek kayıtla eklenir */
  function sekmeKaydet(ad, kurucu) {
    if (!ad) return;
    if (typeof kurucu === 'function') {
      ekSekmeler[ad] = { ac: kurucu, kapat: null };
    } else if (kurucu && typeof kurucu.ac === 'function') {
      ekSekmeler[ad] = kurucu;
    }
    var mevcutBolum = ((window.location.hash || '').replace(/^#\/?/, '').trim().split('/')[0]) || '';
    if (mevcutBolum === ad && kubbeMotoru) {
      rotayiUygula();
    }
  }

  function listeGorunumuKur() {
    var acBtn = document.getElementById('liste-gorunumu-dugme');
    var kapatBtn = document.getElementById('liste-kapat-dugme');
    var panel = document.getElementById('liste-gorunumu-panel');
    if (!acBtn || !kapatBtn || !panel) return;

    function goster(acik) {
      if (acik && kubbeMotoru) {
        kubbeMotoru.tavanModunuAyarla(false);
      }
      panel.hidden = !acik;
      document.body.classList.toggle('liste-acik', acik);
      acBtn.setAttribute('aria-expanded', String(acik));
      if (acik) {
        document.body.classList.add('sahne-uyandi');
        kapatBtn.focus();
      } else {
        acBtn.focus();
      }
      if (tozSistemi) tozSistemi.durumuGuncelle();
    }

    acBtn.addEventListener('click', function () {
      goster(panel.hidden);
    });

    kapatBtn.addEventListener('click', function () {
      goster(false);
    });

    /* prefers-reduced-motion etkinse doğrudan düz, okunaklı görünüm açılır */
    if (window.FX.hareketAzaltildiMi()) {
      document.body.classList.add('hareket-azaltildi', 'sahne-uyandi');
      panel.hidden = false;
      document.body.classList.add('liste-acik');
      acBtn.setAttribute('aria-expanded', 'true');
      kapatBtn.hidden = true;
    }
  }

  /* ==========================================================================
     2.5. BÂKÎ'NİN HAYATI SAYFASI (Asimetrik Sergi Sayfası + Kemer Çizimi)
     ========================================================================== */
  var hayatKuruldu = false;
  var hayatKaydirmaBaglandi = false;

  function hayatSayfasiniInsaEt() {
    var sahne = document.getElementById('hayat-sahne');
    if (!sahne) return;
    var veri = veriAl();
    var h = veri.hayat || {};
    var baslik = typeof h.baslik === 'string' && h.baslik.trim() ? h.baslik.trim() : 'Bâkî (1526–1600)';
    var hamMetin = typeof h.metin === 'string' && h.metin.trim() ? h.metin.trim() : '[YER TUTUCU: Biyografi]';
    var paragraflar = hamMetin.split(/\n\s*\n/).filter(function (p) {
      return p.trim().length > 0;
    });

    sahne.textContent = '';

    /* Sol Sütun: Sivri Kemerli Portre Çerçevesi */
    var portreCerceve = el('div', { className: 'hayat-portre-cerceve', id: 'hayat-portre-cerceve' });

    function portreYerTutucuEkle() {
      portreCerceve.appendChild(
        el('div', { className: 'hayat-portre-yer-tutucu' }, [
          svgEl(
            'svg',
            { viewBox: '0 0 36 36', fill: 'none', class: 'hayat-yildiz-svg', 'aria-hidden': 'true' },
            [svgEl('use', { href: '#yildiz-madalyon' })]
          ),
          el('span', { className: 'hayat-portre-isim', text: 'Bâkî' }),
          el('span', { className: 'hayat-portre-yil', text: '1526 – 1600' }),
          el('span', { className: 'hayat-portre-not', text: '[YER TUTUCU: Bâkî Portresi]' })
        ])
      );
    }

    var portreSrc = typeof h.portre === 'string' ? h.portre.trim() : '';
    if (portreSrc) {
      var img = el('img', {
        className: 'hayat-portre-img',
        alt: h.portreAlt || 'Bâkî portresi'
      });
      img.addEventListener('error', function () {
        if (img.parentNode === portreCerceve) portreCerceve.removeChild(img);
        if (!portreCerceve.querySelector('.hayat-portre-yer-tutucu')) portreYerTutucuEkle();
      });
      img.src = portreSrc;
      portreCerceve.appendChild(img);
    } else {
      portreYerTutucuEkle();
    }

    portreCerceve.appendChild(el('div', { className: 'hayat-portre-isik', 'aria-hidden': 'true' }));
    portreCerceve.appendChild(
      svgEl(
        'svg',
        {
          viewBox: '0 0 270 338',
          preserveAspectRatio: 'none',
          fill: 'none',
          class: 'hayat-portre-svg',
          'aria-hidden': 'true'
        },
        [
          svgEl('path', {
            d: 'M135 4 C211 32 266 92 266 160 V334 H4 V160 C4 92 59 32 135 4 Z',
            class: 'hayat-kemer-dis',
            id: 'hayat-kemer-dis'
          }),
          svgEl('path', {
            d: 'M135 15 C203 41 255 98 255 160 V323 H15 V160 C15 98 67 41 135 15 Z',
            class: 'hayat-kemer-ic',
            id: 'hayat-kemer-ic'
          })
        ]
      )
    );

    var solSutun = el('aside', { className: 'hayat-portre-sutun', 'aria-label': 'Bâkî portre çerçevesi' }, [
      portreCerceve,
      el('div', { className: 'hayat-portre-alt-etiket' }, [
        el('span', { className: 'hayat-alt-ad', text: 'Mahmud Abdülbâkî' }),
        el('span', { text: '1526 – 1600' })
      ])
    ]);

    /* Sağ Sütun: Birebir Biyografi Metni ve Metindeki 3 Tarih Durağı */
    var paragrafElemanlari = paragraflar.map(function (p) {
      return el('p', { className: 'hayat-paragraf', text: p });
    });

    var paragrafKapsayici = el('div', { className: 'hayat-paragraflar' }, [
      svgEl(
        'svg',
        { viewBox: '0 0 24 24', fill: 'none', class: 'hayat-kose-sus', 'aria-hidden': 'true' },
        [svgEl('path', { d: 'M1 23 V1 H23 M6 15 V6 H15', stroke: 'currentColor', 'stroke-width': '1.2' })]
      )
    ].concat(paragrafElemanlari));

    var tarihSeridi = el('div', { className: 'hayat-tarih-serit', 'aria-label': 'Metinde geçen tarihler' }, [
      el('div', { className: 'hayat-tarih-oge' }, [
        el('span', { className: 'hayat-tarih-yil', text: '1526' }),
        el('span', { className: 'hayat-tarih-etiket', text: 'İstanbul’da doğumu' })
      ]),
      el('div', { className: 'hayat-tarih-oge' }, [
        el('span', { className: 'hayat-tarih-yil', text: '1566' }),
        el('span', { className: 'hayat-tarih-etiket', text: 'Kanûnî Mersiyesi' })
      ]),
      el('div', { className: 'hayat-tarih-oge' }, [
        el('span', { className: 'hayat-tarih-yil', text: '7 Nisan 1600' }),
        el('span', { className: 'hayat-tarih-etiket', text: 'İstanbul’da vefatı' })
      ])
    ]);

    var altGezinme = el('div', { className: 'hayat-alt-gezinme' }, [
      el('a', { href: '#/kubbe', className: 'eylem-dugme', text: 'Kubbedeki Beyitlere Geç →' }),
      el('a', { href: '#/divan-kapilari', className: 'katalog-cizgi-dugme', text: 'Divan Kapıları Oyunu' })
    ]);

    var sagSutun = el('article', { className: 'hayat-metin-sutun' }, [
      el('div', { className: 'hayat-ust-serit' }, [
        el('span', { className: 'etiket-kucuk katalog-etiket', text: 'BİYOGRAFİ' }),
        el('span', { className: 'hayat-cizgi-sus', 'aria-hidden': 'true' })
      ]),
      el('h1', { className: 'hayat-baslik', text: baslik }),
      paragrafKapsayici,
      tarihSeridi,
      altGezinme
    ]);

    sahne.appendChild(
      el('div', { className: 'hayat-kapsayici' }, [
        el('div', { className: 'hayat-izgara' }, [solSutun, sagSutun])
      ])
    );

    if (!hayatKaydirmaBaglandi) {
      hayatKaydirmaBaglandi = true;
      sahne.addEventListener(
        'scroll',
        function () {
          if (window.FX.hareketAzaltildiMi()) return;
          var cerceve = document.getElementById('hayat-portre-cerceve');
          if (!cerceve) return;
          var maks = Math.max(1, sahne.scrollHeight - sahne.clientHeight);
          var oran = Math.max(0, Math.min(1, sahne.scrollTop / maks));
          var ix = (22 + oran * 56).toFixed(1) + '%';
          var iy = (16 + oran * 52).toFixed(1) + '%';
          cerceve.style.setProperty('--isik-x', ix);
          cerceve.style.setProperty('--isik-y', iy);
        },
        { passive: true }
      );
    }

    hayatKuruldu = true;
  }

  function hayatSayfasiniAc() {
    var sahne = document.getElementById('hayat-sahne');
    if (!sahne) return;
    if (!hayatKuruldu) hayatSayfasiniInsaEt();

    sahne.hidden = false;
    sahne.scrollTop = 0;
    menuEtkinliginiGuncelle('hayati');

    var azaltildi = window.FX.hareketAzaltildiMi();

    /* Açılışta sivri kemer çerçevesi kendini çizer (stroke-dashoffset) */
    ['hayat-kemer-dis', 'hayat-kemer-ic'].forEach(function (id) {
      var yol = document.getElementById(id);
      if (!yol) return;
      if (azaltildi) {
        yol.style.strokeDasharray = '';
        yol.style.strokeDashoffset = '0';
        return;
      }
      try {
        var boy = Math.ceil(yol.getTotalLength() || 1100);
        yol.style.transition = 'none';
        yol.style.strokeDasharray = String(boy);
        yol.style.strokeDashoffset = String(boy);
        void yol.getBoundingClientRect();
        yol.style.transition = '';
        yol.style.strokeDashoffset = '0';
      } catch (e) {}
    });

    /* Paragrafları yumuşakça ve eksiksiz görünür kıl */
    var paragraflar = sahne.querySelectorAll('.hayat-paragraf');
    if (azaltildi || typeof window.IntersectionObserver !== 'function') {
      for (var i = 0; i < paragraflar.length; i++) {
        paragraflar[i].classList.add('is-gorunur');
      }
      return;
    }

    var gozlemci = new IntersectionObserver(
      function (kayitlar) {
        kayitlar.forEach(function (k) {
          if (k.isIntersecting) {
            k.target.classList.add('is-gorunur');
            gozlemci.unobserve(k.target);
          }
        });
      },
      { root: sahne, threshold: 0.05 }
    );

    for (var j = 0; j < paragraflar.length; j++) {
      paragraflar[j].classList.remove('is-gorunur');
      gozlemci.observe(paragraflar[j]);
    }

    /* Güvenlik ağı: tüm paragraflar her durumda görünür kalsın */
    window.setTimeout(function () {
      for (var k = 0; k < paragraflar.length; k++) {
        paragraflar[k].classList.add('is-gorunur');
      }
    }, 500);
  }

  function hayatSayfasiniKapat() {
    var sahne = document.getElementById('hayat-sahne');
    if (sahne) sahne.hidden = true;
  }

  /* ==========================================================================
     2.6. EDEBÎ KİŞİLİĞİ VE ESERLERİ SAYFASI (Editoryal Metin + 4 Kitap Kartı)
     ========================================================================== */
  var eserlerKuruldu = false;

  function eserlerSayfasiniInsaEt() {
    var sahne = document.getElementById('eserler-sahne');
    if (!sahne) return;

    var veri = veriAl();
    var hamKisilik =
      typeof veri.edebiKisilik === 'string' && veri.edebiKisilik.trim()
        ? veri.edebiKisilik.trim()
        : '[YER TUTUCU: Edebî Kişiliği]';
    var kisilikParagraflar = hamKisilik.split(/\n\s*\n/).filter(function (p) {
      return p.trim().length > 0;
    });
    var eserListesi = Array.isArray(veri.eserler) ? veri.eserler : [];

    sahne.textContent = '';

    var ustBaslik = el('header', { className: 'eserler-sayfa-baslik' }, [
      el('div', { className: 'eserler-ust-serit' }, [
        el('span', { className: 'etiket-kucuk katalog-etiket', text: 'SANAT ANLAYIŞI VE KÜLLİYAT' }),
        el('span', { className: 'hayat-cizgi-sus', 'aria-hidden': 'true' })
      ]),
      el('h1', { className: 'eserler-baslik', text: 'Edebî Kişiliği ve Eserleri' })
    ]);

    /* 1. Bölüm: Edebî Kişiliği */
    var kisilikCerceve = el('div', { className: 'edebi-kisilik-cerceve' }, [
      svgEl(
        'svg',
        { viewBox: '0 0 24 24', fill: 'none', class: 'edebi-kisilik-kose edebi-kisilik-kose--sag', 'aria-hidden': 'true' },
        [svgEl('path', { d: 'M1 23 V1 H23 M6 15 V6 H15', stroke: 'currentColor', 'stroke-width': '1.2' })]
      ),
      svgEl(
        'svg',
        { viewBox: '0 0 24 24', fill: 'none', class: 'edebi-kisilik-kose edebi-kisilik-kose--alt', 'aria-hidden': 'true' },
        [svgEl('path', { d: 'M1 23 V1 H23 M6 15 V6 H15', stroke: 'currentColor', 'stroke-width': '1.2' })]
      )
    ].concat(
      kisilikParagraflar.map(function (p) {
        return el('p', { className: 'eserler-paragraf', text: p });
      })
    ));

    var kisilikBolum = el('section', { className: 'edebi-kisilik-bolum', 'aria-labelledby': 'edebi-kisilik-baslik' }, [
      el('div', { className: 'eserler-bolum-baslik-satir' }, [
        el('h2', { id: 'edebi-kisilik-baslik', className: 'eserler-alt-baslik', text: 'Edebî Kişiliği' })
      ]),
      kisilikCerceve
    ]);

    /* İnce Tezhip Yıldızlı Ayırıcı */
    var ayirici = el('div', { className: 'eserler-ayirici', 'aria-hidden': 'true' }, [
      el('span', { className: 'eserler-ayirici-cizgi' }),
      svgEl(
        'svg',
        { viewBox: '0 0 36 36', fill: 'none', class: 'eserler-ayirici-yildiz' },
        [svgEl('use', { href: '#yildiz-madalyon' })]
      ),
      el('span', { className: 'eserler-ayirici-cizgi' })
    ]);

    /* 2. Bölüm: 4 Etkileşimli Eser Kitabı (2x2) */
    var tumDugme = el('button', {
      type: 'button',
      className: 'eserler-tum-dugme',
      id: 'eserler-tum-dugme',
      text: 'Tüm Kapakları Aç'
    });

    var kitapKartlari = [];

    function tumDugmeMetniniEsitle() {
      var hepsiAcik =
        kitapKartlari.length > 0 &&
        kitapKartlari.every(function (k) {
          return k.classList.contains('is-acik');
        });
      tumDugme.textContent = hepsiAcik ? 'Tüm Kapakları Kapat' : 'Tüm Kapakları Aç';
    }

    var izgara = el('div', { className: 'eserler-izgara' });

    eserListesi.forEach(function (eser, idx) {
      var romen = ROMA_RAKAMLARI[idx] || String(idx + 1);
      var ad = typeof eser.ad === 'string' && eser.ad.trim() ? eser.ad.trim() : '[YER TUTUCU]';
      var aciklama =
        typeof eser.aciklama === 'string' && eser.aciklama.trim() ? eser.aciklama.trim() : '[YER TUTUCU]';
      var gorselSrc = typeof eser.gorsel === 'string' ? eser.gorsel.trim() : '';

      var gorselAlan = el('div', { className: 'eser-kapak-gorsel-alan' });

      function yerTutucuKoy() {
        gorselAlan.appendChild(
          el('div', { className: 'eser-kapak-yer-tutucu' }, [
            svgEl(
              'svg',
              { viewBox: '0 0 36 36', fill: 'none', class: 'eser-kapak-yildiz', 'aria-hidden': 'true' },
              [svgEl('use', { href: '#yildiz-madalyon' })]
            ),
            el('span', { className: 'eser-kapak-yer-metin', text: '[YER TUTUCU: Görsel 0' + (idx + 1) + ']' })
          ])
        );
      }

      if (gorselSrc) {
        var img = el('img', { className: 'eser-kapak-img', alt: ad });
        img.addEventListener('error', function () {
          if (img.parentNode === gorselAlan) gorselAlan.removeChild(img);
          if (!gorselAlan.querySelector('.eser-kapak-yer-tutucu')) yerTutucuKoy();
        });
        img.src = gorselSrc;
        gorselAlan.appendChild(img);
      } else {
        yerTutucuKoy();
      }

      var icSayfa = el('div', { className: 'eser-ic-sayfa' }, [
        el('div', { className: 'eser-ic-ust' }, [
          el('span', { className: 'eser-ic-no', text: romen + ' · ESER' }),
          el('h3', { className: 'eser-ic-ad', text: ad }),
          el('p', { className: 'eser-ic-aciklama', text: aciklama })
        ]),
        el('div', { className: 'eser-ic-alt' }, [
          el('span', { text: 'Bâkî Külliyatı' }),
          el('span', { text: 'Kapağı kapat ↺' })
        ])
      ]);

      var onKapak = el('div', { className: 'eser-kapak', 'aria-hidden': 'true' }, [
        el('div', { className: 'eser-kapak-ust' }, [
          el('span', { text: romen }),
          el('span', { text: 'ESER 0' + (idx + 1) })
        ]),
        gorselAlan,
        el('div', { className: 'eser-kapak-alt' }, [
          el('span', { className: 'eser-kapak-ad', text: ad }),
          el('span', { className: 'eser-kapak-ipucu', text: 'Kapağı arala →' })
        ])
      ]);

      var kart = el(
        'button',
        {
          type: 'button',
          className: 'eser-kitap',
          'aria-expanded': 'false',
          'aria-label': ad + ' — eser kapağını aç veya kapat'
        },
        [icSayfa, onKapak]
      );

      kart.addEventListener('click', function () {
        var acik = kart.classList.toggle('is-acik');
        kart.setAttribute('aria-expanded', String(acik));
        tumDugmeMetniniEsitle();
      });

      kitapKartlari.push(kart);
      izgara.appendChild(kart);
    });

    tumDugme.addEventListener('click', function () {
      var hepsiAcik = kitapKartlari.every(function (k) {
        return k.classList.contains('is-acik');
      });
      var hedef = !hepsiAcik;
      kitapKartlari.forEach(function (k) {
        k.classList.toggle('is-acik', hedef);
        k.setAttribute('aria-expanded', String(hedef));
      });
      tumDugmeMetniniEsitle();
    });

    var eserlerGirisMetin = typeof veri.eserlerGiris === 'string' ? veri.eserlerGiris.trim() : '';
    var eserlerSonucMetin = typeof veri.eserlerSonuc === 'string' ? veri.eserlerSonuc.trim() : '';

    var eserlerBaslikSarmal = [
      el('h2', { id: 'eserler-listesi-baslik', className: 'eserler-alt-baslik', text: 'Başlıca Eserleri' })
    ];
    if (eserlerGirisMetin) {
      eserlerBaslikSarmal.push(el('p', { className: 'eserler-giris-metin', text: eserlerGirisMetin }));
    }
    eserlerBaslikSarmal.push(
      el('p', { className: 'eserler-alt-not', text: 'Açıklamaları görmek için kitap kapaklarına tıklayın.' })
    );

    var eserlerBolumCocuklar = [
      el('div', { className: 'eserler-bolum-baslik-satir' }, [
        el('div', { className: 'eserler-baslik-grubu' }, eserlerBaslikSarmal),
        tumDugme
      ]),
      izgara
    ];

    if (eserlerSonucMetin) {
      eserlerBolumCocuklar.push(
        el('p', { className: 'eserler-sonuc-not', text: eserlerSonucMetin })
      );
    }

    var eserlerBolum = el('section', { 'aria-labelledby': 'eserler-listesi-baslik' }, eserlerBolumCocuklar);

    var altGezinme = el('div', { className: 'eserler-alt-gezinme' }, [
      el('a', { href: '#/kubbe', className: 'eylem-dugme', text: 'Kubbedeki Beyitlere Geç →' }),
      el('a', { href: '#/hayati', className: 'katalog-cizgi-dugme', text: 'Bâkî’nin Hayatı' }),
      el('a', { href: '#/divan-kapilari', className: 'katalog-cizgi-dugme', text: 'Divan Kapıları Oyunu' })
    ]);

    sahne.appendChild(
      el('div', { className: 'eserler-kapsayici' }, [
        ustBaslik,
        kisilikBolum,
        ayirici,
        eserlerBolum,
        altGezinme
      ])
    );

    eserlerKuruldu = true;
  }

  function eserlerSayfasiniAc() {
    var sahne = document.getElementById('eserler-sahne');
    if (!sahne) return;
    if (!eserlerKuruldu) eserlerSayfasiniInsaEt();

    sahne.hidden = false;
    sahne.scrollTop = 0;
    menuEtkinliginiGuncelle('eserler');

    var paragraflar = sahne.querySelectorAll('.eserler-paragraf');
    for (var i = 0; i < paragraflar.length; i++) {
      paragraflar[i].classList.add('is-gorunur');
    }
  }

  function eserlerSayfasiniKapat() {
    var sahne = document.getElementById('eserler-sahne');
    if (sahne) sahne.hidden = true;
  }

  function baslat() {
    window.FX.Ilerleme.yukle();
    kubbeSahnesiniInsaEt();

    var mekan = document.getElementById('kubbe-mekani');
    var rotor = document.getElementById('kubbe-rotor');
    var kaburgaGrup = document.getElementById('kaburga-cizgileri');

    kubbeMotoru = window.FX.kubbeMotoruKur({
      mekan: mekan,
      rotor: rotor,
      paneller: pencereKayitlari,
      kafesler: kafesKayitlari,
      kaburgaGrup: kaburgaGrup,
      onPencereDegisti: aktifPencereAltCubugunuGuncelle,
      onPencereSecildi: pencereSeciminiIsle,
      onTavanDegisti: tavanDugmesiniGuncelle
    });

    aktifPencereAltCubugunuGuncelle(0);
    tavanDugmesiniGuncelle(false);

    /* Alt çubuk yön, tavan bakışı ve giriş düğmeleri */
    var oncekiBtn = document.getElementById('onceki-pencere-dugme');
    var sonrakiBtn = document.getElementById('sonraki-pencere-dugme');
    var girBtn = document.getElementById('pencere-gir-dugme');
    var tavanBtn = document.getElementById('tavan-bak-dugme');

    if (tavanBtn) {
      tavanBtn.addEventListener('click', function () {
        kubbeMotoru.tavanDegistir();
      });
    }

    if (oncekiBtn) {
      oncekiBtn.addEventListener('click', function () {
        kubbeMotoru.adimDon(-1);
      });
    }
    if (sonrakiBtn) {
      sonrakiBtn.addEventListener('click', function () {
        kubbeMotoru.adimDon(1);
      });
    }
    if (girBtn) {
      girBtn.addEventListener('click', function () {
        pencereSeciminiIsle(kubbeMotoru.aktifIndeksAl() + 1);
      });
    }

    var sifirlaBtn = document.getElementById('ilerleme-sifirla-dugme');
    if (sifirlaBtn) {
      sifirlaBtn.addEventListener('click', function () {
        window.FX.Ilerleme.sifirla();
        isikSayaciniGuncelle();
        if (kubbeMotoru) kubbeMotoru.yenidenCiz();
      });
    }

    listeGorunumuKur();
    beyitEtkilesimleriniBagla();

    sekmeKaydet('hayati', { ac: hayatSayfasiniAc, kapat: hayatSayfasiniKapat });
    sekmeKaydet('hayat', { ac: hayatSayfasiniAc, kapat: hayatSayfasiniKapat });
    sekmeKaydet('eserler', { ac: eserlerSayfasiniAc, kapat: eserlerSayfasiniKapat });
    sekmeKaydet('edebi-kisiligi-ve-eserleri', { ac: eserlerSayfasiniAc, kapat: eserlerSayfasiniKapat });

    tozSistemi = window.FX.tozZerreleriniKur(document.getElementById('toz-kanvas'));
    tozRenginiEsitle();

    window.addEventListener('hashchange', rotayiUygula);
    rotayiUygula();

    window.FX.acilisAnimasyonunuBaslat(function () {
      if (kubbeMotoru) kubbeMotoru.olcuYenile();
      if (tozSistemi) tozSistemi.durumuGuncelle();
    });
  }

  window.SERGI = {
    sekmeKaydet: sekmeKaydet
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', baslat);
  } else {
    baslat();
  }
})();
