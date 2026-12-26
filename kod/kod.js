const sayfa = () => {
  // Bu sayfa kendi kodunu okur.
  // Arkada dönen her harf, şu an okuduğun dosyadan gelir.
  // Kaydırınca harfler yerinden kalkar, başka bir şeye dönüşür.
  // Kütüphane yok: 3B sahne, yazı ve hareket bu satırlarda.
  const kaynak = `const sayfa = ${sayfa.toString()};\nsayfa();`;
  const satirlar = kaynak.split('\n');

  const bul = (s, k = document) => k.querySelector(s);
  const hepsi = (s, k = document) => [...k.querySelectorAll(s)];
  const kok = document.documentElement;
  const tuval = bul('#sahne');
  const { PI, sin, cos, min, max, round, abs, sqrt, hypot } = Math;

  // Koltuğu, koliyi ve kediyi kuran ölçüler burada.
  // Bir yüzey ver: çizici onu kod harfleriyle döşer.
  const sekiller = {
    koltuk: {
      aci: -0.6, egim: 0.2,
      ciz({ yatis, boy }) {
        const direk = 0.24 + boy * 0.036;
        const y = -0.88 + direk;
        silindir(0, -1.12, 0, 0.56, 0.1, 20);
        daire(0, -1.02, 0, 0.56, 10);
        silindir(0, -1.02, 0, 0.1, direk, 13);
        kup(0, y, 0, 1, 0.26, 0.96, 14);
        for (const x of [-0.6, 0.6]) {
          kup(x, y + 0.36, 0, 0.16, 0.1, 0.8, 12);
          kup(x, y + 0.12, 0.18, 0.1, 0.38, 0.1, 20);
        }
        cevir(donX(-yatis * PI / 180), [0, y + 0.1, -0.4], () => {
          kup(0, 0.55, 0, 0.94, 1.06, 0.2, 14);
          kup(0, 1.24, 0.02, 0.5, 0.26, 0.18, 11);
        });
        kup(0, y - 0.3, 0.55, 0.14, 0.4, 0.08, 20);
        kup(0, y - 0.48, 0.72, 0.62, 0.08, 0.34, 12);
      },
    },

    koli: {
      aci: 0.55, egim: 0.42,
      ciz({ kapak, en }) {
        const w = en / 10, h = 1.05, d = 1.25;
        const X = w / 2, Y = 0.25, A = Y - h, Z = d / 2;
        const etiket = (yuz, a, b, i, j) => {
          if (yuz === 'on' && a > 0.07 && a < 0.45 && b > 0.45 && b < 0.9) {
            if (b > 0.72 && b < 0.85 && a > 0.1 && a < 0.42) return j % 3 ? 25 : 20;
            return i % 2 && a > 0.1 && a < 0.36 ? 10 : 20;
          }
          return yuz === 'on' && abs(a - 0.5) < 0.05 && b < 0.34 ? 24 : 11;
        };
        kup(0, Y - h / 2, 0, w, h, d, etiket, false);
        // Kolinin içi
        yuz([X, Y, Z], [-w, 0, 0], [0, -h, 0], 14);
        yuz([-X, Y, -Z], [w, 0, 0], [0, -h, 0], 14);
        yuz([X, Y, -Z], [0, 0, d], [0, -h, 0], 14);
        yuz([-X, Y, Z], [0, 0, -d], [0, -h, 0], 14);
        yuz([-X, A + 0.01, -Z], [w, 0, 0], [0, 0, d], 14);
        // Dört kapak, kendi menteşesinde döner
        const k = kapak * PI / 180, s = sin(k), c = cos(k), L = d / 2, M = min(L, X);
        cift([-X, Y + L * s, Z - L * c], [w, 0, 0], [0, -L * s, L * c]);
        cift([X, Y + L * s, -Z + L * c], [-w, 0, 0], [0, -L * s, -L * c]);
        cift([X - M * c, Y - 0.02 + M * s, Z], [0, 0, -d], [M * c, -M * s, 0]);
        cift([-X + M * c, Y - 0.02 + M * s, -Z], [0, 0, d], [-M * c, -M * s, 0]);
      },
    },

    fotograf: {
      aci: -0.22, egim: 0.06,
      // Kat arttıkça harf küçülür, aynı kediye daha çok harf düşer.
      boyut: ({ kat }) => sqrt((2.36 * 1.77) / (0.6 * 0.93 * N)) * 4 / kat,
      ciz() {
        yuz([-1.18, 0.885, 0], [2.36, 0, 0], [0, -1.77, 0], (a, b) => {
          const x = (a - 0.5) * 2.12, y = (0.5 - b) * 1.6;
          return abs(x) > 1 || abs(y) > 0.74 ? 20 : kedi(x, y);
        });
      },
    },

    kasa: {
      aci: 0.3, egim: 0.42,
      ciz({ gelir, gider }) {
        const lira = maske('lira', 200, 200, (c) => {
          c.font = '700 170px Recursive, sans-serif';
          c.fillText('₺', 100, 110);
        });
        const yigin = (x, adet, renk) => {
          const n = Math.ceil(adet - 0.001);
          for (let i = 0; i < n; i++) {
            const eksik = i === n - 1 ? n - adet : 0; // son para yukarıdan düşer
            const kx = x + sin(i * 7.3) * 0.025, kz = cos(i * 5.1) * 0.025;
            const y = -1.1 + i * 0.084 + eksik * 1.1;
            silindir(kx, y, kz, 0.5, 0.084, (a, b) => (b > 0.72 ? 25 : renk));
            if (i === n - 2) daire(kx, y + 0.084, kz, 0.5, renk);
            if (i === n - 1) ince(0.5, () => daire(kx, y + 0.084, kz, 0.5, (a, b) => (lira(a, b) ? 25 : renk)));
          }
        };
        yigin(-0.62, gelir, 11);
        yigin(0.62, gider, 14);
      },
    },

    takvim: {
      aci: 0.35, egim: 0.1,
      ciz({ gun }) {
        const t = new Date();
        t.setDate(t.getDate() + round(gun));
        const ad = (o) => t.toLocaleDateString('tr-TR', o).toLocaleUpperCase('tr');
        const m = maske(`takvim${t.toDateString()}`, 700, 840, (c) => {
          c.font = '800 150px Recursive, sans-serif';
          c.fillText(ad({ month: 'long' }), 350, 108, 620);
          c.font = '900 470px Recursive, sans-serif';
          c.fillText(t.getDate(), 350, 440);
          c.font = '800 124px Recursive, sans-serif';
          c.fillText(ad({ weekday: 'long' }), 350, 745, 620);
        });
        kup(0, 0, 0, 1.75, 2.1, 0.34, (yan, a, b, i) => {
          if (yan !== 'on') return i % 2 ? 10 : 20;
          if (b < 0.235) return m(a, b) ? 20 : 14;
          return m(a, b) ? 25 : 10;
        });
        for (const x of [-0.5, 0.5]) kup(x, 1.08, 0.1, 0.1, 0.26, 0.24, 11);
      },
    },

    belge: {
      aci: -0.38, egim: 0.08,
      ciz(p) {
        const W = 1.7, H = 2.2;
        const gizli = [['kimlik', 0.25], ['iban', 0.49], ['telefon', 0.73]];
        yuz([-W / 2, H / 2, 0], [W, 0, 0], [0, -H, 0], (a, b, i) => {
          if (a < 0.1 || a > 0.9 || b < 0.07 || b > 0.94) return 20;
          if (b < 0.115) return a < 0.52 ? 25 : 20;
          if (gizli.some(([, y]) => b > y && b < y + 0.055 && a < 0.7)) return 11;
          return i % 2 && a < 0.72 + 0.18 * abs(sin(i * 3.7)) ? 10 : 20;
        });
        for (const [ad, y] of gizli) {
          const w = W * 0.62 * p[ad];
          if (w > 0.03) kup(-W * 0.41 + w / 2, H * (0.5 - y - 0.0275), 0.06, w, H * 0.066, 0.1, 15);
        }
      },
    },

    sunucu: {
      aci: -0.5, egim: 0.16,
      ciz({ raf }) {
        kup(0, 0, 0, 1.5, 2.3, 1.1, (yan) => (yan === 'on' ? 25 : 16));
        const n = Math.ceil(raf - 0.001);
        for (let r = 0; r < n; r++) {
          const disari = r === n - 1 ? (n - raf) * 1.3 : 0; // yeni sunucu önden sürülür
          kup(0, -0.96 + r * 0.24, 0.06 + disari, 1.32, 0.2, 1.1, (yan, a, b, i, j) => {
            if (yan !== 'on') return disari > 0.02 ? 13 : null;
            if (a < 0.17 && a > 0.03 && b > 0.3 && b < 0.75) return j % 3 ? 22 : 20;
            return a > 0.62 && a < 0.96 && b > 0.2 && b < 0.85 && j % 2 ? 25 : 10;
          });
        }
      },
    },

    kelime: {
      aci: 0, egim: 0.08, orta: true,
      ciz() {
        const yazi = (bul('#yazi').value.trim() || '_').toLocaleUpperCase('tr');
        const bol = !genis() && yazi.length > 5 ? hece(yazi) : 99;
        const parca = [yazi.slice(0, bol), yazi.slice(bol)].map((x) => x.trim()).filter(Boolean);
        const kalem = '900 200px Recursive, "Segoe UI", sans-serif';
        const olcu = document.createElement('canvas').getContext('2d');
        olcu.font = kalem;
        const w = max(...parca.map((x) => olcu.measureText(x).width)) + 20, h = parca.length * 200;
        const kat = min((genis() ? 3.9 : 2.5) / w, 1.35 / 200);
        const W = w * kat, H = h * kat;
        const m = maske(`k${yazi}${bol}`, Math.ceil(w), h, (c) => {
          c.font = kalem;
          parca.forEach((x, i) => c.fillText(x, w / 2, 200 * i + 108));
        });
        yuz([-W / 2, H / 2, 0], [W, 0, 0], [0, -H, 0], (a, b) => (m(a, b) ? 11 : null));
        // Harflerin kalınlığı: yalnızca kenardaki kareler arkaya doğru çoğalır
        for (let k = 1; k < 5; k++) {
          yuz([-W / 2, H / 2, -k * boy], [W, 0, 0], [0, -H, 0], (a, b, i, j, sut, sat) => {
            if (!m(a, b)) return null;
            const kenar = !m(a - 1 / sut, b) || !m(a + 1 / sut, b) || !m(a, b - 1 / sat) || !m(a, b + 1 / sat);
            return kenar ? 24 : null;
          });
        }
      },
    },

    tambur: {
      boyut: () => 0.112,
      ciz() {
        for (let i = 0; i < N; i++) {
          const o = harfler[i], a = (o.sira % 84) * (2 * PI / 84);
          const x = -1.25 + (o.sutun + 0.5 + Math.floor(o.sira / 84) * 92) * 0.0672;
          koy(x, -1.7 * sin(a), 1.7 * cos(a), 0, -sin(a), cos(a), 1, 0, 0, 0.0672, o.c === ' ' ? 0 : 0.112, -1, false);
        }
      },
    },
  };

  // Kelimeyi boşluktan, yoksa ortaya en yakın heceden böler: MER-HABA
  const hece = (s) => {
    const sesli = (c) => 'AEIİOÖUÜ'.includes(c ?? '-');
    const yer = [...s].map((c, i) => i).filter((i) => i > 0 && (s.includes(' ') ? s[i] === ' ' : !sesli(s[i]) && sesli(s[i + 1])));
    const orta = s.length / 2;
    return yer.sort((a, b) => abs(a - orta) - abs(b - orta))[0] ?? Math.ceil(orta);
  };

  const kedi = (x, y) => {
    const X = abs(x);
    const elips = (cx, cy, rx, ry, k = X) => ((k - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
    if (X > 0.26 && X < 0.8 && (abs(y + 0.2 - (X - 0.26) * 0.2) < 0.012 || abs(y + 0.3 + (X - 0.26) * 0.1) < 0.012)) return 20;
    if (elips(0.27, 0.09, 0.03, 0.04)) return 20;
    if (elips(0.24, 0.04, 0.09, 0.125)) return 25;
    if (elips(0, -0.15, 0.065, 0.045)) return 24;
    if (X < 0.014 && y < -0.15 && y > -0.25) return 25;
    if (y < -0.24 && abs(hypot(X - 0.075, y + 0.24) - 0.075) < 0.015) return 25;
    if (elips(0.1, -0.24, 0.15, 0.12)) return 10;
    if (y > 0.2 && y < 0.42 && (X < 0.025 || abs(X - 0.12) < 0.022)) return 14;
    if (elips(0, -0.05, 0.62, 0.5)) return X > 0.46 && (abs(y - 0.02) < 0.022 || abs(y + 0.09) < 0.022) ? 14 : 11;
    const kulak = (t) => y > 0.1 + t && y < 0.74 - t * 1.6 && X > 0.16 + t + (y - 0.3) * 0.72 && X < 0.6 - t * 0.7;
    if (kulak(0.09)) return 14;
    if (kulak(0)) return 11;
    if (elips(0, -0.95, 0.3, 0.46)) return 10;
    if (elips(0, -1, 0.78, 0.56)) return 11;
    return y < -0.6 ? 13 : 12;
  };

  // Çizici. Ton: -1 kodun kendi rengi, 10+ boyalı kare, 20+ harfsiz kare.
  let dizi, sayi, olcum, boy, donus;
  const koy = (x, y, z, nx, ny, nz, rx, ry, rz, en, yuk, ton, dolu) => {
    if (!olcum && sayi < N) {
      if (donus) {
        const { m, o } = donus;
        [x, y, z] = carpV(m, x, y, z);
        x += o[0]; y += o[1]; z += o[2];
        [nx, ny, nz] = carpV(m, nx, ny, nz);
        [rx, ry, rz] = carpV(m, rx, ry, rz);
      }
      dizi.set([x, y, z, yuk, nx, ny, nz, ton, rx, ry, rz, dolu ? en : -en], sayi * 12);
    }
    sayi++;
  };
  /** o: sol üst köşe, u: satır yönü, v: aşağı yön. boya sayı ya da (a, b, satır, sütun) işlevi. */
  const yuz = (o, u, v, boya) => {
    const W = hypot(...u), H = hypot(...v);
    const sut = max(1, round(W / (boy * 0.6))), sat = max(1, round(H / boy));
    const r = u.map((k) => k / W), d = v.map((k) => -k / H);
    const n = [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]];
    for (let i = 0; i < sat; i++) {
      for (let j = 0; j < sut; j++) {
        const a = (j + 0.5) / sut, b = (i + 0.5) / sat;
        const ton = typeof boya === 'function' ? boya(a, b, i, j, sut, sat) : boya;
        if (ton === null) continue;
        koy(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b, ...n, ...r, W / sut, H / sat, ton, true);
      }
    }
  };
  const cift = (o, u, v) => {
    yuz(o, u, v, 11);
    yuz(o.map((k, i) => k + u[i]), u.map((k) => -k), v, 14);
  };
  // Arka yüz hiç görünmez, harfler görünen yüzlere kalsın diye döşenmez
  const kup = (x, y, z, w, h, d, boya, ust = true) => {
    const X = w / 2, Y = h / 2, Z = d / 2;
    const b = (yan) => (typeof boya === 'function' ? (...k) => boya(yan, ...k) : boya);
    yuz([x - X, y + Y, z + Z], [w, 0, 0], [0, -h, 0], b('on'));
    yuz([x + X, y + Y, z + Z], [0, 0, -d], [0, -h, 0], b('sag'));
    yuz([x - X, y + Y, z - Z], [0, 0, d], [0, -h, 0], b('sol'));
    if (ust) yuz([x - X, y + Y, z - Z], [w, 0, 0], [0, 0, d], b('ust'));
  };
  const silindir = (x, y, z, R, H, boya) => {
    const sut = max(8, round((2 * PI * R) / (boy * 0.6))), sat = max(1, round(H / boy));
    for (let i = 0; i < sat; i++) {
      for (let j = 0; j < sut; j++) {
        const a = (j / sut) * 2 * PI, b = (i + 0.5) / sat, s = sin(a), c = cos(a);
        koy(x + R * s, y + H * (1 - b), z + R * c, s, 0, c, c, 0, -s, (2 * PI * R) / sut, H / sat, typeof boya === 'function' ? boya(j / sut, b, i, j) : boya, true);
      }
    }
  };
  const daire = (x, y, z, R, boya) => yuz([x - R, y, z - R], [2 * R, 0, 0], [0, 0, 2 * R], (a, b, ...k) => {
    if (hypot(a - 0.5, b - 0.5) > 0.5) return null;
    return typeof boya === 'function' ? boya(a, b, ...k) : boya;
  });
  const ince = (k, is) => { boy *= k; is(); boy /= k; };
  const cevir = (m, o, is) => { donus = { m, o }; is(); donus = null; };

  // Yazıları gizli bir tuvale çizer, hangi karede mürekkep var söyler
  const maskeler = new Map();
  const maske = (ad, w, h, ciz) => {
    if (maskeler.has(ad)) return maskeler.get(ad);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ciz(c);
    const veri = c.getImageData(0, 0, w, h).data;
    const m = (a, b) => a >= 0 && a < 1 && b >= 0 && b < 1 && veri[(Math.floor(b * h) * w + Math.floor(a * w)) * 4 + 3] > 120;
    if (maskeler.size > 40) maskeler.clear();
    maskeler.set(ad, m);
    return m;
  };

  // 3x3 dönüşler, sütun sütun yazılır
  const donX = (a) => [1, 0, 0, 0, cos(a), sin(a), 0, -sin(a), cos(a)];
  const donY = (a) => [cos(a), 0, -sin(a), 0, 1, 0, sin(a), 0, cos(a)];
  const donZ = (a) => [cos(a), sin(a), 0, -sin(a), cos(a), 0, 0, 0, 1];
  const carpV = (m, x, y, z) => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
  const carp = (a, b) => [0, 3, 6].flatMap((k) => carpV(a, b[k], b[k + 1], b[k + 2]));

  // Kaynağı harflere ayır: her harf satırını, sütununu ve rengini bilir
  const genis = () => innerWidth >= 900 && innerWidth / innerHeight > 1.15; // kod.css ile aynı sınır
  const harfler = [];
  const oku = () => {
    const anahtar = 'const let for of if else return new typeof function in out uniform void float vec2 vec3 vec4 mat3 mat4 int flat true false null'.split(' ');
    const parca = new RegExp(['(//[^\\n]*|/\\*[^]*?\\*/)', "(`[^`]*`|'[^'\\n]*'|\"[^\"\\n]*\")", '([A-Za-z_$ğüşıöçĞÜŞİÖÇ][\\wğüşıöçĞÜŞİÖÇ$]*)', '(\\d[\\d.]*)', '[^]'].join('|'), 'g');
    let satir = 0, sutun = 0, sira = 0, bosluk = true;
    for (const [k, aciklama, metin, ad, rakam] of kaynak.matchAll(parca)) {
      const renk = aciklama ? 3 : metin ? 2 : rakam ? 4 : anahtar.includes(ad) ? 1 : 0;
      for (const c of k) {
        if (c === '\n') { satir++; sira++; sutun = 0; bosluk = true; continue; }
        if (sutun === 88) { sutun = 0; sira++; }
        if (c !== ' ' || !bosluk) harfler.push({ c, renk, satir, sutun, sira });
        bosluk = c === ' ';
        sutun++;
      }
    }
  };
  oku();
  const N = min(harfler.length, innerWidth >= 900 ? 7000 : 4600);

  // Hareket tercihi ana siteyle ortak anahtarda durur
  let hareketli = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { hareketli = { acik: true, kapali: false }[localStorage.getItem('hareket')] ?? hareketli; } catch { /* depolama kapalı */ }

  const duraklar = hepsi('.durak').map((el) => ({ el, metin: bul('.metin', el), sekil: sekiller[el.dataset.sekil], p: {}, hedef: {}, kirli: true }));

  for (const s of duraklar) {
    for (const g of hepsi('.pencere input', s.el)) {
      const oku_ = () => {
        s.hedef[g.name] = g.type === 'checkbox' ? Number(g.checked) : Number(g.value);
        bul('output', g.parentElement).textContent = g.type === 'checkbox' ? g.checked : g.value;
        if (g.name in s.p === false) s.p[g.name] = s.hedef[g.name];
        const { gelir, gider } = s.hedef;
        if (gider) bul('#kalan').textContent = gelir < gider ? `// ${gider - gelir} bin TL eksik` : `// ${gelir - gider} bin TL kalıyor`;
        uyandir();
      };
      g.addEventListener('input', oku_);
      s.oku = [...(s.oku ?? []), oku_];
    }
  }

  const gl = tuval.getContext('webgl2', { antialias: true, alpha: false });
  let calisiyor = false, hazir = false, son = 0, zaman = 0, konum = 0, yazildi = 0, seciliSatir = -1, kalite = 1, yavas = 0;
  const el = { x: 0, y: 0, hx: 0, hy: 0, guc: 0, hedef: 0 };
  const dalga = { x: 0, y: 0, yas: 9 };
  const uyandir = () => { if (hazir && !calisiyor && !document.hidden) { calisiyor = true; son = performance.now(); requestAnimationFrame(kare); } };
  for (const s of duraklar) s.oku?.forEach((is) => is());

  const bas = `#version 300 es
  precision highp float;`;
  const kose = `${bas}
  layout(location=0) in vec4 aYer; layout(location=1) in vec4 aNor; layout(location=2) in vec4 aSag;
  layout(location=3) in vec4 bYer; layout(location=4) in vec4 bNor; layout(location=5) in vec4 bSag;
  layout(location=6) in vec4 aHarf; // harf, renk, satır, sıra
  uniform mat4 uBak; uniform mat3 uDonA, uDonB; uniform vec4 uYerA, uYerB; uniform vec3 uRenk[8];
  uniform float uGec, uZaman, uYaz, uSatir, uOran, uSira; uniform vec3 uEl, uDalga;
  out vec2 vUv; flat out vec3 vYazi, vZemin; flat out float vHarf, vKap, vGor;
  void boya(float ton, float renk, out vec3 yazi, out vec3 zemin, out float harf) {
    int i = int(mod(ton, 10.) + .5);
    harf = ton > 19.5 ? 0. : 1.;
    if (ton < 0.) { yazi = uRenk[int(renk)]; zemin = uRenk[7]; }
    else if (ton < 9.5) { yazi = uRenk[i]; zemin = uRenk[7]; }
    else { yazi = i > 4 ? uRenk[3] : uRenk[5]; zemin = uRenk[i]; }
  }
  void main() {
    float s = fract(sin(aHarf.w * 12.9898) * 43758.5453), s2 = fract(s * 91.17), s3 = fract(s * 47.31);
    float e = smoothstep(s * .5, s * .5 + .5, uGec), uc = sin(e * 3.14159);
    vec3 kac = vec3(s, s2, s3) - .5;
    vec3 p = mix(uDonA * aYer.xyz * uYerA.w + vec3(0, 0, uYerA.z), uDonB * bYer.xyz * uYerB.w + vec3(0, 0, uYerB.z), e);
    p += uc * vec3(kac.x * 1.7, kac.y * 1.5 + .15, s3 * 1.7);
    vec3 n = normalize(mix(uDonA * aNor.xyz, uDonB * bNor.xyz, e) + uc * kac * 1.6 + 1e-4);
    vec3 r = mix(uDonA * aSag.xyz, uDonB * bSag.xyz, e) + uc * kac.zxy * 1.6;
    vec2 kay = mix(uYerA.xy, uYerB.xy, e);
    vec4 c = uBak * vec4(p, 1); vec2 ekran = c.xy / c.w + kay;
    vec2 q = (ekran - uEl.xy) * vec2(uOran, 1); float f = exp(-dot(q, q) * 30.) * uEl.z;
    p += vec3(normalize(q + 1e-4) * f * .13, f * .34); n = normalize(n + vec3(q * f * 3., 0));
    float hal = length((ekran - uDalga.xy) * vec2(uOran, 1)) - uDalga.z * 1.5;
    p.z += exp(-hal * hal * 40.) * exp(-uDalga.z * 1.6) * .55;
    r = normalize(r - n * dot(r, n)); vec3 u = cross(n, r);
    float yon = dot(n, normalize(vec3(0, 0, 5) - p));
    float kap = mix(step(0., aSag.w), step(0., bSag.w), step(.5, e));
    bool secili = abs(aHarf.z - uSatir) < .5;
    vec3 y2, z2; float h2;
    boya(aNor.w, aHarf.y, vYazi, vZemin, vHarf); boya(bNor.w, aHarf.y, y2, z2, h2);
    float ton = e < .5 ? aNor.w : bNor.w;
    vYazi = mix(vYazi, y2, e); vZemin = mix(vZemin, z2, e); vHarf = max(mix(vHarf, h2, e), uc);
    if (ton > 21.5 && ton < 22.5) vZemin *= .35 + .65 * step(.35, fract(uZaman * .9 + s));
    vZemin *= min(.56 + .62 * max(dot(n, normalize(vec3(-.35, .62, .7))), 0.), 1.);
    vKap = kap * (1. - smoothstep(.0, .7, uc) * .85);
    vYazi = mix(vYazi, uRenk[int(aHarf.y)], uc * (1. - vKap));
    vGor = kap > .5 ? 1. : max(smoothstep(.05, .6, yon), uc);
    if (secili) { vYazi = uRenk[5]; vZemin = uRenk[1]; vKap = 1.; vHarf = 1.; vGor = 1.; p.z += .05; }
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vec2 olcu = mix(vec2(abs(aSag.w), aYer.w) * uYerA.w, vec2(abs(bSag.w), bYer.w) * uYerB.w, e);
    olcu *= step(aHarf.w, uYaz) * step(.001, yon + uc * 2.) * (1. + .5 * uc + .03);
    p += (r * (k.x - .5) * olcu.x + u * (k.y - .5) * olcu.y) * step(.0001, olcu.y);
    gl_Position = uBak * vec4(p, 1); gl_Position.xy += kay * gl_Position.w;
    vUv = (vec2(mod(aHarf.x, 16.), floor(aHarf.x / 16.)) + vec2(k.x, 1. - k.y)) / vec2(16, uSira);
  }`;
  const boyaci = `${bas}
  in vec2 vUv; flat in vec3 vYazi, vZemin; flat in float vHarf, vKap, vGor;
  uniform sampler2D uAtlas; out vec4 renk;
  void main() {
    float a = min(texture(uAtlas, vUv).r * 1.25, 1.) * vHarf * vGor, z = vKap * (1. - a), t = a + z;
    if (t < .08) discard;
    renk = vec4((vYazi * a + vZemin * z) / t, t);
  }`;

  const kur = () => {
    const prog = gl.createProgram();
    for (const [tur, metin] of [[gl.VERTEX_SHADER, kose], [gl.FRAGMENT_SHADER, boyaci]]) {
      const g = gl.createShader(tur);
      gl.shaderSource(g, metin);
      gl.compileShader(g);
      if (!gl.getShaderParameter(g, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(g));
      gl.attachShader(prog, g);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
      const ad = gl.getActiveUniform(prog, i).name;
      u[ad.replace('[0]', '')] = gl.getUniformLocation(prog, ad);
    }
    const renkler = ['--beyaz', '--sari', '--camgobegi', '--aciklama', '--mercan', '--koyu', '--ara', '--zemin'].map((ad) => {
      const k = parseInt(getComputedStyle(kok).getPropertyValue(ad).trim().slice(1), 16);
      return [(k >> 16) / 255, ((k >> 8) & 255) / 255, (k & 255) / 255];
    });
    gl.uniform3fv(u.uRenk, renkler.flat());
    gl.clearColor(...renkler[7], 1);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const alfabe = [...new Set(harfler.map((h) => h.c))];
    const sira = Math.ceil(alfabe.length / 16);
    gl.uniform1f(u.uSira, sira);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(harfler.slice(0, N).flatMap((h, i) => [alfabe.indexOf(h.c), h.renk, h.satir, i])), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(6, 1);
    for (const s of duraklar) { s.dizi = new Float32Array(N * 12); s.tampon = gl.createBuffer(); }
    return { u, alfabe, sira };
  };

  const atlasCiz = ({ alfabe, sira }) => {
    const c = Object.assign(document.createElement('canvas'), { width: 16 * 72, height: sira * 120 }).getContext('2d');
    c.fillRect(0, 0, 9999, 9999);
    c.fillStyle = '#fff';
    c.font = '700 106px "JetBrains Mono", ui-monospace, "Cascadia Mono", Consolas, monospace';
    c.textAlign = 'center';
    alfabe.forEach((h, i) => c.fillText(h, (i % 16) * 72 + 36, Math.floor(i / 16) * 120 + 94));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 4);
    const keskin = gl.getExtension('EXT_texture_filter_anisotropic');
    if (keskin) gl.texParameteri(gl.TEXTURE_2D, keskin.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };

  /** Bir durağın bütün harflerini yerleştirir. Harf boyu, cismi tam kaplayacak biçimde aranır. */
  const doldur = (s) => {
    dizi = s.dizi;
    boy = s.sekil.boyut?.(s.p) ?? s.boy ?? 0.06;
    if (!s.sekil.boyut) {
      olcum = true;
      for (let i = 0; i < 6; i++) {
        sayi = 0;
        s.sekil.ciz(s.p);
        const oran = sayi / (N * 0.95);
        if (oran <= 1 && oran > 0.93) break;
        boy = min(boy * sqrt(oran) * (oran > 1 ? 1.006 : 1), 0.16);
      }
      s.boy = boy;
    }
    olcum = false;
    sayi = 0;
    s.sekil.ciz(s.p);
    // Artan harfler yere dökülür, sığmayanlar saklanır
    for (let i = sayi, k = 0; i < N; i++, k++) {
      const a = i * 2.39996, R = 0.8 + 0.9 * sqrt((k % 260) / 260);
      koy(R * cos(a), -1.2, R * sin(a), 0, 1, 0, cos(a * 3), 0, sin(a * 3), k < 260 ? 0.045 : 0, k < 260 ? 0.075 : 0, 6, false);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, s.tampon);
    gl.bufferData(gl.ARRAY_BUFFER, dizi, gl.DYNAMIC_DRAW);
    s.kirli = false;
  };

  const liste = bul('.dosyalar');
  let G, W = 1, H = 1, oran = 1, bagli = '';
  const F = 1 / Math.tan((35 * PI) / 360);
  const boyutla = () => {
    W = tuval.clientWidth;
    H = tuval.clientHeight;
    oran = W / H;
    const k = min(devicePixelRatio, 2) * kalite;
    tuval.width = round(W * k);
    tuval.height = round(H * k);
    gl.viewport(0, 0, tuval.width, tuval.height);
    const y = 0.1, z = 30;
    gl.uniformMatrix4fv(G.u.uBak, false, [F / oran, 0, 0, 0, 0, F, 0, 0, 0, 0, (z + y) / (y - z), -1, 0, 0, (-5 * (z + y) + 2 * z * y) / (y - z), 5]);
    gl.uniform1f(G.u.uOran, oran);
    for (const s of duraklar) {
      const kutu = s.metin.getBoundingClientRect();
      const tambur = s.sekil === sekiller.tambur;
      Object.assign(s, { bas: s.el.offsetTop, yuk: s.el.offsetHeight });
      if (genis()) {
        const yan = s.el.classList.contains('sol') ? -1 : 1;
        if (tambur) s.yer = [(2 * (kutu.right + 32)) / W - 1 + 1.69 / (1.671 * oran), 0.02, -1.55, 1];
        else if (s.sekil.orta) s.yer = [0, 0.18, 0, min(1, oran * 0.62)];
        else s.yer = [yan * 0.43, 0.02, 0, min(1.04, oran * 0.58)];
      } else {
        // Yazı altta: cisim, üst çubukla yazının arasında kalan boşluğa oturur
        const ust = 56, bos = H - 64 - kutu.height - ust - 12;
        const y = 1 - (2 * (ust + bos / 2)) / H;
        const k = max(0.2, min(oran * 1.12, 0.95, ((bos / H) * 2 / F * 5) / (s.sekil.orta ? 1.6 : 2.65)));
        s.yer = tambur ? [0.42 / max(0.7, oran * 1.5), y, -0.6, min((bos + 40) / (H * 1.08), max(0.5, oran))] : [0, y, 0, k];
      }
    }
  };

  // Kaydırma yerini durak sayısına çevirir: 2.5, ikinci ile üçüncü arasında yarı yol demek
  const nerede = () => {
    for (let i = 0; i < duraklar.length - 1; i++) {
      const { bas: b, yuk } = duraklar[i];
      if (scrollY < b + yuk) return i + max(0, (scrollY - (b + yuk - H)) / H);
    }
    return duraklar.length - 1;
  };

  const donusu = (s, uzak) => {
    if (s.sekil === sekiller.tambur) return carp(carp(donZ(0.08), donY(-0.3)), donX(-0.55 - zaman * 0.06 - scrollY * 0.0006));
    const { aci, egim } = s.sekil;
    return carp(donX(egim - el.y * 0.14), donY(aci + sin(zaman * 0.45) * 0.2 + uzak * 1.1 + el.x * 0.35));
  };

  const bagla = (s, ilk) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, s.tampon);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(ilk + i);
      gl.vertexAttribPointer(ilk + i, 4, gl.FLOAT, false, 48, i * 16);
      gl.vertexAttribDivisor(ilk + i, 1);
    }
  };

  const kare = (an) => {
    const ham = max(0, (an - son) / 1000), dt = min(0.05, ham);
    son = an;
    const yumusat = (hiz) => (hareketli ? 1 - Math.exp(-dt * hiz) : 1);
    if (hareketli) zaman += dt;
    const hedef = nerede();
    if (abs(hedef - konum) > 1.6) konum = hedef - Math.sign(hedef - konum); // uzağa atlayınca aradaki durakları gezdirme
    konum += ((hareketli ? hedef : round(hedef)) - konum) * yumusat(9);
    if (abs(hedef - konum) < 0.0005) konum = hedef;
    yazildi = hareketli ? min(N, yazildi + dt * N * 0.8) : N;
    if (konum > 0.3) yazildi = N;
    el.x += (el.hx - el.x) * yumusat(8);
    el.y += (el.hy - el.y) * yumusat(8);
    el.guc += ((hareketli ? el.hedef : 0) - el.guc) * yumusat(7);
    dalga.yas = hareketli ? dalga.yas + dt : 9;

    const i = min(duraklar.length - 1, Math.floor(konum)), A = duraklar[i], B = duraklar[min(i + 1, duraklar.length - 1)];
    const gec = konum - i;
    for (const s of new Set([A, B])) {
      for (const ad in s.hedef) {
        const fark = s.hedef[ad] - s.p[ad];
        if (!fark) continue;
        s.p[ad] = abs(fark) < 0.004 ? s.hedef[ad] : s.p[ad] + fark * yumusat(9);
        s.kirli = true;
      }
      if (s.kirli) doldur(s);
    }
    if (bagli !== i) { bagla(A, 0); bagla(B, 3); bagli = i; }
    A.don = donusu(A, gec);
    B.don = donusu(B, gec - 1);
    const { u } = G;
    gl.uniformMatrix3fv(u.uDonA, false, A.don);
    gl.uniformMatrix3fv(u.uDonB, false, B.don);
    gl.uniform4fv(u.uYerA, A.yer);
    gl.uniform4fv(u.uYerB, B.yer);
    gl.uniform1f(u.uGec, gec);
    gl.uniform1f(u.uZaman, zaman);
    gl.uniform1f(u.uYaz, yazildi);
    gl.uniform1f(u.uSatir, seciliSatir);
    gl.uniform3f(u.uEl, el.x, el.y, el.guc);
    gl.uniform3f(u.uDalga, dalga.x, dalga.y, dalga.yas);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const ortulu = liste && scrollY >= liste.offsetTop && scrollY + H <= liste.offsetTop + liste.offsetHeight; // liste sahneyi kapatıyorsa çizme
    if (!ortulu) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);

    duraklar.forEach((s, k) => { // giden yazı cismin önünden geçerken söner
      const sonuk = hareketli ? min(1, max(0, 1 - (hedef - k) * 2.6)) : 1;
      if (s.sonuk !== sonuk) s.metin.style.opacity = s.sonuk = sonuk;
    });
    // Güçsüz ekran kartında çözünürlük düşer. Gizli sekmenin uzun kareleri sayılmaz.
    if (hareketli && ham < 0.2) yavas = ham > 0.028 ? yavas + 1 : max(0, yavas - 1);
    if (yavas > 45 && kalite > 0.55) { kalite *= 0.8; yavas = 0; boyutla(); }
    calisiyor = hareketli && !document.hidden;
    if (calisiyor) requestAnimationFrame(kare);
  };

  /** Ekrandaki bir noktanın altındaki harfi bulur. Harfler uçarken aramaz. */
  const harfBul = (x, y) => {
    const s = duraklar[round(konum)];
    if (!s?.don || abs(konum - round(konum)) > 0.04) return null;
    const [kx, ky, kz, olcek] = s.yer, d = s.dizi;
    let secilen = null, enIyi = -Infinity;
    for (let i = 0; i < N; i++) {
      const k = i * 12, h = d[k + 3] * olcek;
      if (!h) continue;
      const p = carpV(s.don, d[k] * olcek, d[k + 1] * olcek, d[k + 2] * olcek), n = carpV(s.don, d[k + 4], d[k + 5], d[k + 6]);
      const uzak = 5 - p[2] - kz;
      if (n[2] * uzak - n[0] * p[0] - n[1] * p[1] < 0) continue;
      const dx = ((p[0] * F) / oran / uzak + kx - x) * oran, dy = (p[1] * F) / uzak + ky - y, yaricap = (h * F * 0.75) / uzak;
      const fark = hypot(dx, dy);
      if (fark < yaricap && p[2] - fark > enIyi) { enIyi = p[2] - fark; secilen = harfler[i]; }
    }
    return secilen;
  };

  const goster = (harf) => {
    seciliSatir = harf ? harf.satir : -1;
    bul('#yer').textContent = harf ? `kod.js:${harf.satir + 1}` : 'kod.js';
    bul('#satir').textContent = harf ? satirlar[harf.satir].trim() : ipucu;
  };
  const ipucu = matchMedia('(hover: hover)').matches ? 'Bir harfin üstüne gel, satırını gör.' : 'Bir harfe dokun, satırını gör.';
  goster(null);

  const hareketYaz = () => {
    kok.classList.toggle('hareketli', hareketli);
    bul('#hareket').hidden = false;
    bul('#hareket span').textContent = hareketli ? 'Hareketi kapat' : 'Hareketi aç';
    bul('#hareket-ac').hidden = hareketli;
    bul('#basla').hidden = !hareketli;
  };
  const hareketDegis = () => {
    hareketli = !hareketli;
    try { localStorage.setItem('hareket', hareketli ? 'acik' : 'kapali'); } catch { /* depolama kapalı */ }
    if (hareketli && konum < 0.3) yazildi = 0;
    hareketYaz();
    uyandir();
  };

  if (!gl) { tuval.remove(); bul('#durum').remove(); return; } // 3B açılmıyorsa sayfa düz yazı olarak okunur
  G = kur();
  hareketYaz();
  bul('#hareket').addEventListener('click', hareketDegis);
  bul('#hareket-ac').addEventListener('click', hareketDegis);
  bul('#ozet').textContent = `Gördüğün her cisim aynı dosyanın ilk ${N.toLocaleString('tr-TR')} karakterinden kuruldu. Dosya ${satirlar.length} satır, hazır kitaplık yok.`;

  const kelime = duraklar.find((s) => s.sekil === sekiller.kelime);
  bul('#yazi').addEventListener('input', () => { kelime.kirli = true; Object.assign(dalga, { x: 0, y: 0.2, yas: 0 }); uyandir(); });

  let bakilan = 0;
  const yerAl = (e) => { el.hx = (e.clientX / W) * 2 - 1; el.hy = 1 - (e.clientY / H) * 2; };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    yerAl(e);
    el.hedef = 1;
    if (e.timeStamp - bakilan < 60) return;
    bakilan = e.timeStamp;
    goster(e.target.closest?.('.metin, .ust, .durum, .dosyalar') ? null : harfBul(el.hx, el.hy));
    uyandir();
  }, { passive: true });
  kok.addEventListener('pointerleave', () => { el.hedef = 0; el.hx = el.hy = 0; goster(null); uyandir(); });
  addEventListener('click', (e) => {
    if (e.target.closest('.metin, .ust, .durum, .dosyalar')) return;
    const x = (e.clientX / W) * 2 - 1, y = 1 - (e.clientY / H) * 2;
    Object.assign(dalga, { x, y, yas: 0 });
    goster(harfBul(x, y));
    uyandir();
  });
  addEventListener('scroll', uyandir, { passive: true });
  document.addEventListener('visibilitychange', uyandir);
  addEventListener('resize', () => { boyutla(); kelime.kirli = true; uyandir(); });
  tuval.addEventListener('webglcontextlost', () => { hazir = false; tuval.remove(); });

  const basla = () => {
    atlasCiz(G);
    maskeler.clear();
    for (const s of duraklar) s.kirli = true;
    boyutla();
    if (!hazir) konum = nerede();
    hazir = true;
    uyandir();
  };
  const yazilar = Promise.all([document.fonts.load('700 100px "JetBrains Mono"', 'aığş'), document.fonts.load('900 100px Recursive', 'aığş₺')]).catch(() => {});
  Promise.race([yazilar, new Promise((bitti) => setTimeout(bitti, 1200))]).then(basla);
  yazilar.then(() => { if (hazir) basla(); }); // yazı geç geldiyse harfler onunla yenilenir
};
sayfa();
