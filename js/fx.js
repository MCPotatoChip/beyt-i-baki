(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var DEPO_ANAHTARI = 'baki_kubbe_yanan_pencereler_v3';
  var ACILIS_OTURUM_ANAHTARI = 'baki_kubbe_acilis_oynadi_v1';

  var KEMER_NOKTALARI = [
    [0.50, 0.00],
    [0.63, 0.035],
    [0.76, 0.095],
    [0.87, 0.175],
    [0.95, 0.27],
    [0.99, 0.37],
    [1.00, 0.47],
    [1.00, 1.00],
    [0.00, 1.00],
    [0.00, 0.47],
    [0.01, 0.37],
    [0.05, 0.27],
    [0.13, 0.175],
    [0.24, 0.095],
    [0.37, 0.035]
  ];

  /* Tepede az sayıda, yavaş parlayan yıldız konumları (xOran, yOran, yaricap, sure, gecikme) */
  var TAVAN_YILDIZLARI = [
    [0.08, 0.09, 1.4, 7.2, 0.0],
    [0.15, 0.21, 1.8, 8.6, 1.4],
    [0.23, 0.11, 1.2, 6.4, 2.7],
    [0.31, 0.24, 1.5, 9.1, 0.8],
    [0.37, 0.07, 1.3, 7.8, 3.3],
    [0.19, 0.30, 1.2, 8.2, 4.1],
    [0.63, 0.08, 1.3, 7.5, 1.9],
    [0.69, 0.23, 1.6, 8.9, 0.5],
    [0.77, 0.13, 1.2, 6.8, 3.0],
    [0.84, 0.22, 1.7, 9.4, 2.1],
    [0.92, 0.10, 1.4, 7.1, 1.1],
    [0.81, 0.30, 1.2, 8.4, 3.7]
  ];

  var yananKume = new Set();
  var sonYananPencereId = null;

  function hareketAzaltildiMi() {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      return false;
    }
  }

  /* Sekme gizliyken CSS animasyonlarını durdur */
  function sekmeGorunurlugunuEsitle() {
    if (document.body) {
      document.body.classList.toggle('sekme-gizli', Boolean(document.hidden));
    }
  }
  document.addEventListener('visibilitychange', sekmeGorunurlugunuEsitle);

  function ilerlemeYukle() {
    try {
      window.localStorage.removeItem('baki_kubbe_yanan_pencereler_v2');
      window.localStorage.removeItem('baki_kalan_kubbe_yildizlar_v1');
      window.localStorage.removeItem('baki_kalan_kubbe_tamamlandi_v1');
      var ham = window.localStorage.getItem(DEPO_ANAHTARI);
      if (!ham) return;
      var dizi = JSON.parse(ham);
      if (Array.isArray(dizi)) {
        dizi.forEach(function (n) {
          var no = Number(n);
          if (no >= 1 && no <= 10) yananKume.add(no);
        });
      }
    } catch (e) {}
  }

  function ilerlemeKaydet() {
    try {
      window.localStorage.setItem(DEPO_ANAHTARI, JSON.stringify(Array.from(yananKume)));
    } catch (e) {}
  }

  var Ilerleme = {
    yukle: ilerlemeYukle,
    yanmisMi: function (id) {
      return yananKume.has(Number(id));
    },
    yak: function (id) {
      var no = Number(id);
      if (no < 1 || no > 10) return false;
      var yeni = !yananKume.has(no);
      yananKume.add(no);
      if (yeni) {
        sonYananPencereId = no;
        ilerlemeKaydet();
      }
      return yeni;
    },
    sonYananiTuket: function () {
      var v = sonYananPencereId;
      sonYananPencereId = null;
      return v;
    },
    sayi: function () {
      return yananKume.size;
    },
    sifirla: function () {
      yananKume.clear();
      sonYananPencereId = null;
      ilerlemeKaydet();
    }
  };

  /* --- 100svh Orta Sahneye Göre 3B Kubbe Ölçü Hesaplama --- */
  function kubbeOlculeriniGuncelle() {
    var vw = Math.max(320, window.innerWidth);
    var vh = Math.max(460, window.innerHeight);
    var ortaSahne = document.getElementById('kubbe-orta-sahne');
    var ortaRect = ortaSahne ? ortaSahne.getBoundingClientRect() : null;
    var ortaY = ortaRect && ortaRect.height > 120 ? ortaRect.height : vh * 0.66;

    /* Karşıdaki pencere ekranda 1:1 (pencereG x pencereY), yan pencereler 1/1.5 ölçeğinde görünür */
    var maksPencereY = Math.min(445, Math.max(185, Math.min(ortaY * 0.67, ortaY - 122)));
    var maksGenislikOrani = vw <= 520 ? vw * 0.52 : vw <= 960 ? vw * 0.32 : vw * 0.21;
    var pencereG = Math.round(
      Math.min(286, Math.max(150, Math.min(maksGenislikOrani, maksPencereY * 0.68)))
    );
    var pencereY = Math.round(Math.min(maksPencereY, pencereG / 0.62));

    var yaricap = Math.round(pencereG * 2.88);
    var perspektif = Math.round(yaricap * 1.35);
    var zItme = Math.round(yaricap * 0.56);
    var kafesG = Math.round(pencereG * 0.54);

    var kok = document.documentElement;
    kok.style.setProperty('--pencere-g', pencereG + 'px');
    kok.style.setProperty('--pencere-y', pencereY + 'px');
    kok.style.setProperty('--kafes-g', kafesG + 'px');
    kok.style.setProperty('--yaricap', yaricap + 'px');
    kok.style.setProperty('--perspektif', perspektif + 'px');
    kok.style.setProperty('--z-itme', zItme + 'px');

    var yildizBosluk = document.getElementById('tepe-yildiz-bosluk');
    var yildizRect = yildizBosluk ? yildizBosluk.getBoundingClientRect() : null;
    var kasnakMerkezY = ortaRect ? ortaRect.top + ortaRect.height * 0.42 : vh * 0.48;

    return {
      vw: vw,
      vh: vh,
      pencereG: pencereG,
      pencereY: pencereY,
      kafesG: kafesG,
      yaricap: yaricap,
      perspektif: perspektif,
      zItme: zItme,
      ortaMerkezX: ortaRect ? ortaRect.left + ortaRect.width / 2 : vw / 2,
      ortaMerkezY: kasnakMerkezY,
      yildizX: vw / 2,
      yildizY: yildizRect && yildizRect.height > 0 ? yildizRect.top + yildizRect.height * 0.48 : 22
    };
  }

  /* Kaburgaların ve tavan yıldızlarının başlık/menü arkasından geçmesini önleyen maske güncellemesi */
  function yaziKorumaMaskesiniGuncelle(olculer) {
    var tamAlan = document.getElementById('maske-tam-alan');
    var baslikKoruma = document.getElementById('maske-baslik-koruma');
    var menuKoruma = document.getElementById('maske-menu-koruma');

    if (tamAlan) {
      tamAlan.setAttribute('width', String(olculer.vw));
      tamAlan.setAttribute('height', String(olculer.vh));
    }

    var baslikEl = document.getElementById('acilis-baslik');
    var altBaslikEl = document.getElementById('acilis-altbaslik');
    if (baslikKoruma && baslikEl && altBaslikEl) {
      var r1 = baslikEl.getBoundingClientRect();
      var r2 = altBaslikEl.getBoundingClientRect();
      if (r1.width > 0 && r2.width > 0) {
        var sol = Math.min(r1.left, r2.left) - 22;
        var ust = Math.min(r1.top, r2.top) - 10;
        var sag = Math.max(r1.right, r2.right) + 22;
        var alt = Math.max(r1.bottom, r2.bottom) + 12;
        baslikKoruma.setAttribute('x', sol.toFixed(1));
        baslikKoruma.setAttribute('y', ust.toFixed(1));
        baslikKoruma.setAttribute('width', Math.max(0, sag - sol).toFixed(1));
        baslikKoruma.setAttribute('height', Math.max(0, alt - ust).toFixed(1));
      }
    }

    var menuEl = document.querySelector('.kose-menu');
    if (menuKoruma && menuEl) {
      var rm = menuEl.getBoundingClientRect();
      if (rm.width > 0 && rm.height > 0) {
        menuKoruma.setAttribute('x', (rm.left - 28).toFixed(1));
        menuKoruma.setAttribute('y', '0');
        menuKoruma.setAttribute('width', (rm.width + 56).toFixed(1));
        menuKoruma.setAttribute('height', (rm.bottom + 18).toFixed(1));
      }
    }

    var kusakKoruma = document.getElementById('maske-kusak-koruma');
    var kusakEl = document.getElementById('yazi-kusagi-alan');
    if (kusakKoruma && kusakEl) {
      var rk = kusakEl.getBoundingClientRect();
      if (rk.width > 0 && rk.height > 0) {
        /* Başlık ile yazı kuşağı arasında kopuk kaburga parçaları kalmaması için üstten başlık altına birleşir */
        var baslikAltY = baslikEl ? baslikEl.getBoundingClientRect().top - 8 : rk.top - 4;
        var korumaUst = Math.min(rk.top - 6, baslikAltY);
        kusakKoruma.setAttribute('x', (rk.left - 16).toFixed(1));
        kusakKoruma.setAttribute('y', korumaUst.toFixed(1));
        kusakKoruma.setAttribute('width', (rk.width + 32).toFixed(1));
        kusakKoruma.setAttribute('height', Math.max(0, rk.bottom - korumaUst + 8).toFixed(1));
      }
    }
  }

  /* İki nokta arasındaki birim dik (normal) vektörü döndürür */
  function birimNormal(ax, ay, bx, by) {
    var dx = bx - ax;
    var dy = by - ay;
    var boy = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: -dy / boy, y: dx / boy };
  }

  /* Tepedeki tek göbekten inip perspektifle kalınlaşan konik kaburga poligonu */
  function konikKaburgaYolu(x0, y0, cx, cy, x1, y1, w0, wc, w1) {
    var n0 = birimNormal(x0, y0, cx, cy);
    var n1 = birimNormal(cx, cy, x1, y1);
    var nc = { x: (n0.x + n1.x) * 0.5, y: (n0.y + n1.y) * 0.5 };
    var ncBoy = Math.sqrt(nc.x * nc.x + nc.y * nc.y) || 1;
    nc.x /= ncBoy;
    nc.y /= ncBoy;

    var x0L = x0 + n0.x * w0;
    var y0L = y0 + n0.y * w0;
    var cxL = cx + nc.x * wc;
    var cyL = cy + nc.y * wc;
    var x1L = x1 + n1.x * w1;
    var y1L = y1 + n1.y * w1;

    var x1R = x1 - n1.x * w1;
    var y1R = y1 - n1.y * w1;
    var cxR = cx - nc.x * wc;
    var cyR = cy - nc.y * wc;
    var x0R = x0 - n0.x * w0;
    var y0R = y0 - n0.y * w0;

    return (
      'M ' +
      x0L.toFixed(1) +
      ' ' +
      y0L.toFixed(1) +
      ' Q ' +
      cxL.toFixed(1) +
      ' ' +
      cyL.toFixed(1) +
      ' ' +
      x1L.toFixed(1) +
      ' ' +
      y1L.toFixed(1) +
      ' L ' +
      x1R.toFixed(1) +
      ' ' +
      y1R.toFixed(1) +
      ' Q ' +
      cxR.toFixed(1) +
      ' ' +
      cyR.toFixed(1) +
      ' ' +
      x0R.toFixed(1) +
      ' ' +
      y0R.toFixed(1) +
      ' Z'
    );
  }

  /* --- Ataletli 3B Kubbe Dönüşü ve Konik Kaburga Projeksiyonu --- */
  function kubbeMotoruKur(ayarlar) {
    var mekan = ayarlar.mekan;
    var rotor = ayarlar.rotor;
    var paneller = ayarlar.paneller; /* [{ id, el }] */
    var kafesler = ayarlar.kafesler || []; /* [{ el, solNo, sagNo }] */
    var tonozSvg = document.getElementById('tonoz-svg');
    var yildizTanecikGrup = document.getElementById('tepe-yildiz-tanecikleri');
    var kaburgaGrup = ayarlar.kaburgaGrup;
    var tepeYildizGrup = document.getElementById('tepe-yildiz-grubu');
    var onPencereDegisti = ayarlar.onPencereDegisti;
    var onIlkHareket = ayarlar.onIlkHareket;
    var onPencereSecildi = ayarlar.onPencereSecildi;
    var onTavanDegisti = ayarlar.onTavanDegisti;

    sekmeGorunurlugunuEsitle();

    var olculer = kubbeOlculeriniGuncelle();
    var aci = 0;
    var hedefAci = 0;
    var hiz = 0;
    var aktifIndeks = 0;
    var uyandi = false;
    var tavanAcik = false;

    var surukleniyor = false;
    var suruklemeBasladi = false;
    var suruklemeEkseni = null;
    var aktifPointerId = null;
    var baslangicX = 0;
    var baslangicY = 0;
    var sonX = 0;
    var sonY = 0;
    var sonZaman = 0;
    var suruklemeBasAci = 0;
    var basilanPanelId = null;

    var rafId = null;
    var sonKareZamani = 0;
    var tekerlekKilidi = 0;

    /* Tepedeki tek göbekten kasnak sütunlarına inen 10 ana perspektif kaburgası */
    var kaburgaElemanlari = [];

    function tonozElemanlariniHazirla() {
      if (kaburgaGrup) {
        kaburgaGrup.textContent = '';
        kaburgaElemanlari = [];

        for (var i = 0; i < 10; i++) {
          var pencereNo = i + 1;
          var komsuNo = ((i + 1) % 10) + 1;
          var kYol = document.createElementNS(SVG_NS, 'path');
          kYol.setAttribute('class', 'kaburga-konik');
          kaburgaGrup.appendChild(kYol);
          kaburgaElemanlari.push({
            indeks: i,
            bagliPencereler: [pencereNo, komsuNo],
            el: kYol
          });
        }
      }
    }

    function tepeGobegiVeYildizlariCiz() {
      if (tonozSvg) {
        tonozSvg.setAttribute('viewBox', '0 0 ' + olculer.vw + ' ' + olculer.vh);
      }

      yaziKorumaMaskesiniGuncelle(olculer);

      if (yildizTanecikGrup) {
        yildizTanecikGrup.textContent = '';
        TAVAN_YILDIZLARI.forEach(function (y) {
          var daire = document.createElementNS(SVG_NS, 'circle');
          daire.setAttribute('cx', (y[0] * olculer.vw).toFixed(1));
          daire.setAttribute('cy', (y[1] * olculer.vh).toFixed(1));
          daire.setAttribute('r', String(y[2]));
          daire.setAttribute('class', 'tavan-yildizi');
          daire.style.setProperty('--parlama-suresi', y[3] + 's');
          daire.style.setProperty('--parlama-gecikme', y[4] + 's');
          yildizTanecikGrup.appendChild(daire);
        });
      }

      if (tepeYildizGrup) {
        tepeYildizGrup.textContent = '';
        var boyut = olculer.vw <= 520 ? 28 : 32;
        var kullanim = document.createElementNS(SVG_NS, 'use');
        kullanim.setAttribute('href', '#yildiz-madalyon');
        kullanim.setAttribute('x', (olculer.yildizX - boyut / 2).toFixed(1));
        kullanim.setAttribute('y', (olculer.yildizY - boyut / 2).toFixed(1));
        kullanim.setAttribute('width', String(boyut));
        kullanim.setAttribute('height', String(boyut));
        kullanim.setAttribute(
          'class',
          'tepe-gobek-cizim' + (Ilerleme.sayi() > 0 ? ' is-parlak' : '')
        );
        tepeYildizGrup.appendChild(kullanim);
      }
    }

    tonozElemanlariniHazirla();
    tepeGobegiVeYildizlariCiz();

    function sahneyiUyandir() {
      if (uyandi) return;
      uyandi = true;
      document.body.classList.add('sahne-uyandi');
      if (typeof onIlkHareket === 'function') onIlkHareket();
      window.setTimeout(olcuYenile, 740);
    }

    var tavanSahneEl = document.getElementById('tavan-sahne');
    var tavanEvrenEl = document.getElementById('tavan-kubbe-evren');
    var tavanHazirZamanlayici = null;

    function tavanModunuAyarla(acik) {
      var yeni = Boolean(acik);
      if (yeni === tavanAcik) return;
      tavanAcik = yeni;
      document.body.classList.toggle('tavan-bakis', tavanAcik);
      if (tavanHazirZamanlayici) {
        window.clearTimeout(tavanHazirZamanlayici);
        tavanHazirZamanlayici = null;
      }
      if (tavanEvrenEl) {
        tavanEvrenEl.classList.remove('is-bakis-hazir');
      }
      if (tavanSahneEl) {
        tavanSahneEl.setAttribute('aria-hidden', String(!tavanAcik));
        tavanSahneEl.style.setProperty('--tavan-egim-x', '11deg');
        tavanSahneEl.style.setProperty('--tavan-egim-y', '0deg');
      }
      if (tavanAcik) {
        sahneyiCiz();
        tavanHazirZamanlayici = window.setTimeout(function () {
          if (tavanAcik && tavanEvrenEl) {
            tavanEvrenEl.classList.add('is-bakis-hazir');
          }
        }, 980);
      }
      if (typeof onTavanDegisti === 'function') {
        onTavanDegisti(tavanAcik);
      }
      if (!tavanAcik) {
        window.setTimeout(olcuYenile, 860);
      }
    }

    /* Yukarı bakarken fare hareketiyle gerçek 3B kubbe derinlik paralaksı */
    if (tavanSahneEl) {
      tavanSahneEl.addEventListener(
        'pointermove',
        function (e) {
          if (!tavanAcik || surukleniyor || hareketAzaltildiMi()) return;
          if (e.pointerType && e.pointerType !== 'mouse') return;
          var r = tavanSahneEl.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
          var ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
          var egimX = 11 - ny * 10;
          var egimY = nx * 12;
          tavanSahneEl.style.setProperty('--tavan-egim-x', egimX.toFixed(2) + 'deg');
          tavanSahneEl.style.setProperty('--tavan-egim-y', egimY.toFixed(2) + 'deg');
        },
        { passive: true }
      );

      tavanSahneEl.addEventListener('pointerleave', function () {
        if (!tavanAcik) return;
        tavanSahneEl.style.setProperty('--tavan-egim-x', '11deg');
        tavanSahneEl.style.setProperty('--tavan-egim-y', '0deg');
      });
    }

    function aciyiIndekseCevir(derece) {
      var tamAdim = Math.round(derece / 36);
      return ((tamAdim % 10) + 10) % 10;
    }

    /* 3B noktayı tonoz SVG düzlemine izdüşür */
    function noktaIzdusur(yerelX, yerelY, yerelZ, radyanAci) {
      var cosA = Math.cos(radyanAci);
      var sinA = Math.sin(radyanAci);
      var x3 = yerelX * cosA + yerelZ * sinA;
      var z3 = olculer.zItme + (-yerelX * sinA + yerelZ * cosA);
      var payda = Math.max(140, olculer.perspektif - z3);
      var olcek = olculer.perspektif / payda;
      return {
        x: olculer.ortaMerkezX + x3 * olcek,
        y: olculer.ortaMerkezY + yerelY * olcek,
        kos: cosA
      };
    }

    function motifSiniflariniSenkronla(aktifNo) {
      paneller.forEach(function (p) {
        p.el.classList.toggle('is-aktif', p.id === aktifNo);
        p.el.classList.toggle('is-yanmis', Ilerleme.yanmisMi(p.id));
      });

      kaburgaElemanlari.forEach(function (kb) {
        var yanmisBag = kb.bagliPencereler.some(function (no) {
          return Ilerleme.yanmisMi(no);
        });
        var aktifBag =
          !yanmisBag &&
          kb.bagliPencereler.some(function (no) {
            return no === aktifNo;
          });

        kb.el.classList.toggle('is-yanmis-bag', yanmisBag);
        kb.el.classList.toggle('is-aktif-bag', aktifBag);
      });

      if (tepeYildizGrup) {
        var yildizUse = tepeYildizGrup.querySelector('.tepe-gobek-cizim');
        if (yildizUse) {
          yildizUse.classList.toggle('is-parlak', Ilerleme.sayi() > 0);
        }
      }
    }

    function sahneyiCiz() {
      rotor.style.transform =
        'translate3d(0, 0, ' + olculer.zItme + 'px) rotateY(' + aci.toFixed(3) + 'deg)';

      if (tavanSahneEl) {
        tavanSahneEl.style.setProperty('--tavan-donus', (-aci).toFixed(3) + 'deg');
      }

      var yeniIndeks = aciyiIndekseCevir(aci);
      if (yeniIndeks !== aktifIndeks) {
        aktifIndeks = yeniIndeks;
        if (typeof onPencereDegisti === 'function') {
          onPencereDegisti(aktifIndeks);
        }
      }

      var aktifNo = aktifIndeks + 1;
      if (tavanSahneEl) {
        var tavanDilimler = tavanSahneEl.querySelectorAll('.tezhip-dilim');
        for (var td = 0; td < tavanDilimler.length; td++) {
          tavanDilimler[td].classList.toggle(
            'is-aktif',
            Number(tavanDilimler[td].getAttribute('data-dilim-id')) === aktifNo
          );
        }
        var tavanKasnaklar = tavanSahneEl.querySelectorAll('.tavan-kasnak-pencere');
        for (var tk = 0; tk < tavanKasnaklar.length; tk++) {
          tavanKasnaklar[tk].classList.toggle(
            'is-aktif',
            Number(tavanKasnaklar[tk].getAttribute('data-kasnak-id')) === aktifNo
          );
        }
      }
      Ilerleme.sonYananiTuket();

      /* Karşıdaki pencere yanlardakilerin ekranda tam 1.5 katı, yan pencereler %45 opaklıkta */
      var yanOran = 1 / 1.58;

      paneller.forEach(function (p, i) {
        var panelAci = -i * 36;
        var bagil = (((panelAci + aci) % 360) + 540) % 360 - 180;
        var mutlakAci = Math.abs(bagil);
        var rad = (bagil * Math.PI) / 180;
        var kos = Math.cos(rad);

        if (kos < -0.05) {
          p.el.style.visibility = 'hidden';
          p.el.style.pointerEvents = 'none';
          return;
        }

        p.el.style.visibility = 'visible';
        p.el.style.pointerEvents = mutlakAci < 20 ? 'auto' : 'none';

        /* 0° -> 1, >=36° -> 0 yumuşak geçiş */
        var u = Math.min(1, mutlakAci / 36);
        var yumusak = u * u * (3 - 2 * u);
        var odak = 1 - yumusak;

        var hedefEkranOlcek = yanOran + (1 - yanOran) * odak;
        if (mutlakAci > 36) {
          hedefEkranOlcek *= 1 - 0.14 * Math.min(1, (mutlakAci - 36) / 54);
        }

        var z3 = olculer.zItme - olculer.yaricap * kos;
        var projAci = olculer.perspektif / Math.max(160, olculer.perspektif - z3);
        var panelOlcek = hedefEkranOlcek / projAci;

        /* Karşıdaki pencere 1.00, yan pencereler tam 0.45 (%45) opaklık */
        var opaklik = 0.45 + 0.55 * odak;
        if (mutlakAci > 76) {
          opaklik *= Math.max(0, 1 - (mutlakAci - 76) / 16);
        }

        p.el.style.opacity = opaklik.toFixed(3);
        p.el.style.transform =
          'rotateY(' +
          panelAci +
          'deg) translateZ(' +
          -olculer.yaricap +
          'px) scale(' +
          panelOlcek.toFixed(4) +
          ')';
      });

      /* Pencereler arası kafesler (%15 sabit opaklık) */
      kafesler.forEach(function (k, i) {
        var kafesAci = -(i * 36 + 18);
        var bagil = (((kafesAci + aci) % 360) + 540) % 360 - 180;
        var mutlakAci = Math.abs(bagil);
        var kos = Math.cos((bagil * Math.PI) / 180);

        if (kos < -0.05) {
          k.el.style.visibility = 'hidden';
          return;
        }

        var z3 = olculer.zItme - olculer.yaricap * kos;
        var projKafes = olculer.perspektif / Math.max(160, olculer.perspektif - z3);
        var kafesOlcek = (yanOran * 0.96) / projKafes;

        k.el.style.visibility = 'visible';
        k.el.style.opacity = mutlakAci > 78 ? (0.15 * Math.max(0, 1 - (mutlakAci - 78) / 14)).toFixed(3) : '0.15';
        k.el.style.transform =
          'rotateY(' +
          kafesAci +
          'deg) translateZ(' +
          -olculer.yaricap +
          'px) scale(' +
          kafesOlcek.toFixed(4) +
          ')';
      });

      /* Tepedeki tek göbekten kasnağa inen, perspektifle kalınlaşan konik kaburgalar */
      var yx = olculer.yildizX;
      var yy = olculer.yildizY;
      var kasnakUstY = -olculer.pencereY * 0.36;

      kaburgaElemanlari.forEach(function (kb) {
        var derece = -(kb.indeks * 36 + 18) + aci;
        var bagil = ((derece % 360) + 540) % 360 - 180;
        var rad = (bagil * Math.PI) / 180;
        var kos = Math.cos(rad);

        if (kos < 0.18) {
          kb.el.style.display = 'none';
          return;
        }
        kb.el.style.display = '';

        var iz = noktaIzdusur(0, kasnakUstY, -olculer.yaricap, rad);
        var dx = iz.x - yx;
        var dy = Math.max(32, iz.y - yy);

        var basAcisi = Math.atan2(dy, dx);
        var x0 = yx + Math.cos(basAcisi) * 15;
        var y0 = yy + Math.sin(basAcisi) * 15;

        var cx = yx + dx * 0.76;
        var cy = y0 + dy * 0.28;

        /* Göbekte ince (0.45px yarı-kalınlık), aşağı indikçe perspektifle kalınlaşan (2.0..3.6px) yapı */
        var derinlikKatsayisi = Math.max(0, kos);
        var w0 = 0.45;
        var w1 = 1.9 + 1.7 * derinlikKatsayisi;
        var wc = (w0 + w1) * 0.44;

        kb.el.setAttribute('d', konikKaburgaYolu(x0, y0, cx, cy, iz.x, iz.y, w0, wc, w1));
      });

      motifSiniflariniSenkronla(aktifNo);
    }

    function animasyonKaresi(simdi) {
      if (document.hidden) {
        aci = hedefAci;
        hiz = 0;
        sahneyiCiz();
        rafId = null;
        sonKareZamani = 0;
        return;
      }

      if (!sonKareZamani) sonKareZamani = simdi;
      var dt = Math.min(0.034, Math.max(0.001, (simdi - sonKareZamani) / 1000));
      sonKareZamani = simdi;

      if (!surukleniyor) {
        var fark = hedefAci - aci;
        var ivme = fark * 38 - hiz * 9.8;
        hiz += ivme * dt;
        aci += hiz * dt;

        sahneyiCiz();

        if (Math.abs(fark) < 0.025 && Math.abs(hiz) < 0.06) {
          aci = hedefAci;
          hiz = 0;
          sahneyiCiz();
          rafId = null;
          sonKareZamani = 0;
          return;
        }
      } else {
        sahneyiCiz();
      }

      rafId = window.requestAnimationFrame(animasyonKaresi);
    }

    function donguyuBaslat() {
      if (document.hidden) {
        aci = hedefAci;
        hiz = 0;
        sahneyiCiz();
        return;
      }
      if (!rafId) {
        sonKareZamani = 0;
        rafId = window.requestAnimationFrame(animasyonKaresi);
      }
    }

    function adimDon(yon) {
      sahneyiUyandir();
      hedefAci = Math.round(hedefAci / 36) * 36 + yon * 36;
      if (hareketAzaltildiMi()) {
        aci = hedefAci;
        hiz = 0;
        sahneyiCiz();
      } else {
        donguyuBaslat();
      }
    }

    function pencereyeGit(hedefIndeks, aninda) {
      sahneyiUyandir();
      var mevcutAdim = Math.round(aci / 36);
      var mevcutMod = ((mevcutAdim % 10) + 10) % 10;
      var farkAdim = hedefIndeks - mevcutMod;
      if (farkAdim > 5) farkAdim -= 10;
      if (farkAdim < -5) farkAdim += 10;

      hedefAci = (mevcutAdim + farkAdim) * 36;
      if (aninda || hareketAzaltildiMi()) {
        aci = hedefAci;
        hiz = 0;
        sahneyiCiz();
      } else {
        donguyuBaslat();
      }
    }

    mekan.addEventListener('pointerdown', function (e) {
      if (
        document.body.classList.contains('beyit-acik') ||
        document.body.classList.contains('liste-acik') ||
        document.body.classList.contains('ek-sekme-acik')
      ) {
        return;
      }
      if (e.target.closest('button, a, .liste-gorunumu-panel, .tezhip-dilim')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      surukleniyor = true;
      suruklemeBasladi = false;
      suruklemeEkseni = null;
      aktifPointerId = e.pointerId;
      baslangicX = e.clientX;
      baslangicY = e.clientY;
      sonX = e.clientX;
      sonY = e.clientY;
      sonZaman = performance.now();
      suruklemeBasAci = aci;
      hiz = 0;

      var panelEl = e.target.closest('.pencere-paneli');
      basilanPanelId = panelEl ? Number(panelEl.getAttribute('data-pencere-id')) : null;
    });

    window.addEventListener(
      'pointermove',
      function (e) {
        if (!surukleniyor || e.pointerId !== aktifPointerId) return;
        var toplamDx = e.clientX - baslangicX;
        var toplamDy = e.clientY - baslangicY;
        sonY = e.clientY;

        if (!suruklemeEkseni && Math.hypot(toplamDx, toplamDy) > 8) {
          suruklemeEkseni = Math.abs(toplamDx) >= Math.abs(toplamDy) ? 'x' : 'y';
          suruklemeBasladi = true;
          mekan.classList.add('is-surukleniyor');
          if (suruklemeEkseni === 'x' && !tavanAcik) {
            sahneyiUyandir();
          }
        }

        if (!suruklemeBasladi || suruklemeEkseni !== 'x') return;

        var simdi = performance.now();
        var dtMs = Math.max(8, simdi - sonZaman);
        var anlikDx = e.clientX - sonX;
        var duyarlilik = window.innerWidth <= 640 ? 0.27 : 0.18;

        var anlikHiz = ((-anlikDx * duyarlilik) / dtMs) * 1000;
        hiz = hiz * 0.68 + anlikHiz * 0.32;
        aci = suruklemeBasAci - toplamDx * duyarlilik;
        hedefAci = aci;

        sonX = e.clientX;
        sonZaman = simdi;
        donguyuBaslat();
      },
      { passive: true }
    );

    function suruklemeBitir(e) {
      if (!surukleniyor || (aktifPointerId !== null && e.pointerId !== aktifPointerId)) return;
      surukleniyor = false;
      aktifPointerId = null;
      mekan.classList.remove('is-surukleniyor');

      if (!suruklemeBasladi) {
        if (!tavanAcik) {
          sahneyiUyandir();
          if (
            basilanPanelId &&
            basilanPanelId === aktifIndeks + 1 &&
            typeof onPencereSecildi === 'function'
          ) {
            onPencereSecildi(basilanPanelId);
          }
        }
        return;
      }

      if (suruklemeEkseni === 'y') {
        var dikeyMesafe = sonY - baslangicY;
        if (Math.abs(dikeyMesafe) > 48) {
          tavanModunuAyarla(!tavanAcik);
        }
        return;
      }

      var firlatma = Math.max(-95, Math.min(95, hiz * 0.22));
      hedefAci = Math.round((aci + firlatma) / 36) * 36;
      donguyuBaslat();
    }

    window.addEventListener('pointerup', suruklemeBitir);
    window.addEventListener('pointercancel', suruklemeBitir);

    mekan.addEventListener(
      'wheel',
      function (e) {
        if (
          tavanAcik ||
          document.body.classList.contains('beyit-acik') ||
          document.body.classList.contains('liste-acik') ||
          document.body.classList.contains('ek-sekme-acik')
        ) {
          return;
        }
        var delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(delta) < 12) return;

        var simdi = performance.now();
        if (simdi - tekerlekKilidi < 260) return;
        tekerlekKilidi = simdi;

        adimDon(delta > 0 ? 1 : -1);
      },
      { passive: true }
    );

    window.addEventListener('keydown', function (e) {
      if (
        document.body.classList.contains('beyit-acik') ||
        document.body.classList.contains('liste-acik') ||
        document.body.classList.contains('ek-sekme-acik')
      ) {
        return;
      }
      if (e.key === 'ArrowUp' && !tavanAcik) {
        e.preventDefault();
        tavanModunuAyarla(true);
      } else if ((e.key === 'ArrowDown' || e.key === 'Escape') && tavanAcik) {
        e.preventDefault();
        tavanModunuAyarla(false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        adimDon(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        adimDon(-1);
      } else if (!tavanAcik && e.key === 'Enter' && document.activeElement === mekan) {
        if (typeof onPencereSecildi === 'function') {
          onPencereSecildi(aktifIndeks + 1);
        }
      }
    });

    function olcuYenile() {
      if (tavanAcik) return;
      olculer = kubbeOlculeriniGuncelle();
      tepeGobegiVeYildizlariCiz();
      sahneyiCiz();
    }

    window.addEventListener('resize', olcuYenile);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(olcuYenile);
    }
    window.requestAnimationFrame(olcuYenile);

    return {
      adimDon: adimDon,
      pencereyeGit: pencereyeGit,
      aktifIndeksAl: function () {
        return aktifIndeks;
      },
      tavanAcikMi: function () {
        return tavanAcik;
      },
      tavanModunuAyarla: tavanModunuAyarla,
      tavanDegistir: function () {
        tavanModunuAyarla(!tavanAcik);
      },
      yenidenCiz: sahneyiCiz,
      olcuYenile: olcuYenile,
      uyandir: sahneyiUyandir
    };
  }

  /* --- FLIP + Sivri Kemer clip-path Geçidi (900ms) --- */
  function kemerPoligonMetni(kutu, vw, vh) {
    var parcalar = KEMER_NOKTALARI.map(function (nokta) {
      var px = ((kutu.left + nokta[0] * kutu.width) / vw) * 100;
      var py = ((kutu.top + nokta[1] * kutu.height) / vh) * 100;
      return px.toFixed(2) + '% ' + py.toFixed(2) + '%';
    });
    return 'polygon(' + parcalar.join(', ') + ')';
  }

  function tamEkranKemerKutusu(vw, vh) {
    return {
      left: -vw * 0.06,
      top: -vh * 1.02,
      width: vw * 1.12,
      height: vh * 2.08
    };
  }

  function varsayilanMerkezKemer(vw, vh) {
    var g = Math.min(260, vw * 0.56);
    var y = Math.min(360, vh * 0.44);
    return {
      left: (vw - g) / 2,
      top: (vh - y) / 2,
      width: g,
      height: y
    };
  }

  function kemerGecidiAc(kaynakEl, sahneEl, icEl, bittiginde) {
    var vw = Math.max(1, window.innerWidth);
    var vh = Math.max(1, window.innerHeight);

    sahneEl.hidden = false;
    sahneEl.setAttribute('aria-hidden', 'false');
    sahneEl.classList.remove('is-kapaniyor');
    document.body.classList.add('beyit-acik');

    if (hareketAzaltildiMi() || !kaynakEl || document.body.classList.contains('liste-acik')) {
      sahneEl.style.clipPath = 'none';
      icEl.style.transform = 'none';
      icEl.style.opacity = '1';
      if (typeof bittiginde === 'function') bittiginde();
      return;
    }

    var kaynakRect = kaynakEl.getBoundingClientRect();
    if (kaynakRect.width < 20 || kaynakRect.height < 20) {
      kaynakRect = varsayilanMerkezKemer(vw, vh);
    }

    var baslangicClip = kemerPoligonMetni(kaynakRect, vw, vh);
    var bitisClip = kemerPoligonMetni(tamEkranKemerKutusu(vw, vh), vw, vh);

    var dx = kaynakRect.left + kaynakRect.width / 2 - vw / 2;
    var dy = kaynakRect.top + kaynakRect.height / 2 - vh / 2;

    sahneEl.style.transition = 'none';
    icEl.style.transition = 'none';
    sahneEl.style.clipPath = baslangicClip;
    icEl.style.opacity = '0.25';
    icEl.style.transform =
      'translate3d(' + (dx * 0.35).toFixed(1) + 'px, ' + (dy * 0.35).toFixed(1) + 'px, 0) scale(0.86)';

    void sahneEl.offsetWidth;

    sahneEl.style.transition = 'clip-path 900ms cubic-bezier(0.22, 1, 0.36, 1)';
    icEl.style.transition =
      'transform 900ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms cubic-bezier(0.22, 1, 0.36, 1)';

    sahneEl.style.clipPath = bitisClip;
    icEl.style.opacity = '1';
    icEl.style.transform = 'translate3d(0, 0, 0) scale(1)';

    window.setTimeout(function () {
      if (!sahneEl.hidden && !sahneEl.classList.contains('is-kapaniyor')) {
        sahneEl.style.clipPath = 'none';
      }
      if (typeof bittiginde === 'function') bittiginde();
    }, 910);
  }

  function kemerGecidiKapat(hedefEl, sahneEl, icEl, bittiginde) {
    var vw = Math.max(1, window.innerWidth);
    var vh = Math.max(1, window.innerHeight);

    document.body.classList.remove('beyit-acik');

    if (hareketAzaltildiMi() || !hedefEl || document.body.classList.contains('liste-acik')) {
      sahneEl.hidden = true;
      sahneEl.setAttribute('aria-hidden', 'true');
      sahneEl.style.clipPath = '';
      if (typeof bittiginde === 'function') bittiginde();
      return;
    }

    var hedefRect = hedefEl.getBoundingClientRect();
    if (hedefRect.width < 20 || hedefRect.height < 20) {
      hedefRect = varsayilanMerkezKemer(vw, vh);
    }

    var baslangicClip = kemerPoligonMetni(tamEkranKemerKutusu(vw, vh), vw, vh);
    var bitisClip = kemerPoligonMetni(hedefRect, vw, vh);

    sahneEl.classList.add('is-kapaniyor');
    sahneEl.style.transition = 'none';
    sahneEl.style.clipPath = baslangicClip;

    void sahneEl.offsetWidth;

    sahneEl.style.transition = 'clip-path 900ms cubic-bezier(0.22, 1, 0.36, 1)';
    sahneEl.style.clipPath = bitisClip;

    window.setTimeout(function () {
      sahneEl.hidden = true;
      sahneEl.setAttribute('aria-hidden', 'true');
      sahneEl.classList.remove('is-kapaniyor');
      sahneEl.style.clipPath = '';
      icEl.style.transform = '';
      icEl.style.opacity = '';
      if (typeof bittiginde === 'function') bittiginde();
    }, 910);
  }

  /* --- 4. AŞAMA: Oturumda Bir Kez Oynayan, En Çok 3 sn, Tıklayınca Geçilen Kandil Açılışı --- */
  function acilisAnimasyonunuBaslat(bittiginde) {
    var sahne = document.getElementById('acilis-sahne');
    var kaburgaSvg = document.getElementById('acilis-kaburga-svg');
    var kaburgaGrup = document.getElementById('acilis-kaburga-grubu');
    if (!sahne) {
      if (typeof bittiginde === 'function') bittiginde();
      return false;
    }

    var mevcutHash = window.location.hash || '';
    var derinBaglanti =
      mevcutHash.indexOf('#/beyit/') === 0 ||
      mevcutHash.indexOf('#/divan-kapilari') === 0 ||
      mevcutHash.indexOf('#/hayat') === 0 ||
      mevcutHash.indexOf('#/eserler') === 0 ||
      mevcutHash.indexOf('#/edebi-kisiligi') === 0;
    var dahaOnceOynadi = false;
    try {
      dahaOnceOynadi = window.sessionStorage.getItem(ACILIS_OTURUM_ANAHTARI) === '1';
    } catch (e) {}

    if (hareketAzaltildiMi() || derinBaglanti || dahaOnceOynadi) {
      sahne.hidden = true;
      if (typeof bittiginde === 'function') bittiginde();
      return false;
    }

    try {
      window.sessionStorage.setItem(ACILIS_OTURUM_ANAHTARI, '1');
    } catch (e) {}

    var vw = Math.max(320, window.innerWidth);
    var vh = Math.max(460, window.innerHeight);

    if (kaburgaSvg && kaburgaGrup) {
      kaburgaSvg.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
      kaburgaGrup.textContent = '';

      var cx = vw * 0.5;
      var cy = 26;
      var hedefY = vh * 0.86;
      var acilar = [-0.46, -0.28, -0.11, 0.11, 0.28, 0.46];

      acilar.forEach(function (oran) {
        var bitisX = cx + vw * oran;
        var kontrolX = cx + vw * oran * 0.78;
        var kontrolY = cy + (hedefY - cy) * 0.3;
        var yol = document.createElementNS(SVG_NS, 'path');
        yol.setAttribute('class', 'acilis-kaburga-cizgi');
        yol.setAttribute(
          'd',
          'M ' +
            cx.toFixed(1) +
            ' ' +
            cy.toFixed(1) +
            ' Q ' +
            kontrolX.toFixed(1) +
            ' ' +
            kontrolY.toFixed(1) +
            ' ' +
            bitisX.toFixed(1) +
            ' ' +
            hedefY.toFixed(1)
        );
        kaburgaGrup.appendChild(yol);
        try {
          var boy = Math.ceil(yol.getTotalLength() || 820);
          yol.style.strokeDasharray = String(boy);
          yol.style.strokeDashoffset = String(boy);
        } catch (e) {}
      });
    }

    var zamanlayicilar = [];
    var bitti = false;

    function acilisBitir() {
      if (bitti) return;
      bitti = true;
      zamanlayicilar.forEach(function (id) {
        window.clearTimeout(id);
      });
      sahne.removeEventListener('click', acilisBitir);
      window.removeEventListener('keydown', tusIleGec);
      sahne.hidden = true;
      document.body.classList.remove(
        'acilis-aktif',
        'acilis-kaburgalar',
        'acilis-pencereler',
        'acilis-baslik'
      );
      if (typeof bittiginde === 'function') bittiginde();
    }

    function tusIleGec(e) {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        acilisBitir();
      }
    }

    document.body.classList.add('acilis-aktif');
    sahne.hidden = false;
    sahne.addEventListener('click', acilisBitir);
    window.addEventListener('keydown', tusIleGec);

    /* 1. Adım (~340ms): Kandil ışığı genişlerken kaburgalar stroke-dashoffset ile çizilir */
    zamanlayicilar.push(
      window.setTimeout(function () {
        if (bitti) return;
        document.body.classList.add('acilis-kaburgalar');
        if (kaburgaGrup) {
          var cizgiler = kaburgaGrup.querySelectorAll('.acilis-kaburga-cizgi');
          for (var i = 0; i < cizgiler.length; i++) {
            cizgiler[i].style.strokeDashoffset = '0';
          }
        }
      }, 340)
    );

    /* 2. Adım (~1220ms): Pencereler ve kubbe sahnesi belirir */
    zamanlayicilar.push(
      window.setTimeout(function () {
        if (bitti) return;
        document.body.classList.add('acilis-pencereler');
      }, 1220)
    );

    /* 3. Adım (~1920ms): Başlık en son gelir */
    zamanlayicilar.push(
      window.setTimeout(function () {
        if (bitti) return;
        document.body.classList.add('acilis-baslik');
      }, 1920)
    );

    /* 4. Adım (~2780ms <= 3000ms): Açılış tamamlanır */
    zamanlayicilar.push(window.setTimeout(acilisBitir, 2780));
    return true;
  }

  /* --- 4. AŞAMA: Işık Huzmesinde Az Sayıda Toz Zerresi (Tek Canvas, 60 fps) --- */
  function tozZerreleriniKur(kanvas) {
    if (!kanvas || hareketAzaltildiMi()) {
      return {
        renkGuncelle: function () {},
        durumuGuncelle: function () {}
      };
    }

    var ctx = null;
    try {
      ctx = kanvas.getContext('2d');
    } catch (e) {}
    if (!ctx) {
      return {
        renkGuncelle: function () {},
        durumuGuncelle: function () {}
      };
    }

    var ZERRE_SAYISI = 24;
    var genislik = 0;
    var yukseklik = 0;
    var dpr = 1;
    var aktifRenkRgb = '245, 222, 152';
    var pencereYanmis = false;
    var rafId = null;
    var sonZaman = 0;
    var zerreler = [];

    function zerreOlustur(rastgeleY) {
      var yOran = rastgeleY ? 0.34 + Math.random() * 0.62 : 0.92 + Math.random() * 0.08;
      var koniYari = (0.12 + (yOran - 0.34) * 0.18) * Math.min(genislik || 1200, 960);
      return {
        x: (genislik || 1200) * 0.5 + (Math.random() * 2 - 1) * koniYari,
        y: (yukseklik || 600) * yOran,
        r: 0.75 + Math.random() * 1.25,
        vy: -(8 + Math.random() * 11),
        salinimGenlik: 5 + Math.random() * 10,
        salinimHiz: 0.45 + Math.random() * 0.65,
        faz: Math.random() * Math.PI * 2,
        tabanOpaklik: 0.16 + Math.random() * 0.34
      };
    }

    function boyutGuncelle() {
      var rect = kanvas.getBoundingClientRect();
      genislik = Math.max(1, Math.round(rect.width));
      yukseklik = Math.max(1, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      kanvas.width = Math.round(genislik * dpr);
      kanvas.height = Math.round(yukseklik * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (zerreler.length === 0) {
        for (var i = 0; i < ZERRE_SAYISI; i++) {
          zerreler.push(zerreOlustur(true));
        }
      }
    }

    function calismaliMi() {
      return (
        !document.hidden &&
        !hareketAzaltildiMi() &&
        !document.body.classList.contains('beyit-acik') &&
        !document.body.classList.contains('liste-acik') &&
        !document.body.classList.contains('tavan-bakis') &&
        !document.body.classList.contains('ek-sekme-acik')
      );
    }

    function kareCiz(simdi) {
      if (!calismaliMi()) {
        rafId = null;
        sonZaman = 0;
        ctx.clearRect(0, 0, genislik, yukseklik);
        return;
      }

      if (!sonZaman) sonZaman = simdi;
      var dt = Math.min(0.05, Math.max(0.001, (simdi - sonZaman) / 1000));
      sonZaman = simdi;

      ctx.clearRect(0, 0, genislik, yukseklik);

      var merkezX = genislik * 0.5;
      var ustSinir = yukseklik * 0.30;
      var altSinir = yukseklik * 0.98;
      var gorunurlukCarpani = pencereYanmis ? 1.0 : 0.62;

      for (var i = 0; i < zerreler.length; i++) {
        var z = zerreler[i];
        z.y += z.vy * dt;
        z.faz += z.salinimHiz * dt;

        if (z.y < ustSinir) {
          zerreler[i] = zerreOlustur(false);
          z = zerreler[i];
        }

        var cizX = z.x + Math.sin(z.faz) * z.salinimGenlik;
        var yIlerleme = (z.y - ustSinir) / Math.max(1, altSinir - ustSinir);
        var dikeySolma = Math.min(1, yIlerleme * 3.5) * Math.min(1, (1 - yIlerleme) * 4.0);
        var koniYari = (0.13 + yIlerleme * 0.18) * Math.min(genislik, 920);
        var yatayOran = Math.abs(cizX - merkezX) / Math.max(40, koniYari);
        var yataySolma = Math.max(0, 1 - yatayOran * yatayOran);

        var parilti = 0.72 + 0.28 * Math.sin(z.faz * 1.4);
        var alfa = z.tabanOpaklik * dikeySolma * yataySolma * parilti * gorunurlukCarpani;

        if (alfa > 0.015) {
          ctx.beginPath();
          ctx.arc(cizX, z.y, z.r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(' + aktifRenkRgb + ', ' + alfa.toFixed(3) + ')';
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(kareCiz);
    }

    function durumuGuncelle() {
      if (calismaliMi()) {
        if (!rafId) {
          sonZaman = 0;
          rafId = window.requestAnimationFrame(kareCiz);
        }
      } else if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
        sonZaman = 0;
        ctx.clearRect(0, 0, genislik, yukseklik);
      }
    }

    boyutGuncelle();
    window.addEventListener('resize', boyutGuncelle);
    document.addEventListener('visibilitychange', durumuGuncelle);
    durumuGuncelle();

    return {
      renkGuncelle: function (isikRgb, yanmisMi) {
        pencereYanmis = Boolean(yanmisMi);
        if (yanmisMi && typeof isikRgb === 'string' && isikRgb.trim()) {
          /* Vitray rengini sıcak altın tozuyla harmanla */
          var p = isikRgb.split(',').map(function (v) {
            return Number(v.trim()) || 220;
          });
          if (p.length === 3) {
            var r = Math.round(p[0] * 0.55 + 255 * 0.45);
            var g = Math.round(p[1] * 0.55 + 240 * 0.45);
            var b = Math.round(p[2] * 0.55 + 190 * 0.45);
            aktifRenkRgb = r + ', ' + g + ', ' + b;
            return;
          }
        }
        aktifRenkRgb = '245, 222, 152';
      },
      durumuGuncelle: durumuGuncelle
    };
  }

  window.FX = {
    hareketAzaltildiMi: hareketAzaltildiMi,
    Ilerleme: Ilerleme,
    kubbeMotoruKur: kubbeMotoruKur,
    kemerGecidiAc: kemerGecidiAc,
    kemerGecidiKapat: kemerGecidiKapat,
    acilisAnimasyonunuBaslat: acilisAnimasyonunuBaslat,
    tozZerreleriniKur: tozZerreleriniKur
  };
})();
