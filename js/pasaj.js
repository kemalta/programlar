// Ana sayfanın 3B iş hanı. Hazır kitaplık yok: geometri, ışık, yansıma ve kamera bu dosyada.
// Kaydırmak yürümektir. Yazılı levhalar gerçek sayfa öğeleridir; aynı kameranın içinde durur, durakta düz ve nettir.
// WebGL yoksa ya da hareket kapalıysa sayfa düz hâliyle okunur (bak: js/hazir.js).
(() => {
  const root = document.documentElement;
  const hero = document.querySelector('.giris');
  const walk = root.classList.contains('yuru');
  const canvas = document.createElement('canvas');
  const gl = hero && !root.classList.contains('cerceveli') && window.WebGL2RenderingContext ? canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }) : null;
  if (!gl) { root.classList.remove('yuru'); root.classList.add('resim'); document.querySelector('.yuruyus-ac')?.remove(); return; }
  canvas.className = 'sahne';
  canvas.setAttribute('aria-hidden', 'true');

  const $ = (q, from = document) => from.querySelector(q);
  const $$ = (q, from = document) => [...from.querySelectorAll(q)];
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => { const x = clamp(t); return x * x * x * (x * (x * 6 - 15) + 10); };
  const token = (name, el = root) => getComputedStyle(el).getPropertyValue(name).trim();
  const lin = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
  const times = (a, k) => a.map((x) => x * k);
  // Her açılışta aynı görünsün diye tohumlu rastgelelik
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // --- Matrisler (sütun sıralı) --------------------------------------------
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a, b) => {
    const r = new Array(16);
    for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) r[c * 4 + i] = a[i] * b[c * 4] + a[4 + i] * b[c * 4 + 1] + a[8 + i] * b[c * 4 + 2] + a[12 + i] * b[c * 4 + 3];
    return r;
  };
  const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const S = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const RX = (a) => { const c = Math.cos(a); const s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const RY = (a) => { const c = Math.cos(a); const s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const RZ = (a) => { const c = Math.cos(a); const s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const chain = (...m) => m.reduce(mul);
  const point = (m, p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
  const DEG = Math.PI / 180;
  // Han parça parça kurulur; aralarda sayfa dokunuşlara yanıt verir
  const breathe = () => (window.scheduler?.yield ? scheduler.yield() : new Promise((done) => { setTimeout(done); }));

  // --- Malzemeler -----------------------------------------------------------
  const MATTE = 0; const LAMP = 1; const FLOOR = 2; const GLOSS = 3; const INK = 4; const METAL = 5; const STREET = 6; const TILE = 7;
  const SHADOW = 8; const GLASS = 9; const GLOW = 10; const LED = 12; const PULSE = 13;

  const color = {};
  for (const name of ['murekkep', 'petrol', 'petrol-acik', 'karo', 'hardal', 'mercan', 'beyaz', 'isik', 'gece']) color[name] = lin(token(`--${name}`));
  const signs = [0, 1, 2, 3, 4, 5].map((i) => lin(token(`--tabela-${i}`)));
  const C = {
    white: lin('#fbfaf5'), paper: lin('#fffdf4'), dark: lin('#22333b'), steel: lin('#c4d0d4'), gold: lin('#eab53c'), red: lin('#d9482f'),
    kraft: lin('#c98d52'), tape: lin('#ecd2a4'), wood: lin('#a9683a'), leaf: lin('#3f9b62'), leaf2: lin('#2c7a4d'), black: lin('#0d1a1f'), blue: lin('#3b6fd8'),
  };

  // --- Yazı ve resim atlası: tabelalar, takvim, etiketler tek dokuda durur ---
  const [SW, SH] = [4096, 2048];
  const sheet = document.createElement('canvas');
  sheet.width = SW;
  sheet.height = SH;
  const pen = sheet.getContext('2d');
  const shelves = [];
  const art = (w, h, draw) => {
    let shelf = shelves.filter((s) => s.h >= h && s.h < h * 1.7 && s.x + w <= SW).sort((a, b) => a.h - b.h)[0];
    if (!shelf) { const under = shelves.at(-1); shelf = { x: 0, y: under ? under.y + under.h + 4 : 0, h }; shelves.push(shelf); }
    const { x, y } = shelf;
    if (y + h > SH) console.warn('tabela dokusu doldu');
    pen.save();
    pen.beginPath();
    pen.rect(x, y, w, h);
    pen.clip();
    pen.translate(x, y);
    draw(pen, w, h);
    pen.restore();
    shelf.x += w + 4;
    return [(x + 1) / SW, (y + h - 1) / SH, (x + w - 1) / SW, (y + 1) / SH];
  };
  const css = (rgb) => `rgb(${rgb.map((v) => Math.round(clamp(v) ** (1 / 2.2) * 255)).join(' ')})`;
  const fit = (text, w, size, weight = 800) => { do { pen.font = `${weight} ${size}px "Baloo 2", "Trebuchet MS", sans-serif`; size -= 2; } while (pen.measureText(text).width > w && size > 12); return size + 2; };
  const lettering = (text, w, h, back, front, kind = 0) => art(w, h, () => {
    pen.fillStyle = css(back);
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = pen.strokeStyle = css(front);
    pen.textBaseline = 'alphabetic';
    pen.textAlign = 'center';
    if (kind === 1) { pen.lineWidth = h * 0.035; pen.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h - h * 0.18); }
    if (kind === 2) for (const x of [h * 0.34, w - h * 0.34]) { pen.beginPath(); pen.arc(x, h / 2, h * 0.1, 0, 7); pen.fill(); }
    const size = fit(text, w - h * (kind === 2 ? 1.3 : 0.7), h * 0.72);
    pen.fillText(text, w / 2, h / 2 + size * 0.3);
  });
  const twoLines = (text, w, h, back, front) => art(w, h, () => {
    pen.fillStyle = css(back);
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = css(front);
    pen.textAlign = 'center';
    const words = text.split(' ');
    let best = [text];
    for (let i = 1; i < words.length; i++) {
      const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      if (best.length === 1 || Math.max(...pair.map((p) => p.length)) < Math.max(...best.map((p) => p.length))) best = pair;
    }
    const size = Math.min(...best.map((line) => fit(line, w * 0.88, h * (best.length > 1 ? 0.44 : 0.5))));
    pen.font = `800 ${size}px "Baloo 2", "Trebuchet MS", sans-serif`;
    best.forEach((line, i) => pen.fillText(line, w / 2, h / 2 + size * 0.3 + (i - (best.length - 1) / 2) * size * 0.9));
  });

  // --- Geometri -------------------------------------------------------------
  const STRIDE = 15; // yer 3, yön 3, renk 3, ışık 3, doku 2, malzeme 1
  class Mesh {
    constructor() { this.v = []; this.solid = []; this.floor = []; this.soft = []; this.moving = []; this.into = this.solid; this.m = I(); this.base = null; this.zone = null; this.tag = 0; }

    at(m, work) { const keep = this.m; this.m = mul(this.m, m); work(); this.m = keep; }

    /** Hareketli parça: yerel ölçüde kurulur, her karede move(t) matrisiyle çizilir. */
    move(motion, work) {
      const base = this.m;
      const part = { ix: [], base, motion };
      this.base = base; this.m = I(); this.into = part.ix;
      work();
      this.base = null; this.m = base; this.into = this.solid;
      this.moving.push(part);
    }

    vert(p, n, c, mat = 0, u = 0, w = 0, shade = 1) {
      const m = this.m;
      const P = point(m, p);
      let N = [0, 1, 2].map((i) => m[i] * n[0] + m[4 + i] * n[1] + m[8 + i] * n[2]);
      const l = Math.hypot(...N) || 1;
      N = N.map((x) => x / l);
      let WP = P; let WN = N;
      if (this.base) { WP = point(this.base, P); const b = this.base; WN = [0, 1, 2].map((i) => b[i] * N[0] + b[4 + i] * N[1] + b[8 + i] * N[2]); }
      const L = shine(this.zone, WP, WN);
      this.v.push(P[0], P[1], P[2], N[0], N[1], N[2], c[0], c[1], c[2], L[0] * shade, L[1] * shade, L[2] * shade, u, w, mat + 16 * this.tag);
      return this.v.length / STRIDE - 1;
    }

    quad(a, b, c, d) { this.into.push(a, b, c, a, c, d); }

    /** Kenarları kırık kutu; ortasından konur. */
    box(x, y, z, w, h, d, c, { r = Math.min(0.014, w / 4, h / 4, d / 4), mat = MATTE } = {}) {
      const half = [w / 2, h / 2, d / 2];
      const id = [];
      for (let k = 0; k < 8; k++) {
        const s = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1];
        for (let a = 0; a < 3; a++) id.push(this.vert([x, y, z].map((o, i) => o + s[i] * (half[i] - (i === a ? 0 : r))), [0, 1, 2].map((i) => (i === a ? s[i] : 0)), c, mat));
      }
      for (let a = 0; a < 3; a++) {
        const [b, e] = [(a + 1) % 3, (a + 2) % 3].map((i) => 1 << i);
        for (const s of [0, 1 << a]) this.quad(id[s * 3 + a], id[(s | b) * 3 + a], id[(s | b | e) * 3 + a], id[(s | e) * 3 + a]);
        if (r) for (const s of [0, b, e, b | e]) { const [p, q] = [(a + 1) % 3, (a + 2) % 3]; const t = s | (1 << a); this.quad(id[s * 3 + p], id[s * 3 + q], id[t * 3 + q], id[t * 3 + p]); }
      }
      if (r) for (let k = 0; k < 8; k++) this.into.push(id[k * 3], id[k * 3 + 1], id[k * 3 + 2]);
    }

    slab(x0, x1, y0, y1, z0, z1, c, o) { this.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), c, o); }

    /** Yüzey: ışık köşelerde hesaplandığı için büyük yüzeyler karelere bölünür. ao: kenarlara doğru koyulaşma. */
    grid(o, u, v, n, c, { nu = 1, nv = 1, mat = MATTE, ao = 0, uv = null } = {}) {
      const lu = Math.hypot(...u); const lv = Math.hypot(...v);
      const ids = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const s = i / nu; const t = j / nv;
        const shade = ao ? [s * lu, (1 - s) * lu, t * lv, (1 - t) * lv].reduce((k, d) => k * (1 - ao * Math.exp(-d * 4)), 1) : 1;
        const [a, b] = uv ? [mix(uv[0], uv[2], s), mix(uv[1], uv[3], t)] : [s * lu, t * lv];
        ids.push(this.vert(o.map((x, k) => x + u[k] * s + v[k] * t), n, c, mat, a, b, shade));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; this.quad(ids[k], ids[k + 1], ids[k + nu + 2], ids[k + nu + 1]); }
    }

    /** Ön yüzü resimli levha: ortası (x, y, z), +z yönüne bakar. */
    face(x, y, z, w, h, uv, { mat = INK, c = C.white, n = [0, 0, 1] } = {}) { this.grid([x - w / 2, y - h / 2, z], [w, 0, 0], [0, h, 0], n, c, { mat, uv, nu: 4 }); }

    /** Çevrilmiş biçim: [yarıçap, yükseklik] noktaları y ekseninde döner. */
    lathe(shape, c, { seg = 20, mat = MATTE, uv = null } = {}) {
      const slope = shape.slice(1).map((p, i) => { const dr = p[0] - shape[i][0]; const dy = p[1] - shape[i][1]; const l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
      slope.forEach((n, i) => {
        const soft = (o) => (o && o[0] * n[0] + o[1] * n[1] > 0.55 ? [(o[0] + n[0]) / 2, (o[1] + n[1]) / 2] : n);
        const ends = [[shape[i], soft(slope[i - 1]), i / slope.length], [shape[i + 1], soft(slope[i + 1]), (i + 1) / slope.length]];
        const ids = ends.map(([p, m, v]) => Array.from({ length: seg + 1 }, (_, k) => {
          const a = (k / seg) * Math.PI * 2; const s = Math.sin(a); const q = Math.cos(a);
          return this.vert([p[0] * s, p[1], p[0] * q], [m[0] * s, m[1], m[0] * q], c, mat, uv ? mix(uv[0], uv[2], k / seg) : 0, uv ? mix(uv[1], uv[3], v) : 0);
        }));
        for (let k = 0; k < seg; k++) this.quad(ids[0][k], ids[0][k + 1], ids[1][k + 1], ids[1][k]);
      });
    }

    cyl(x, y, z, r, h, c, o = {}) { this.at(T(x, y, z), () => this.lathe([[0, 0], [r, 0], [o.top ?? r, h], [0, h]], c, o)); }

    ball(x, y, z, r, c, { seg = 14, sy = 1, sz = 1, mat } = {}) {
      this.at(chain(T(x, y, z), S(1, sy, sz)), () => this.lathe(Array.from({ length: seg > 16 ? 15 : 9 }, (_, i, all = seg > 16 ? 14 : 8) => { const a = -Math.PI / 2 + (i / all) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r]; }), c, { seg, mat }));
    }

    tube(points, r, c, { seg = 7, mat = MATTE, loop = false } = {}) {
      const n = points.length;
      const rings = points.map((p, i) => {
        const a = points[loop ? (i + n - 1) % n : Math.max(0, i - 1)]; const b = points[loop ? (i + 1) % n : Math.min(n - 1, i + 1)];
        let d = b.map((x, k) => x - a[k]); const l = Math.hypot(...d) || 1; d = d.map((x) => x / l);
        const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        let s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const sl = Math.hypot(...s); s = s.map((x) => x / sl);
        const w = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
        return Array.from({ length: seg + 1 }, (_, k) => { const g = (k / seg) * Math.PI * 2; const m = s.map((x, j) => x * Math.cos(g) + w[j] * Math.sin(g)); return this.vert(p.map((x, j) => x + m[j] * r), m, c, mat); });
      });
      for (let i = 0; i < (loop ? n : n - 1); i++) for (let k = 0; k < seg; k++) this.quad(rings[i][k], rings[i][k + 1], rings[(i + 1) % n][k + 1], rings[(i + 1) % n][k]);
    }

    veil(work) { const keep = this.into; this.into = this.soft; work(); this.into = keep; }

    shadow(x, y, z, rx, rz, a = 0.5) { this.veil(() => this.grid([x - rx, y + 0.006, z - rz], [rx * 2, 0, 0], [0, 0, rz * 2], [0, 1, 0], [a, 0, 0], { mat: SHADOW, uv: [-1, -1, 1, 1] })); }
  }
  const circle = (r, n, f = (a) => [Math.cos(a) * r, Math.sin(a) * r, 0]) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));

  // --- Işık: köşelere bir kez işlenir, her karede yeniden hesaplanmaz --------
  function shine(zone, p, n) {
    const up = n[1] * 0.5 + 0.5;
    const out = [0, 1, 2].map((i) => mix(zone.low[i], zone.high[i], up));
    for (const l of zone.lights) {
      const d = [l.p[0] - p[0], l.p[1] - p[1], l.p[2] - p[2]];
      const d2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      if (d2 > l.far * l.far) continue;
      const len = Math.sqrt(d2) || 0.001;
      let k = ((d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / len + 0.25) / 1.25;
      if (k <= 0) continue;
      if (l.n) { const q = -(d[0] * l.n[0] + d[1] * l.n[1] + d[2] * l.n[2]) / len; if (q <= 0) continue; k *= q; }
      k *= (1 - (len / l.far) ** 2) / (1 + d2 * l.q);
      out[0] += l.c[0] * k; out[1] += l.c[1] * k; out[2] += l.c[2] * k;
    }
    return out;
  }

  // --- Ölçüler (metre) ------------------------------------------------------
  const HALF = 2.9; // koridorun yarı genişliği
  const PITCH = 2.3; // bir dükkândan karşısındaki sonrakine
  const SHOP = 2.05; // dükkân cephesinin yarısı
  const SPRING = 3.9; // tonozun başladığı yükseklik
  const RISE = 0.95;
  const FLOOR_H = 3.8; // avluda kat yüksekliği
  const shops = $$('.dukkan').map((el, i) => ({
    el, i, side: i % 2 ? 1 : -1, z: -0.6 - i * PITCH, name: $('h3', el).textContent, job: el.dataset.is, kind: el.dataset.vitrin,
    tint: lin(token('--renk', el)), images: $$('img', el).map((x) => x.src),
  }));
  const service = { i: shops.length, side: shops.length % 2 ? 1 : -1, z: -0.6 - shops.length * PITCH, name: $('.kapi-kurdur b').textContent, job: '', kind: 'ag', tint: color.beyaz, images: [] };
  const END = service.z - PITCH - 0.35; // koridorun avluya açıldığı yer
  const FRONT = 6.6; // hanın sokağa bakan cephesi
  const floors = $$('.kat').map((el, i) => ({ el, i, y: i * FLOOR_H, name: $('h3', el).textContent, kind: el.dataset.cizim, tint: lin(token('--renk', el)) }));

  const screens = []; // vitrinlerdeki ekran görüntüleri

  // ==========================================================================
  // Vitrindeki eşyalar. Yer: platformun üstü, +z bakana doğru, en çok ~0.8 m geniş.
  // ==========================================================================
  const things = {
    belge(b) {
      b.shadow(0, 0, 0, 0.42, 0.34);
      b.box(0, 0.09, 0, 0.66, 0.18, 0.44, C.white);
      b.at(T(0, 0.18, 0), () => {
        b.box(0, 0.2, 0, 0.56, 0.36, 0.2, C.dark, { r: 0.04, mat: GLOSS });
        b.box(0, 0.42, 0, 0.22, 0.1, 0.16, C.dark, { r: 0.03, mat: GLOSS });
        b.box(0, 0.33, 0.101, 0.56, 0.05, 0.01, C.red);
        b.cyl(0.19, 0.37, 0, 0.035, 0.05, C.red, { mat: GLOSS });
        b.at(chain(T(0, 0.19, 0.09), RX(90 * DEG)), () => {
          b.lathe([[0.15, 0], [0.15, 0.1], [0.135, 0.12], [0.135, 0.19], [0.11, 0.19], [0.1, 0.12], [0, 0.12]], C.steel, { seg: 28, mat: METAL });
          b.lathe([[0.1, 0.125], [0.07, 0.15], [0, 0.16]], C.blue, { seg: 24, mat: GLOSS });
        });
        b.box(-0.2, 0.31, 0.102, 0.08, 0.05, 0.02, color.isik, { mat: LAMP });
      });
    },
    takvim(b) {
      b.shadow(0, 0, 0, 0.4, 0.3);
      const page = art(300, 320, (g, w, h) => {
        g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#d9482f'; g.fillRect(0, 0, w, 76);
        g.fillStyle = '#0b2a33';
        for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) { if (y * 7 + x > 31) continue; const hot = y === 2 && x === 4; g.fillStyle = hot ? '#d9482f' : x > 4 ? '#c9b9a0' : '#5d7a80'; g.fillRect(18 + x * 39, 98 + y * 42, 28, 28); }
      });
      b.at(chain(T(0, 0.02, 0.1), RX(-14 * DEG)), () => { b.box(0, 0.35, -0.012, 0.66, 0.7, 0.02, C.wood); b.face(0, 0.35, 0.002, 0.62, 0.66, page); });
      b.at(chain(T(0, 0.02, -0.24), RX(16 * DEG)), () => b.box(0, 0.35, 0, 0.66, 0.7, 0.02, C.wood));
      for (let i = 0; i < 7; i++) b.at(T(-0.27 + i * 0.09, 0.7, -0.07), () => b.tube(circle(0.045, 10, (a) => [0, Math.cos(a) * 0.045, Math.sin(a) * 0.045]), 0.008, C.steel, { seg: 5, mat: METAL, loop: true }));
    },
    zimmet(b) {
      b.shadow(0, 0, 0, 0.46, 0.36);
      b.box(0, 0.02, 0, 0.7, 0.03, 0.46, C.steel, { mat: METAL });
      b.grid([-0.29, 0.037, -0.14], [0.58, 0, 0], [0, 0, 0.2], [0, 1, 0], C.dark);
      b.at(chain(T(0, 0.035, -0.23), RX(-16 * DEG)), () => {
        b.box(0, 0.235, 0, 0.7, 0.46, 0.02, C.steel, { mat: METAL });
        b.grid([-0.32, 0.03, 0.012], [0.64, 0, 0], [0, 0.4, 0], [0, 0, 1], lin('#8fe0e6'), { mat: LAMP });
        b.box(0, 0.25, 0.014, 0.4, 0.05, 0.004, C.white, { mat: LAMP }); b.box(-0.08, 0.17, 0.014, 0.24, 0.05, 0.004, color.petrol, { mat: LAMP });
      });
      // Anahtar ve etiketi
      b.at(chain(T(0.12, 0.05, 0.36), RY(0.5), RX(-90 * DEG)), () => {
        b.at(T(0, 0.12, 0), () => b.tube(circle(0.075, 16), 0.022, C.gold, { mat: METAL, loop: true }));
        b.box(0, -0.06, 0, 0.035, 0.26, 0.03, C.gold, { mat: METAL }); b.box(0.04, -0.15, 0, 0.06, 0.03, 0.03, C.gold, { mat: METAL }); b.box(0.035, -0.09, 0, 0.05, 0.03, 0.03, C.gold, { mat: METAL });
        b.box(-0.17, 0.2, 0, 0.16, 0.2, 0.02, color.mercan);
      });
    },
    kumas(b) {
      b.shadow(0, 0, -0.05, 0.46, 0.4);
      const rolls = [signs[0], signs[2], signs[1], C.white, color.mercan, signs[3]];
      rolls.forEach((c, i) => b.at(chain(T(-0.28 + (i % 3) * 0.28 + (i > 2 ? 0.14 : 0), 0.13 + (i > 2 ? 0.235 : 0), -0.45), RX(90 * DEG)), () => {
        b.lathe([[0.03, 0.02], [0.13, 0.02], [0.13, 0.86], [0.03, 0.86]], c, { seg: 22 });
        b.lathe([[0, 0.87], [0.035, 0.87], [0.035, 0.8]], C.wood, { seg: 12 });
      }));
      b.at(T(0.02, 0.5, -0.02), () => { b.lathe([[0, 0], [0.11, 0], [0.11, 0.03], [0.05, 0.05], [0.05, 0.23], [0.11, 0.25], [0.11, 0.28], [0, 0.28]], C.wood, { seg: 20 }); b.cyl(0, 0.045, 0, 0.085, 0.19, C.red, { seg: 20 }); });
    },
    karartma(b) {
      b.shadow(0, 0, 0, 0.42, 0.3);
      const page = art(300, 400, (g, w, h) => {
        g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 9; i++) { const y = 46 + i * 36; const black = [1, 3, 4, 7].includes(i); g.fillStyle = black ? '#0d1a1f' : '#b9c4c4'; g.fillRect(30, y, black ? 170 + ((i * 37) % 70) : 150 + ((i * 53) % 90), black ? 24 : 12); }
      });
      b.box(0, 0.03, 0, 0.62, 0.06, 0.34, C.dark, { mat: GLOSS });
      b.at(chain(T(0, 0.05, 0.02), RX(-12 * DEG)), () => { b.box(0, 0.42, -0.014, 0.62, 0.82, 0.02, C.dark); b.face(0, 0.42, 0.001, 0.58, 0.78, page); });
      b.at(T(0.24, 0.0, 0.32), () => { b.box(0, 0.05, 0, 0.2, 0.1, 0.13, C.black, { mat: GLOSS }); b.at(T(0, 0.1, 0), () => b.lathe([[0.03, 0], [0.025, 0.06], [0.055, 0.12], [0.045, 0.18], [0, 0.2]], C.wood, { seg: 16, mat: GLOSS })); });
    },
    kahve(b) {
      b.shadow(-0.2, 0, 0.1, 0.2, 0.2); b.shadow(0.12, 0, -0.1, 0.3, 0.22);
      const cup = (x, y, z, c) => b.at(T(x, y, z), () => { b.lathe([[0, 0], [0.075, 0], [0.1, 0.22], [0.104, 0.225]], C.white, { seg: 22 }); b.lathe([[0.084, 0.06], [0.0965, 0.17]], c, { seg: 22 }); b.lathe([[0.108, 0.22], [0.108, 0.245], [0.09, 0.262], [0, 0.262]], C.dark, { seg: 22, mat: GLOSS }); });
      cup(-0.26, 0, 0.14, color.mercan); cup(-0.05, 0, 0.26, signs[1]);
      // Terazi: kolu sakince iner kalkar
      b.at(T(0.12, 0, -0.14), () => {
        b.lathe([[0, 0], [0.19, 0], [0.19, 0.03], [0.04, 0.07], [0.022, 0.12], [0.022, 0.72], [0.04, 0.75], [0, 0.78]], C.gold, { seg: 22, mat: METAL });
        const swing = (t) => 0.13 * Math.sin(t * 0.9);
        b.at(T(0, 0.7, 0), () => {
          b.move((t) => RZ(swing(t)), () => b.box(0, 0, 0, 0.74, 0.03, 0.03, C.gold, { mat: METAL }));
          for (const s of [-1, 1]) b.move((t) => T(s * 0.36 * Math.cos(swing(t)), s * 0.36 * Math.sin(swing(t)), 0), () => {
            for (const x of [-0.11, 0.11]) b.tube([[0, 0, 0], [x, -0.32, 0]], 0.005, C.steel, { seg: 4 });
            b.lathe([[0, -0.36], [0.1, -0.35], [0.14, -0.31]], C.gold, { seg: 20, mat: METAL });
            if (s > 0) b.ball(0, -0.3, 0, 0.055, C.wood); else b.box(0, -0.3, 0, 0.09, 0.09, 0.09, C.steel, { mat: METAL });
          });
        });
      });
    },
    zarf(b) {
      b.shadow(0, 0, 0, 0.42, 0.3);
      const face = (stamp) => art(320, 210, (g, w, h) => {
        g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#cdbf9f'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(w / 2, h * 0.58); g.lineTo(w, 0); g.stroke();
        g.fillStyle = stamp; g.beginPath(); g.arc(w / 2, h * 0.58, 24, 0, 7); g.fill();
      });
      b.box(0, 0.05, -0.08, 0.7, 0.1, 0.4, C.wood);
      [['#f0714c', -0.1, -0.2, 0.1], ['#2cc0cc', 0.05, -0.09, -0.06], ['#f2b01e', -0.02, 0.02, 0.03]].forEach(([s, x, z, a], i) => b.at(chain(T(x, 0.3 - i * 0.035, z), RX(-10 * DEG), RZ(a)), () => { b.box(0, 0.08, -0.008, 0.6, 0.4, 0.012, C.paper); b.face(0, 0.08, 0, 0.59, 0.39, face(s)); }));
      b.at(T(0.22, 0, 0.32), () => { b.lathe([[0, 0], [0.13, 0], [0.13, 0.025], [0.11, 0.035]], C.dark, { seg: 24 }); b.lathe([[0.115, 0.035], [0.1, 0.1], [0.05, 0.145], [0, 0.152]], C.gold, { seg: 26, mat: METAL }); b.cyl(0, 0.15, 0, 0.016, 0.03, C.gold, { mat: METAL }); });
    },
    kasa(b) {
      b.shadow(0, 0, -0.1, 0.48, 0.4);
      const body = lin('#2f7f6a');
      b.box(0, 0.39, -0.16, 0.74, 0.7, 0.54, body, { r: 0.03, mat: GLOSS });
      for (const x of [-0.28, 0.28]) b.box(x, 0.02, -0.16, 0.1, 0.05, 0.4, C.dark);
      b.box(0, 0.39, 0.115, 0.6, 0.56, 0.03, times(body, 1.35), { r: 0.012, mat: GLOSS });
      for (const y of [0.22, 0.56]) b.cyl(-0.33, y - 0.05, 0.12, 0.022, 0.1, C.steel, { mat: METAL, seg: 12 });
      b.at(chain(T(-0.1, 0.42, 0.13), RX(90 * DEG)), () => b.move((t) => RY(Math.sin(t * 0.7) * 2.4), () => { b.lathe([[0, 0.05], [0.075, 0.05], [0.09, 0.03], [0.1, 0]], C.steel, { seg: 24, mat: METAL }); b.box(0, 0.055, -0.05, 0.014, 0.012, 0.05, C.red); }));
      b.at(T(0.15, 0.42, 0.16), () => { b.move((t) => RZ(Math.max(0, Math.sin(t * 0.35)) * 1.2), () => { for (let i = 0; i < 3; i++) b.at(RZ(i * 60 * DEG), () => b.box(0, 0, 0, 0.24, 0.026, 0.026, C.gold, { mat: METAL })); b.ball(0, 0, 0.005, 0.035, C.gold, { mat: METAL }); }); });
      [[-0.3, 0.3, 6], [-0.12, 0.34, 3], [0.06, 0.28, 8], [0.24, 0.35, 4]].forEach(([x, z, n]) => { for (let i = 0; i < n; i++) b.cyl(x + rnd() * 0.012, i * 0.027, z, 0.068, 0.024, C.gold, { seg: 18, mat: METAL }); });
    },
    koli(b) {
      b.shadow(0, 0, -0.05, 0.5, 0.42);
      const label = art(200, 140, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0d1a1f'; for (let x = 14; x < w - 14; x += 9) g.fillRect(x, 14, 2 + ((x * 7) % 5), 60); g.fillRect(14, 88, 110, 10); g.fillRect(14, 108, 74, 10); });
      const parcel = (x, y, z, w, h, d, a) => b.at(chain(T(x, y, z), RY(a)), () => { b.box(0, h / 2, 0, w, h, d, C.kraft); b.box(0, h / 2, 0, w * 0.16, h + 0.006, d + 0.006, C.tape, { r: 0 }); b.face(w * 0.28, h * 0.55, d / 2 + 0.005, w * 0.34, w * 0.24, label); });
      parcel(-0.12, 0, -0.18, 0.5, 0.34, 0.4, 0.1); parcel(0.26, 0, -0.1, 0.26, 0.24, 0.3, -0.2); parcel(-0.05, 0.34, -0.18, 0.38, 0.27, 0.32, -0.15); parcel(-0.06, 0.61, -0.18, 0.24, 0.18, 0.22, 0.3); parcel(-0.2, 0, 0.22, 0.28, 0.17, 0.2, 0.35);
    },
    koltuk(b) {
      b.shadow(0, 0, 0, 0.42, 0.38);
      const skin = lin('#b8392b');
      b.at(chain(RY(-0.35)), () => {
        b.lathe([[0, 0], [0.24, 0], [0.24, 0.03], [0.07, 0.07], [0.05, 0.1], [0.05, 0.27], [0.12, 0.3], [0, 0.3]], C.steel, { seg: 28, mat: METAL });
        b.box(0, 0.37, 0.02, 0.48, 0.13, 0.46, skin, { r: 0.045, mat: GLOSS });
        b.at(chain(T(0, 0.42, -0.2), RX(-13 * DEG)), () => { b.box(0, 0.27, 0, 0.46, 0.5, 0.11, skin, { r: 0.045, mat: GLOSS }); b.box(0, 0.61, 0.01, 0.24, 0.14, 0.09, skin, { r: 0.035, mat: GLOSS }); b.box(0, 0.27, -0.062, 0.4, 0.44, 0.02, C.steel, { mat: METAL }); });
        for (const s of [-1, 1]) { b.tube([[s * 0.28, 0.36, -0.16], [s * 0.28, 0.56, -0.12], [s * 0.28, 0.57, 0.12], [s * 0.28, 0.4, 0.2]], 0.017, C.steel, { mat: METAL }); b.box(s * 0.28, 0.59, 0, 0.075, 0.035, 0.27, skin, { mat: GLOSS }); }
        b.tube([[-0.15, 0.33, 0.24], [-0.15, 0.12, 0.38], [0.15, 0.12, 0.38], [0.15, 0.33, 0.24]], 0.015, C.steel, { mat: METAL });
        b.box(0, 0.12, 0.4, 0.34, 0.03, 0.13, C.steel, { mat: METAL });
      });
    },
    disk(b) {
      b.shadow(0, 0, 0, 0.42, 0.34);
      [[C.dark, 0], [signs[5], 0.12], [C.dark, 0.24]].forEach(([c, y], i) => b.at(chain(T(0, y, -0.08), RY((i - 1) * 0.12)), () => { b.box(0, 0.055, 0, 0.56, 0.1, 0.42, c, { r: 0.02, mat: GLOSS }); b.box(0.2, 0.055, 0.212, 0.05, 0.02, 0.01, lin('#6bffb0'), { mat: LED }); }));
      b.at(chain(T(0, 0.38, -0.06), RX(-0.25)), () => {
        b.box(0, 0, 0, 0.52, 0.03, 0.38, C.steel, { mat: METAL });
        b.at(T(-0.07, 0.02, 0), () => b.move((t) => RY(t * 1.5), () => { b.lathe([[0.04, 0.012], [0.165, 0.012], [0.165, 0]], lin('#e8f1f3'), { seg: 30, mat: METAL }); b.cyl(0, 0, 0, 0.04, 0.03, C.dark, { seg: 16 }); b.box(0.1, 0.014, 0, 0.05, 0.004, 0.02, C.steel); }));
        b.at(chain(T(0.2, 0.05, 0.13)), () => b.move((t) => RY(0.35 + 0.16 * Math.sin(t * 5) * Math.sin(t * 0.8)), () => b.box(-0.11, 0, -0.02, 0.24, 0.012, 0.03, C.gold, { mat: METAL })));
      });
    },
    ag(b) {
      b.shadow(0, 0, 0, 0.44, 0.3);
      b.box(0, 0.09, 0, 0.72, 0.14, 0.4, C.dark, { r: 0.02, mat: GLOSS });
      for (let i = 0; i < 6; i++) b.box(-0.26 + i * 0.1, 0.09, 0.205, 0.045, 0.025, 0.01, lin(i % 3 ? '#6bffb0' : '#ffc84a'), { mat: LED });
      for (const x of [-0.28, 0, 0.28]) b.at(chain(T(x, 0.15, -0.15), RZ(-x * 0.6)), () => b.cyl(0, 0, 0, 0.02, 0.5, C.dark, { seg: 10 }));
      b.box(0, 0.26, 0.02, 0.5, 0.12, 0.3, color.hardal, { r: 0.02, mat: GLOSS });
    },
    // Alet çantası, içinden çıkan anahtar ve tornavida, önünde kapağı açılmış telefon
    servis(b) {
      b.shadow(0, 0, -0.08, 0.44, 0.34);
      b.box(0, 0.15, -0.1, 0.68, 0.28, 0.34, color.mercan, { r: 0.03, mat: GLOSS });
      b.box(0, 0.3, -0.1, 0.7, 0.04, 0.36, C.dark, { r: 0.01 });
      for (const x of [-0.2, 0.2]) b.box(x, 0.24, 0.075, 0.08, 0.09, 0.02, C.steel, { mat: METAL });
      b.tube([[-0.2, 0.3, -0.1], [-0.19, 0.46, -0.1], [0.19, 0.46, -0.1], [0.2, 0.3, -0.1]], 0.022, C.dark, { seg: 8 });
      b.at(chain(T(0.12, 0.3, -0.18), RZ(-0.3)), () => {
        b.box(0, 0.22, 0, 0.055, 0.44, 0.025, C.steel, { mat: METAL });
        b.at(T(0, 0.5, 0), () => b.tube(Array.from({ length: 13 }, (_, i) => { const a = (125 + i * 24.2) * DEG; return [Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0]; }), 0.026, C.steel, { seg: 8, mat: METAL }));
      });
      b.at(chain(T(-0.14, 0.3, -0.18), RZ(0.22)), () => { b.cyl(0, 0, 0, 0.012, 0.24, C.steel, { seg: 8, mat: METAL }); b.cyl(0, 0.22, 0, 0.038, 0.2, color.hardal, { seg: 10, mat: GLOSS }); });
      b.at(chain(T(0.16, 0.012, 0.26), RY(-0.35)), () => {
        b.box(0, 0.015, 0, 0.17, 0.025, 0.32, C.dark, { r: 0.02, mat: GLOSS });
        b.box(0, 0.032, 0.04, 0.12, 0.012, 0.16, lin('#2d7a5c'));
        b.box(0.03, 0.036, -0.1, 0.06, 0.014, 0.06, C.gold, { mat: METAL });
        b.box(-0.03, 0.04, 0.05, 0.03, 0.01, 0.03, lin('#6bffb0'), { mat: LED });
      });
      b.at(chain(T(-0.12, 0.012, 0.28), RY(0.4)), () => { b.box(0, 0.012, 0, 0.17, 0.02, 0.32, C.steel, { r: 0.02, mat: GLOSS }); b.grid([-0.07, 0.024, 0.14], [0.14, 0, 0], [0, 0, -0.28], [0, 1, 0], lin('#8fe0e6'), { mat: LAMP }); });
    },
    paket(b) {
      b.shadow(0, 0, 0, 0.46, 0.38);
      [[signs[1], -0.14, 0, 0.42], [color.hardal, 0.2, 0, 0.3], [color.mercan, -0.1, 0.42, 0.28]].forEach(([c, x, y, s], i) => b.at(chain(T(x, y, i === 1 ? 0.12 : -0.08), RY(0.2 * (i - 1))), () => { b.box(0, s / 2, 0, s, s, s, c, { r: 0.02 }); b.box(0, s / 2, 0, s * 0.16, s + 0.01, s + 0.01, C.white, { r: 0 }); b.box(0, s / 2, 0, s + 0.01, s + 0.01, s * 0.16, C.white, { r: 0 }); }));
    },
  };

  // Kapı önündeki eşyalar: zeminde durur
  const plant = (b, x, z, k = 1) => b.at(chain(T(x, 0, z), S(k)), () => {
    b.shadow(0, 0, 0, 0.34, 0.34);
    b.lathe([[0, 0], [0.17, 0], [0.23, 0.4], [0.25, 0.4], [0.25, 0.46], [0.2, 0.46], [0.2, 0.4], [0, 0.4]], color.mercan, { seg: 22 });
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4; const out = 0.18 + rnd() * 0.22; const h = 0.75 + rnd() * 0.55;
      b.tube([[0, 0.4, 0], [Math.cos(a) * out * 0.45, h * 0.75, Math.sin(a) * out * 0.45], [Math.cos(a) * out, h, Math.sin(a) * out]], 0.012, C.leaf2, { seg: 5 });
      b.at(chain(T(Math.cos(a) * out, h, Math.sin(a) * out), RY(-a), RZ(-0.7)), () => b.ball(0.08, 0, 0, 0.15, i % 3 ? C.leaf : C.leaf2, { seg: 8, sy: 0.18, sz: 0.55 }));
    }
  });
  const outside = {
    kumas(b, m) {
      b.at(T(m * -2.25, 0, 0.44), () => {
        b.shadow(0, 0, 0, 0.36, 0.3, 0.6);
        b.box(0, 0.2, 0, 0.56, 0.36, 0.4, C.wood);
        [signs[3], color.hardal, signs[2], signs[5], C.white].forEach((c, i) => b.at(chain(T(-0.17 + i * 0.085, 0.12, (i % 2) * 0.12 - 0.06), RZ((2 - i) * 0.03), RX(0.04)), () => b.cyl(0, 0, 0, 0.055, 0.95 + (i % 3) * 0.14, c, { seg: 16 })));
      });
    },
    koli(b, m) { b.at(chain(T(m * 1.4, 0, 0.45), RY(0.2)), () => { b.shadow(0, 0, 0, 0.5, 0.42, 0.6); for (const [x, y, z, w, h, d] of [[0, 0, 0, 0.62, 0.44, 0.5], [-0.05, 0.44, 0, 0.5, 0.34, 0.42]]) { b.box(x, y + h / 2, z, w, h, d, C.kraft); b.box(x, y + h / 2, z, w * 0.15, h + 0.006, d + 0.006, C.tape, { r: 0 }); } }); },
    koltuk(b, m) {
      const stripes = art(256, 256, (g, w, h) => { g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); ['#d9482f', '#3b6fd8'].forEach((c, k) => { g.fillStyle = c; for (let i = -1; i < 2; i++) { const x = i * 256 + k * 128; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 62, h); g.lineTo(x + 318, 0); g.lineTo(x + 256, 0); g.fill(); } }); });
      b.at(T(m * 2.3, 1.55, 0.34), () => {
        b.lathe([[0, -0.1], [0.09, -0.08], [0.11, 0]], C.steel, { mat: METAL }); b.lathe([[0.11, 0.8], [0.09, 0.88], [0, 0.93]], C.steel, { mat: METAL });
        b.box(0, 0.4, -0.13, 0.05, 0.05, 0.2, C.steel, { mat: METAL });
        b.move((t) => RY(t * 1.1), () => b.lathe([[0.085, 0], [0.085, 0.8]], C.white, { mat: INK, uv: stripes, seg: 24 }));
      });
    },
    kahve(b, m) {
      b.at(T(m * 0.4, 0, 0.72), () => {
        b.shadow(0, 0, 0, 0.42, 0.42, 0.55);
        b.lathe([[0, 0], [0.2, 0], [0.2, 0.02], [0.03, 0.04], [0.03, 0.72], [0.34, 0.73], [0.34, 0.76], [0, 0.76]], C.white, { seg: 28 });
        b.at(T(0.06, 0.76, 0.02), () => { b.lathe([[0, 0.01], [0.1, 0.012], [0.11, 0.022]], C.white); b.lathe([[0, 0.02], [0.04, 0.02], [0.055, 0.09]], C.white); });
        b.at(T(-0.62, 0, 0), () => { b.shadow(0, 0, 0, 0.24, 0.24, 0.5); b.cyl(0, 0.42, 0, 0.17, 0.05, color.mercan, { seg: 20 }); for (const a of [0.8, 2.4, 3.9, 5.5]) b.tube([[Math.cos(a) * 0.12, 0.42, Math.sin(a) * 0.12], [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17]], 0.014, C.wood, { seg: 6 }); });
      });
    },
    zarf(b, m) {
      b.at(T(m * 1.5, 0, 0.32), () => { // sarı posta kutusu
        b.shadow(0, 0, 0, 0.34, 0.28, 0.6);
        b.box(0, 0.3, 0, 0.1, 0.6, 0.1, C.dark); b.box(0, 0.88, 0, 0.46, 0.6, 0.34, color.hardal, { r: 0.05, mat: GLOSS });
        b.box(0, 1.02, 0.172, 0.3, 0.035, 0.01, C.black); b.box(0, 0.8, 0.172, 0.2, 0.14, 0.008, C.white);
      });
    },
    belge(b, m) { plant(b, m * -2.25, 0.46); },
    kasa(b, m) { plant(b, m * -2.25, 0.44, 0.9); },
    disk(b, m) { plant(b, m * -2.25, 0.46, 1.1); },
    takvim(b, m) { b.at(T(m * 1.45, 0, 0.36), () => { b.shadow(0, 0, 0, 0.6, 0.26, 0.55); b.box(0, 0.44, 0, 1, 0.06, 0.34, C.wood); for (const x of [-0.4, 0.4]) b.box(x, 0.21, 0, 0.06, 0.42, 0.3, C.dark); }); },
  };

  // ==========================================================================
  // Dükkân. Yerel ölçü: x cephe boyunca, y yukarı, +z koridora doğru. m: pencere girişe yakın yanda dursun.
  // ==========================================================================
  function shop(b, s, hall) {
    const m = s.side < 0 ? -1 : 1;
    const X = (a) => m * a; // -1 yönü değil: X(+) her zaman girişe yakın yan
    const deep = blend(s.tint, color.petrol, 0.55);
    const pale = blend(s.tint, C.white, 0.62);
    const world = chain(T(s.side * HALF, 0, s.z), RY(s.side < 0 ? 90 * DEG : -90 * DEG));
    const inside = { low: [0.52, 0.47, 0.4], high: [0.6, 0.55, 0.47], lights: [
      { p: point(world, [X(0.5), 2.62, -0.35]), c: [1.15, 1.02, 0.8], far: 5, q: 0.32 }, { p: point(world, [X(-0.9), 2.62, -0.5]), c: [0.9, 0.8, 0.62], far: 5, q: 0.32 }] };
    b.at(world, () => {
      // Cephe: ayaklar, eşik, kasa
      b.zone = hall;
      for (const x of [-2.18, 2.18]) { b.slab(x - 0.13, x + 0.13, 0, 3.72, -0.02, 0.13, color['petrol-acik']); b.slab(x - 0.13, x + 0.13, 0, 0.3, 0, 0.17, color.murekkep, { mat: GLOSS }); b.slab(x - 0.13, x + 0.13, 3.6, 3.82, 0, 0.2, color['petrol-acik']); }
      b.grid([-2.31, 3.4, 0], [4.62, 0, 0], [0, SPRING - 3.4, 0], [0, 0, 1], color.petrol, { nu: 6 });
      const [wa, wb] = [X(-0.72), X(1.96)].sort((p, q) => p - q); // pencere
      const [da, db] = [X(-1.96), X(-0.86)].sort((p, q) => p - q); // kapı
      b.grid([wa - 0.09, 0, 0.03], [wb - wa + 0.18, 0, 0], [0, 0.52, 0], [0, 0, 1], deep, { mat: TILE, nu: 5, nv: 2 });
      b.slab(wa - 0.1, wb + 0.1, 0.5, 0.57, -0.1, 0.12, C.white, { mat: GLOSS });
      const frame = (x0, x1, y0, y1) => b.slab(x0, x1, y0, y1, -0.06, 0.06, C.white);
      frame(wa - 0.09, wa, 0.55, 2.74); frame(wb, wb + 0.09, 0.55, 2.74); frame(wa - 0.09, wb + 0.09, 2.62, 2.74);
      frame(da - 0.05, da + 0.03, 0, 2.74); frame(db - 0.03, db + 0.05, 0, 2.74); frame(da, db, 2.62, 2.74);
      // Kapı: camlı kanat, kol, "açık" levhası
      frame(da + 0.03, da + 0.13, 0.02, 2.62); frame(db - 0.13, db - 0.03, 0.02, 2.62); frame(da + 0.1, db - 0.1, 0.02, 0.62); frame(da + 0.1, db - 0.1, 2.5, 2.62);
      b.box(X(-1.0), 1.12, 0.1, 0.03, 0.3, 0.03, C.gold, { mat: METAL });
      b.at(chain(T((da + db) / 2, 1.72, 0.03), RZ(0.03)), () => { b.box(0, 0, 0, 0.44, 0.2, 0.012, C.white); b.face(0, 0, 0.008, 0.43, 0.19, open); });

      // İçerisi: ışıklı oda
      b.zone = inside;
      const back = -1.55;
      b.grid([-2.05, 0, back], [4.1, 0, 0], [0, 2.75, 0], [0, 0, 1], pale, { nu: 10, nv: 7, ao: 0.4 });
      b.grid([-2.05, 0, back], [0, 0, 1.52], [0, 2.75, 0], [1, 0, 0], pale, { nu: 4, nv: 7, ao: 0.4 });
      b.grid([2.05, 0, back], [0, 0, 1.52], [0, 2.75, 0], [-1, 0, 0], pale, { nu: 4, nv: 7, ao: 0.4 });
      b.grid([-2.05, 2.75, back], [4.1, 0, 0], [0, 0, 1.52], [0, -1, 0], C.white, { nu: 6, nv: 3, ao: 0.3 });
      b.grid([-2.05, 0.01, back], [4.1, 0, 0], [0, 0, 1.52], [0, 1, 0], C.wood, { nu: 6, nv: 3, ao: 0.4 });
      b.slab(wa - 0.06, wb + 0.06, 0.1, 0.55, back, -0.08, C.white);
      for (const x of [X(0.6), X(-1.4)]) b.box(x, 2.71, -0.6, 0.9, 0.04, 0.16, color.isik, { mat: LAMP, r: 0 });
      // Arka raf ve dükkânın renginde kutular
      for (const y of [1.0, 1.62, 2.2]) { b.box(X(-1.4), y, back + 0.16, 1.0, 0.04, 0.3, C.wood); for (let i = 0; i < 5; i++) { const h = 0.2 + rnd() * 0.22; b.box(X(-1.4) - 0.38 + i * 0.19, y + 0.02 + h / 2, back + 0.17, 0.13, h, 0.2, [s.tint, C.white, deep, color.karo, s.tint][(i + Math.round(y * 5)) % 5]); } }
      // Ekran panosu: girişten gelene dönük durur
      const turn = m * 24 * DEG;
      const screen = chain(T(X(1.02), 1.63, -0.78), RY(turn));
      if (s.images.length) {
        b.at(screen, () => { b.box(0, 0, -0.05, 1.98, 1.27, 0.07, C.dark, { r: 0.03, mat: GLOSS }); b.box(0, -0.78, -0.08, 0.3, 0.32, 0.06, C.dark); });
        b.shadow(X(1.02), 0.55, -0.78, 0.9, 0.45, 0.4);
        screens.push({ m: chain(world, screen, T(0, 0, -0.012)), w: 1.88, h: 1.175, shop: s, tex: [], face: [0, 1], on: 0, turn: 0 });
      }
      b.at(chain(T(X(s.images.length ? -0.24 : 0.7), 0.55, -0.42), S(s.images.length ? 0.86 : 1.5), RY(m * 0.32)), () => (things[s.kind] || things.paket)(b));

      // Tabela, ışıkları ve çıkma levha
      b.zone = hall;
      const ink = s.i % 6 === 3 ? 1 : s.i % 3;
      b.tag = s.i + 1;
      b.box(0, 3.1, 0.09, 4.06, 0.62, 0.16, deep, { r: 0.03 });
      b.face(0, 3.1, 0.172, 3.94, 0.52, lettering(s.name, 900, 118, s.tint, color.murekkep, ink));
      for (const x of [-1.2, 0, 1.2]) { b.tube([[x, 3.44, 0.1], [x, 3.62, 0.16], [x, 3.64, 0.4], [x, 3.56, 0.46]], 0.014, C.dark, { seg: 6 }); b.at(chain(T(x, 3.5, 0.46), RX(0.35)), () => { b.lathe([[0.1, -0.02], [0.05, 0.06], [0.02, 0.08]], C.dark, { seg: 14, mat: GLOSS }); b.ball(0, -0.005, 0, 0.045, color.isik, { mat: LAMP, seg: 10 }); }); }
      b.tag = 0;
      if (s.i % 3 === 1) awning(b, s.tint);
      if (s.job) {
        b.at(chain(T(X(2.18), 2.72, 0.66), RY(m * 90 * DEG)), () => {
          b.tag = s.i + 1;
          b.box(0, 0, 0, 0.92, 0.6, 0.07, deep, { r: 0.03 });
          for (const k of [1, -1]) b.at(RY(k > 0 ? 0 : Math.PI), () => b.face(0, 0, 0.0365, 0.84, 0.52, blade(s)));
          b.tag = 0;
          b.tube([[-m * 0.62, 0.34, 0], [m * 0.4, 0.34, 0]], 0.016, C.dark, { seg: 6 });
        });
      }
      outside[s.kind]?.(b, m);
      // Cam: hafif parlama
      b.veil(() => { b.grid([wa, 0.57, 0], [wb - wa, 0, 0], [0, 2.05, 0], [0, 0, 1], C.white, { mat: GLASS }); b.grid([da + 0.13, 0.62, 0], [db - da - 0.26, 0, 0], [0, 1.88, 0], [0, 0, 1], C.white, { mat: GLASS }); });
    });
  }
  let open;
  const blades = new Map();
  const blade = (s) => { if (!blades.has(s.i)) blades.set(s.i, twoLines(s.job, 340, 210, C.white, color.murekkep)); return blades.get(s.i); };
  function awning(b, tint) {
    const n = 12; const w = 4.0 / n;
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? C.white : tint; const x = -2 + i * w;
      b.grid([x, 2.36, 0.78], [w, 0, 0], [0, 0.42, -0.62], [0, 0.83, 0.56], c); b.grid([x, 2.2, 0.79], [w, 0, 0], [0, 0.17, 0], [0, 0, 1], times(c, 0.92));
    }
  }

  // ==========================================================================
  // Koridor
  // ==========================================================================
  async function hallway() {
    const b = new Mesh();
    const hall = { low: times(color.petrol, 0.9).map((v) => v + 0.1), high: [0.3, 0.32, 0.32], lights: [] };
    const all = [...shops, service];
    for (const s of all) hall.lights.push({ p: [s.side * (HALF - 0.1), 1.75, s.z], n: [-s.side, 0, 0], c: blend([1.75, 1.5, 1.05], times(s.tint, 1.9), 0.3), far: 7.5, q: 0.17 });
    const lamps = [];
    for (let z = 1.7; z > END; z -= PITCH * 2) lamps.push(z);
    for (const z of lamps) hall.lights.push({ p: [0, SPRING + RISE - 0.2, z], c: [0.85, 0.8, 0.66], far: 9, q: 0.07 });
    hall.lights.push({ p: [0, 3, END - 2], n: [0, 0, 1], c: [1.3, 1.35, 1.25], far: 13, q: 0.03 });
    hall.lights.push({ p: [0, 2.6, FRONT], n: [0, 0, -1], c: [0.4, 0.44, 0.55], far: 9, q: 0.05 });
    b.zone = hall;
    open = lettering('AÇIK', 200, 90, C.white, color.mercan.map((v) => v * 0.62));

    b.into = b.floor;
    b.grid([-HALF, 0, FRONT], [HALF * 2, 0, 0], [0, 0, END - FRONT], [0, 1, 0], color.karo, { mat: FLOOR, nu: 18, nv: Math.round((FRONT - END) / 0.33) });
    b.into = b.solid;
    // Tonoz
    const arch = (a) => [-Math.cos(a) * HALF, SPRING + Math.sin(a) * RISE];
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      const [a0, a1] = [i, i + 1].map((k) => (k / steps) * Math.PI);
      const p = arch(a0); const q = arch(a1); const mid = (a0 + a1) / 2;
      b.grid([p[0], p[1], FRONT], [q[0] - p[0], q[1] - p[1], 0], [0, 0, END - FRONT], [Math.cos(mid) * 0.32, -Math.sin(mid), 0], color.petrol, { nv: Math.round((FRONT - END) / 1.15) });
    }
    for (let z = 1.7 + PITCH; z > END; z -= PITCH) {
      const line = Array.from({ length: 15 }, (_, i) => { const [x, y] = arch((i / 14) * Math.PI); return [x * 0.985, y - 0.02, z]; });
      b.tube(line, 0.075, color['petrol-acik'], { seg: 8 });
    }
    for (const z of lamps) {
      b.box(0, SPRING + RISE - 0.1, z, 1.7, 0.08, 0.95, C.white); b.box(0, SPRING + RISE - 0.15, z, 1.56, 0.04, 0.82, color.isik, { mat: LAMP, r: 0 });
    }
    for (const s of all) { await breathe(); shop(b, s, hall); }
    await breathe();
    // Dükkânsız kalan duvarlar
    const fill = (side, z0, z1) => {
      if (z0 - z1 < 0.1) return;
      const n = Math.max(1, Math.round((z0 - z1) / 0.5));
      b.grid([side * HALF, 0.62, z0], [0, 0, z1 - z0], [0, SPRING - 0.62, 0], [-side, 0, 0], color.petrol, { nu: n, nv: 6 });
      b.grid([side * (HALF - 0.02), 0, z0], [0, 0, z1 - z0], [0, 0.6, 0], [-side, 0, 0], color['petrol-acik'], { mat: TILE, nu: n, nv: 2 });
      b.slab(side * HALF - 0.05, side * HALF + 0.05, 0.58, 0.66, z0, z1, C.white, { mat: GLOSS });
    };
    fill(-1, FRONT, shops.length || service.side < 0 ? 1.7 : END); fill(1, FRONT, -0.6);
    fill(-service.side, service.z, END); fill(service.side, service.z - PITCH, END);
    plant(b, 2.35, 0.35, 1.25);
    cat(b);
    // Avluya açılan kemer
    b.slab(-HALF, -HALF + 0.24, 0, SPRING, END, END + 0.3, color['petrol-acik']); b.slab(HALF - 0.24, HALF, 0, SPRING, END, END + 0.3, color['petrol-acik']);
    return b;
  }

  // Pasajın kedisi: başını imlece çevirir, kuyruğunu sallar
  const gaze = { x: 0, y: 0 };
  function cat(b) {
    const fur = lin('#e9a24a'); const pale = lin('#fff1d8');
    b.at(chain(T(1.72, 0, 0.1), RY(-0.55), S(1.15)), () => {
      b.shadow(0, 0, 0, 0.24, 0.24, 0.65);
      b.ball(0, 0.17, 0, 0.15, fur, { sy: 1.15, sz: 1.05, seg: 18 }); b.ball(0, 0.27, 0.03, 0.115, fur, { sy: 1.2, seg: 18 }); b.ball(0, 0.21, 0.085, 0.085, pale, { sy: 1.4, seg: 14 });
      for (const x of [-0.06, 0.06]) { b.tube([[x, 0.2, 0.1], [x, 0.02, 0.13]], 0.032, fur, { seg: 8 }); b.ball(x, 0.025, 0.15, 0.036, pale, { sy: 0.65, sz: 1.3, seg: 10 }); }
      b.at(T(0, 0.43, 0.05), () => b.move((t) => mul(RY(gaze.x * 0.7 + Math.sin(t * 0.4) * 0.08), RX(gaze.y * 0.35)), () => {
        b.ball(0, 0, 0, 0.115, fur, { sy: 0.9, seg: 20 }); b.ball(0, -0.03, 0.085, 0.052, pale, { sy: 0.72, seg: 12 }); b.ball(0, -0.012, 0.135, 0.013, C.red, { seg: 8 });
        for (const s of [-1, 1]) { b.at(chain(T(s * 0.065, 0.075, 0), RZ(-s * 0.32)), () => b.lathe([[0.045, 0], [0, 0.095]], fur, { seg: 4 })); b.ball(s * 0.045, 0.018, 0.096, 0.017, C.black, { mat: GLOSS, seg: 10 }); }
      }));
      b.at(T(0, 0.06, -0.13), () => b.move((t) => RY(Math.sin(t * 1.3) * 0.5), () => b.tube([[0, 0, 0], [0.03, -0.02, -0.12], [0.1, 0, -0.2], [0.13, 0.08, -0.25], [0.11, 0.17, -0.26]], 0.026, fur, { seg: 8 })));
    });
  }

  // ==========================================================================
  // Avlu: her hizmet bir kat
  // ==========================================================================
  const models = {
    ag(b) {
      b.box(0, 1.1, 0, 0.9, 0.5, 0.6, C.dark, { r: 0.05, mat: GLOSS });
      for (let i = 0; i < 8; i++) b.box(-0.32 + (i % 4) * 0.21, 1.02 + (i > 3 ? 0.17 : 0), 0.305, 0.12, 0.07, 0.01, lin(i % 3 ? '#6bffb0' : '#ffc84a'), { mat: LED });
      const nodes = [[-1.7, 2.0, 0.1], [0, 2.35, -0.2], [1.7, 2.0, 0.1], [-1.75, 0.55, 0.3], [1.75, 0.55, 0.3]];
      nodes.forEach((p, i) => {
        const line = Array.from({ length: 9 }, (_, k) => { const t = k / 8; return [p[0] * t, mix(1.1, p[1], ease(t)), p[2] * t]; });
        b.tube(line, 0.035, C.white, { seg: 8 }); b.ball(...p, 0.27, signs[(i + 1) % 6], { mat: GLOSS, seg: 22 });
        b.move((t) => { const k = (t * 0.35 + i * 0.2) % 1; const q = line[Math.min(8, Math.floor((i % 2 ? 1 - k : k) * 9))]; const n = (i % 2 ? 1 - k : k); return T(p[0] * n, mix(1.1, p[1], ease(n)), mix(0, p[2], n) + (q ? 0 : 0)); }, () => b.ball(0, 0, 0, 0.075, color.isik, { mat: LAMP, seg: 12 }));
      });
    },
    sunucu(b) {
      [-1.25, 0, 1.25].forEach((x, r) => {
        b.box(x, 1.2, 0, 1.0, 2.3, 0.8, C.dark, { r: 0.03, mat: GLOSS });
        for (let i = 0; i < 8; i++) { b.box(x, 0.3 + i * 0.255, 0.41, 0.86, 0.2, 0.03, (i + r) % 4 === 1 ? signs[(r * 2) % 6] : lin('#3a505a'), { mat: GLOSS }); for (let k = 0; k < 4; k++) b.box(x + 0.14 + k * 0.075, 0.3 + i * 0.255, 0.43, 0.035, 0.035, 0.01, lin(k === 3 ? '#ffc84a' : '#6bffb0'), { mat: LED }); b.box(x - 0.22, 0.3 + i * 0.255, 0.43, 0.3, 0.05, 0.01, C.black); }
      });
    },
    guvenlik(b) {
      b.box(0, 0.95, 0, 1.7, 1.35, 0.6, color.hardal, { r: 0.14, mat: GLOSS });
      b.box(0, 0.95, 0.305, 1.4, 1.05, 0.02, times(color.hardal, 0.82), { r: 0.005 });
      b.at(chain(T(0, 1.06, 0.31), RX(90 * DEG)), () => b.lathe([[0, 0.03], [0.16, 0.03], [0.18, 0]], C.black, { seg: 26 })); b.box(0, 0.8, 0.325, 0.12, 0.4, 0.03, C.black);
      b.move((t) => T(0, 0.12 * ease(0.5 + 0.9 * Math.sin(t * 0.7)), 0), () => b.tube(Array.from({ length: 19 }, (_, i) => { const a = Math.PI - (i / 18) * Math.PI; return i === 0 || i === 18 ? [Math.cos(a) * 0.55, 1.2, 0] : [Math.cos(a) * 0.55, 1.9 + Math.sin(a) * 0.55, 0]; }), 0.13, C.steel, { seg: 14, mat: METAL }));
      for (const s of [-1, 1]) b.at(T(s * 1.65, 0, -0.1), () => { b.lathe([[0, 0], [0.26, 0], [0.26, 0.05], [0.07, 0.1], [0.06, 1.05], [0.1, 1.12], [0, 1.16]], C.steel, { mat: METAL }); b.ball(0, 1.18, 0, 0.09, color.mercan, { mat: GLOSS }); });
      b.tube([[-1.65, 1.0, -0.1], [-1.2, 0.72, 0.1], [-0.86, 0.9, 0.1]], 0.04, color.mercan); b.tube([[1.65, 1.0, -0.1], [1.2, 0.72, 0.1], [0.86, 0.9, 0.1]], 0.04, color.mercan);
    },
    otomasyon(b) {
      b.box(0, 0.72, 0.15, 4.0, 0.2, 0.8, C.dark, { r: 0.09 }); for (const x of [-1.6, 0, 1.6]) b.box(x, 0.32, 0.15, 0.16, 0.64, 0.6, C.steel);
      for (let i = 0; i < 4; i++) b.move((t) => T(-1.75 + ((t * 0.32 + i * 0.9) % 3.6), 0.82, 0.15), () => { b.box(0, 0.2, 0, 0.42, 0.4, 0.42, i % 2 ? C.kraft : signs[(i * 2 + 1) % 6], { r: 0.02 }); b.box(0, 0.2, 0, 0.07, 0.406, 0.426, C.tape, { r: 0 }); });
      const gear = (r, n, c) => { b.at(RX(90 * DEG), () => b.lathe([[r * 0.3, -0.08], [r, -0.08], [r, 0.08], [r * 0.3, 0.08], [r * 0.3, -0.08]], c, { seg: 30, mat: GLOSS })); for (let i = 0; i < n; i++) b.at(chain(RZ((i / n) * Math.PI * 2), T(r + 0.05, 0, 0)), () => b.box(0, 0, 0, 0.17, 0.16, 0.16, c, { mat: GLOSS })); };
      b.at(T(-0.55, 1.98, -0.45), () => b.move((t) => RZ(t * 0.45), () => gear(0.52, 14, color.hardal))); b.at(T(0.42, 2.2, -0.45), () => b.move((t) => RZ(-t * 0.45 * (14 / 10) + 0.18), () => gear(0.35, 10, color.mercan))); b.at(T(1.13, 1.86, -0.45), () => b.move((t) => RZ(t * 0.45 * (14 / 9)), () => gear(0.31, 9, signs[1])));
    },
    zeka(b) {
      const layers = [[0.7, 1.4, 2.1], [0.45, 1.08, 1.71, 2.34], [0.45, 1.08, 1.71, 2.34], [0.95, 1.85]].map((ys, i) => ys.map((y) => [-1.65 + i * 1.1, y, 0]));
      layers.slice(1).forEach((l, i) => { for (const q of l) for (const p of layers[i]) b.tube([p, q], 0.013, C.white, { seg: 4, mat: PULSE }); });
      layers.forEach((l, i) => { for (const p of l) { b.ball(...p, 0.19, [signs[1], signs[2], signs[5], color.hardal][i], { mat: GLOSS, seg: 20 }); b.at(T(p[0], p[1], 0), () => b.tube(circle(0.235, 22), 0.02, color.isik, { seg: 6, mat: PULSE, loop: true })); } });
    },
    web(b) {
      const page = art(620, 392, (g, w, h) => {
        g.scale(w / 760, h / 480); [w, h] = [760, 480];
        g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); g.fillStyle = '#134b56'; g.fillRect(0, 0, w, 56);
        ['#f0714c', '#f2b01e', '#45bd88'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(32 + i * 32, 28, 10, 0, 7); g.fill(); });
        g.fillStyle = '#0b2a33'; g.fillRect(44, 104, 330, 40); g.fillRect(44, 156, 250, 40); g.fillStyle = '#9fb4b8'; g.fillRect(44, 224, 300, 14); g.fillRect(44, 250, 260, 14);
        g.fillStyle = '#f0714c'; g.fillRect(44, 300, 170, 56); g.fillStyle = '#2cc0cc'; g.fillRect(430, 104, 286, 252); g.fillStyle = '#e9d9c0'; for (let i = 0; i < 3; i++) g.fillRect(44 + i * 232, 392, 208, 60);
      });
      b.box(0, 1.45, -0.1, 3.0, 1.95, 0.1, C.dark, { r: 0.05, mat: GLOSS }); b.face(0, 1.45, -0.045, 2.9, 1.84, page); b.box(0, 0.28, -0.1, 0.4, 0.5, 0.1, C.dark); b.box(0, 0.05, -0.05, 1.3, 0.08, 0.6, C.dark, { mat: GLOSS });
      b.move((t) => T(0.5 + Math.sin(t * 0.5) * 0.35, 1.0 + Math.cos(t * 0.7) * 0.2, 0.35), () => { b.at(RZ(0.42), () => { b.tube([[0, 0, 0], [0, -0.42, 0], [0.1, -0.33, 0], [0.29, -0.3, 0], [0, 0, 0]], 0.035, color.murekkep, { seg: 6 }); b.box(0.09, -0.24, 0, 0.16, 0.2, 0.05, C.white, { r: 0.02 }); }); });
      [[signs[2], -1.75, 0.5], [color.hardal, 1.7, 0.42]].forEach(([c, x, s], i) => b.move((t) => mul(T(x, 0.55 + Math.sin(t * 0.8 + i * 2) * 0.05, 0.35), RY(Math.sin(t * 0.4 + i) * 0.4)), () => b.box(0, 0, 0, s, s, s, c, { r: 0.05, mat: GLOSS })));
    },
  };

  const WIDE = 5.6; const DEEP = 11.5; // avlunun yarı genişliği ve derinliği
  async function courtyard() {
    const b = new Mesh();
    const levels = Math.max(floors.length, 1);
    const top = levels * FLOOR_H + 1.6;
    const yard = { low: [0.25, 0.29, 0.31], high: [0.5, 0.55, 0.56], lights: [] };
    yard.lights.push({ p: [0, top + 3, END - DEEP / 2], c: [0.9, 1.0, 1.0], far: 60, q: 0.004 });
    for (const f of floors) {
      yard.lights.push({ p: [0, f.y + 2.3, END - DEEP + 0.3], n: [0, 0, 1], c: blend([1.8, 1.55, 1.15], times(f.tint, 2.2), 0.4), far: 10, q: 0.08 });
      for (const s of [-1, 1]) yard.lights.push({ p: [s * (WIDE - 0.7), f.y + 3.2, END - DEEP / 2], c: [0.7, 0.6, 0.42], far: 7, q: 0.12 });
    }
    b.zone = yard;
    const zb = END - DEEP;
    b.into = b.floor;
    b.grid([-WIDE - 1.6, 0, END], [WIDE * 2 + 3.2, 0, 0], [0, 0, -DEEP - 2.6], [0, 1, 0], color.karo, { mat: FLOOR, nu: 22, nv: 24 });
    b.into = b.solid;
    // Koridorun çıktığı duvar ve yanlar
    for (const s of [-1, 1]) {
      b.grid([s * WIDE, 0, END], [0, 0, -DEEP], [0, top, 0], [-s, 0, 0], color.petrol, { nu: 12, nv: levels * 5 });
      b.grid([s * HALF, 0, END - 0.01], [s * (WIDE - HALF), 0, 0], [0, top, 0], [0, 0, -1], color.petrol, { nu: 4, nv: levels * 5 });
    }
    for (let f = 0; f < levels; f++) {
      const y = f * FLOOR_H;
      for (const s of [-1, 1]) {
        // Yan galeri: döşeme, kapılar, korkuluk
        if (f) { b.slab(s * WIDE, s * (WIDE - 1.15), y - 0.2, y, zb, END, color['petrol-acik']); rail(b, s * (WIDE - 1.12), y, END - 0.1, zb + 0.1); }
        for (let k = 0; k < 3; k++) {
          const z = END - 2 - k * 3.6; const lit = (k + f * 2 + (s > 0 ? 1 : 0)) % 3; const c = signs[(k + f + (s > 0 ? 3 : 0)) % 6];
          b.slab(s * WIDE - 0.06, s * WIDE + 0.06, y, y + 2.5, z - 0.6, z + 0.6, C.white);
          b.grid([s * (WIDE - 0.075), y + 0.08, z - 0.5], [0, 0, 1.0], [0, 2.3, 0], [-s, 0, 0], lit ? color.isik : blend(color.petrol, C.white, 0.2), { mat: lit ? LAMP : MATTE });
          b.box(s * (WIDE - 0.09), y + 1.2, z, 0.03, 2.3, 0.05, C.white); b.box(s * (WIDE - 0.09), y + 1.3, z, 0.03, 0.05, 1.0, C.white);
          b.box(s * (WIDE - 0.1), y + 2.82, z, 0.12, 0.36, 1.7, c, { r: 0.03 });
        }
      }
      if (f && f % 2) for (const s of [-1, 1]) ivy(b, s * (WIDE - 1.05), y, END - 3.5 - f * 0.8);
    }
    // Karşı duvar: her katta ışıklı bir vitrin
    const N = 2.95; const D = 2.3;
    for (const s of [-1, 1]) b.grid([s * N, 0, zb], [s * (WIDE - N), 0, 0], [0, top, 0], [0, 0, 1], color.petrol, { nu: 5, nv: levels * 5 });
    for (const f of floors) {
      await breathe();
      const pale = blend(f.tint, C.white, 0.5);
      const room = { low: [0.5, 0.46, 0.4], high: [0.62, 0.57, 0.5], lights: [{ p: [0, f.y + 2.75, zb - 0.5], c: [1.4, 1.25, 1.0], far: 7, q: 0.12 }] };
      b.zone = room;
      b.at(T(0, f.y, zb - D), () => {
        b.grid([-N, 0, 0], [N * 2, 0, 0], [0, 2.95, 0], [0, 0, 1], pale, { nu: 12, nv: 7, ao: 0.4 });
        for (const s of [-1, 1]) b.grid([s * N, 0, 0], [0, 0, D], [0, 2.95, 0], [-s, 0, 0], pale, { nu: 5, nv: 7, ao: 0.4 });
        b.grid([-N, 2.95, 0], [N * 2, 0, 0], [0, 0, D], [0, -1, 0], C.white, { nu: 8, nv: 4, ao: 0.3 });
        b.grid([-N, 0.012, 0], [N * 2, 0, 0], [0, 0, D], [0, 1, 0], color.karo, { nu: 10, nv: 5, ao: 0.4 });
        for (const x of [-1.5, 1.5]) b.box(x, 2.92, D * 0.6, 1.8, 0.05, 0.2, color.isik, { mat: LAMP, r: 0 });
        b.shadow(0, 0.012, D * 0.52, 2.3, 0.85, 0.5);
        b.at(T(0, 0.02, D * 0.5), () => (models[f.kind] ? models[f.kind](b) : b.at(chain(T(0, 0, 0), S(2.6)), () => things.paket(b))));
      });
      b.zone = yard;
      b.slab(-WIDE, WIDE, f.y - 0.22, f.y, zb - 0.02, zb + 0.9, color['petrol-acik']);
      if (f.i) rail(b, null, f.y, -WIDE + 1.2, WIDE - 1.2, zb + 0.86, 0.62);
      for (const s of [-1, 1]) b.slab(s * N, s * (N + 0.22), f.y, f.y + 3.0, zb - 0.02, zb + 0.14, C.white);
      b.box(0, f.y + 3.28, zb + 0.1, 5.5, 0.6, 0.2, blend(f.tint, color.petrol, 0.5), { r: 0.04 });
      b.face(0, f.y + 3.28, zb + 0.204, 5.36, 0.5, lettering(f.name, 960, 90, f.tint, color.murekkep, f.i % 3));
    }
    // Ampul dizileri ve cam çatı
    await breathe();
    for (let k = 0; k < levels * 2; k++) {
      const y = Math.floor(k / 2) * FLOOR_H + 3.95 + (k % 2) * 0.3; const z = END - 2.4 - (k % 2) * 2.6; const tilt = k % 2 ? 0.5 : -0.4; // tabelaların önünden geçmez
      const wire = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [mix(-WIDE + 1.1, WIDE - 1.1, t), y + tilt * (t - 0.5) - Math.sin(t * Math.PI) * 0.55, z + (t - 0.5) * 1.4]; });
      b.tube(wire, 0.012, C.dark, { seg: 4 }); for (const p of wire.slice(1, -1)) b.ball(p[0], p[1] - 0.09, p[2], 0.065, k % 3 ? color.isik : signs[(k + Math.round(p[0] * 3) + 30) % 6], { mat: LAMP, seg: 8 });
    }
    b.grid([-WIDE, top, END], [WIDE * 2, 0, 0], [0, 0, -DEEP], [0, -1, 0], lin('#8fcfd6'), { mat: LAMP });
    for (let i = 0; i <= 8; i++) b.box(-WIDE + (i * WIDE) / 4, top - 0.08, END - DEEP / 2, 0.09, 0.16, DEEP, color.murekkep);
    for (let i = 0; i <= 6; i++) b.box(0, top - 0.08, END - (i * DEEP) / 6, WIDE * 2, 0.16, 0.09, color.murekkep);
    // Zemin katta havuz yerine büyük saksılar ve bank
    plant(b, -3.9, END - 2.2, 1.9); plant(b, 3.9, END - 8.2, 2.1);
    return b;
  }
  function rail(b, x, y, a0, a1, z = 0, h = 0.95) {
    const at = x === null ? (t) => [t, z] : (t) => [x, t];
    const n = Math.round(Math.abs(a1 - a0) / 0.36);
    const [p, q] = [at(a0), at(a1)];
    b.tube([[p[0], y + h, p[1]], [q[0], y + h, q[1]]], 0.035, C.white, { seg: 8 }); b.tube([[p[0], y + 0.1, p[1]], [q[0], y + 0.1, q[1]]], 0.018, C.white, { seg: 5 });
    for (let i = 0; i <= n; i++) { const s = at(mix(a0, a1, i / n)); b.box(s[0], y + h / 2, s[1], 0.026, h, 0.026, C.white, { r: 0 }); }
  }
  function ivy(b, x, y, z) {
    b.box(x, y + 0.98, z, 0.3, 0.24, 1.5, color.mercan, { r: 0.03 });
    for (let i = 0; i < 20; i++) { const s = 0.1 + rnd() * 0.1; b.ball(x - Math.sign(x) * (0.04 + rnd() * 0.16), y + 1.16 - Math.max(0, rnd() - 0.45) * 1.7, z + (rnd() - 0.5) * 1.5, s, i % 3 ? C.leaf : C.leaf2, { seg: 7, sy: 0.75 }); }
  }

  // ==========================================================================
  // Sokak: hanın akşamki cephesi
  // ==========================================================================
  async function street() {
    const b = new Mesh();
    const air = { low: [0.13, 0.17, 0.25], high: [0.26, 0.3, 0.42], lights: [
      { p: [0, 2.2, FRONT + 0.1], n: [0, 0, 1], c: [2.6, 2.2, 1.45], far: 15, q: 0.05 }, { p: [-5.6, 4.0, FRONT + 4.6], c: [1.5, 1.25, 0.8], far: 13, q: 0.06 }, { p: [6.4, 4.0, FRONT + 4.6], c: [1.5, 1.25, 0.8], far: 13, q: 0.06 },
      { p: [0, 16, FRONT + 26], c: [0.42, 0.36, 0.5], far: 80, q: 0 }] };
    b.zone = air;
    const L = 9.5; const levels = 5; const base = 5.3; const H = 3.1; const top = base + levels * H + 0.7;
    b.into = b.floor;
    b.grid([-34, 0, FRONT + 46], [68, 0, 0], [0, 0, -46], [0, 1, 0], lin('#2a4650'), { mat: STREET, nu: 40, nv: 30 });
    b.into = b.solid;
    // Zemin kat: kemerli giriş, iki yanda vitrin
    const wall = blend(color.petrol, color['petrol-acik'], 0.4);
    for (const s of [-1, 1]) {
      b.grid([s * HALF, 0, FRONT], [s * (L - HALF), 0, 0], [0, base, 0], [0, 0, 1], wall, { nu: 12, nv: 8 });
      b.slab(s * (HALF - 0.05), s * (HALF + 0.5), 0, SPRING + 0.1, FRONT - 0.1, FRONT + 0.3, C.white);
      b.slab(s * 4.0, s * 8.7, 0.55, 3.1, FRONT + 0.02, FRONT + 0.06, color.isik, { mat: LAMP, r: 0 });
      for (const x of [4.0, 5.55, 7.1, 8.7]) b.box(s * x, 1.83, FRONT + 0.08, 0.1, 2.6, 0.12, C.white); b.box(s * 6.35, 3.12, FRONT + 0.1, 4.9, 0.12, 0.16, C.white); b.box(s * 6.35, 0.5, FRONT + 0.12, 4.9, 0.12, 0.24, C.white);
      for (let i = 0; i < 7; i++) { const h = 0.35 + rnd() * 0.9; b.box(s * (4.4 + i * 0.63), 0.58 + h / 2, FRONT + 0.075, 0.42, h, 0.02, signs[(i + (s > 0 ? 2 : 0)) % 6], { r: 0 }); }
      b.at(T(s * 6.35, 0.5, FRONT), () => { const n = 14; const w = 5.2 / n; for (let i = 0; i < n; i++) { const c = i % 2 ? C.white : s < 0 ? color.mercan : signs[1]; b.grid([-2.6 + i * w, 2.95, 1.05], [w, 0, 0], [0, 0.55, -0.95], [0, 0.85, 0.5], c); b.grid([-2.6 + i * w, 2.74, 1.06], [w, 0, 0], [0, 0.22, 0], [0, 0, 1], times(c, 0.9)); } });
    }
    const arch = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI; return [-Math.cos(a) * (HALF + 0.22), SPRING + Math.sin(a) * (RISE + 0.18), FRONT + 0.1]; });
    b.tube(arch, 0.27, C.white, { seg: 10 });
    for (let i = 0; i < 16; i++) { const [p, q] = [arch[i], arch[i + 1]]; b.grid([p[0], p[1], FRONT], [q[0] - p[0], q[1] - p[1], 0], [0, base + 0.2 - p[1], 0], [0, 0, 1], wall); }
    // Hanın tabelası
    b.box(0, base + 0.55, FRONT + 0.3, 11.2, 1.25, 0.34, color.murekkep, { r: 0.05 });
    b.face(0, base + 0.55, FRONT + 0.475, 10.9, 0.98, lettering($('.brand').textContent, 1400, 128, color.hardal, color.murekkep));
    for (let i = 0; i < 24; i++) for (const y of [-0.55, 0.55]) b.ball(-5.35 + i * 0.465, base + 0.55 + y, FRONT + 0.49, 0.045, color.isik, { mat: PULSE, seg: 8 });
    // Katlar ve pencereler
    await breathe();
    b.grid([-L, base, FRONT], [L * 2, 0, 0], [0, top - base, 0], [0, 0, 1], wall, { nu: 26, nv: 20 });
    for (const s of [-1, 1]) b.grid([s * L, 0, FRONT], [0, 0, -12], [0, top, 0], [s, 0, 0], times(wall, 0.7), { nu: 4, nv: 6 });
    for (let f = 0; f < levels; f++) {
      const y = base + 1.6 + f * H;
      b.box(0, y - 0.42, FRONT + 0.1, L * 2 + 0.3, 0.14, 0.3, color['petrol-acik']);
      for (let i = 0; i < 7; i++) {
        const x = -7.8 + i * 2.6; const lit = (i * 5 + f * 3) % 7 < 4;
        b.box(x, y + 1.0, FRONT + 0.05, 1.5, 2.1, 0.14, C.white, { r: 0.02 });
        b.box(x, y + 1.0, FRONT + 0.115, 1.26, 1.86, 0.04, lit ? blend(color.isik, signs[(i + f) % 6], (i + f) % 3 ? 0.12 : 0.5) : lin('#1b3c4c'), { mat: lit ? LAMP : GLOSS, r: 0 });
        b.box(x, y + 1.0, FRONT + 0.14, 0.06, 1.86, 0.05, C.white, { r: 0 }); b.box(x, y + 1.35, FRONT + 0.14, 1.26, 0.06, 0.05, C.white, { r: 0 });
        if ((i + f) % 3 === 1) { b.box(x, y - 0.08, FRONT + 0.32, 1.4, 0.2, 0.3, color.mercan, { r: 0.02 }); for (let k = 0; k < 7; k++) b.ball(x - 0.58 + k * 0.19, y + 0.1 + rnd() * 0.08, FRONT + 0.34, 0.12, k % 2 ? C.leaf : signs[(k + f) % 6], { seg: 7 }); }
        else if ((i * 2 + f) % 5 === 0) b.box(x, y + 2.02, FRONT + 0.4, 1.5, 0.05, 0.7, signs[(i + f * 2) % 6]);
      }
    }
    b.box(0, top + 0.12, FRONT + 0.12, L * 2 + 0.6, 0.36, 0.6, color['petrol-acik'], { r: 0.04 });
    // Yan binalar
    for (const [x, w, h, k] of [[-18.2, 15.6, 17, 0], [18.4, 16, 23, 1]]) {
      b.slab(x - w / 2, x + w / 2, 0, h, FRONT - 12, FRONT - 0.4, k ? lin('#1c3f55') : lin('#23485a'), { r: 0 });
      for (let i = 0; i < 5; i++) for (let f = 0; f < Math.floor(h / 3.3); f++) b.box(x - w / 2 + 2 + i * 2.9, 2.4 + f * 3.2, FRONT - 0.36, 1.2, 1.7, 0.08, (i * 3 + f * 5 + k) % 4 ? lin('#16323f') : color.isik, { mat: (i * 3 + f * 5 + k) % 4 ? GLOSS : LAMP, r: 0 });
    }
    // Kaldırım, sokak lambaları, bitkiler
    b.box(0, 0.07, FRONT + 1.6, 60, 0.14, 3.0, lin('#7f9296'), { r: 0.03 });
    for (const x of [-5.6, 6.4]) b.at(T(x, 0.12, FRONT + 4.4), () => { b.lathe([[0, 0], [0.2, 0], [0.18, 0.3], [0.07, 0.42], [0.055, 3.7], [0.12, 3.78], [0, 3.8]], C.dark, { seg: 14 }); b.ball(0, 4.02, 0, 0.27, color.isik, { mat: LAMP, seg: 18 }); b.lathe([[0.3, 4.2], [0.12, 4.36], [0, 4.4]], C.dark, { seg: 16 }); b.veil(() => b.grid([-1.5, 2.55, 0.05], [3, 0, 0], [0, 3, 0], [0, 0, 1], times(color.isik, 0.42), { mat: GLOW, uv: [-1, -1, 1, 1] })); });
    for (const s of [-1, 1]) b.at(T(0, 0.14, 0), () => plant(b, s * 3.75, FRONT + 0.85, 1.5));
    simit(b);
    return b;
  }
  function simit(b) { // simit arabası
    const crust = lin('#b8702c');
    b.at(chain(T(3.7, 0.14, FRONT + 2.4), RY(-0.35)), () => {
      b.shadow(0, 0, 0, 1.0, 0.6, 0.6);
      b.box(0, 0.72, 0, 1.5, 0.5, 0.75, C.red, { r: 0.04, mat: GLOSS }); b.box(0, 0.72, 0.38, 1.3, 0.3, 0.012, C.white); b.face(0, 0.72, 0.39, 1.2, 0.26, lettering('SİMİT', 260, 60, C.white, C.red));
      for (const x of [-0.7, 0.7]) for (const z of [-0.33, 0.33]) b.box(x, 1.32, z, 0.04, 0.72, 0.04, C.gold, { mat: METAL });
      b.box(0, 1.72, 0, 1.6, 0.08, 0.85, C.red, { r: 0.03, mat: GLOSS });
      for (let y = 0; y < 2; y++) { b.box(0, 1.0 + y * 0.34, 0, 1.4, 0.02, 0.62, C.steel); for (let i = 0; i < 6; i++) b.at(chain(T(-0.56 + i * 0.225, 1.14 + y * 0.34, 0.06), RX(-0.5)), () => b.tube(circle(0.1, 12), 0.032, crust, { seg: 6, loop: true })); }
      for (const s of [-1, 1]) b.at(chain(T(s * 0.45, 0.3, 0.4)), () => { b.tube(circle(0.28, 20), 0.035, C.dark, { seg: 7, loop: true }); for (let i = 0; i < 4; i++) b.at(RZ(i * 45 * DEG), () => b.box(0, 0, 0, 0.54, 0.02, 0.02, C.steel)); });
      b.tube([[0.75, 0.86, 0.25], [1.15, 0.95, 0.25], [1.15, 0.95, -0.25], [0.75, 0.86, -0.25]], 0.022, C.steel, { mat: METAL });
    });
  }

  // ==========================================================================
  // Gölgelendiriciler
  // ==========================================================================
  const HEAD = '#version 300 es\nprecision highp float;\n';
  const compile = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, HEAD + src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
    return { p, at };
  };
  const TONE = `
vec3 tone(vec3 c){ vec3 h=max(c-.72,0.); c=min(c,.72)+.28*(1.-exp(-h/.28)); return pow(c,vec3(1./2.2)); }
vec3 haze(vec3 c,float d,vec4 fog){ return mix(c,fog.rgb,1.-exp(-d*fog.a)); }`;
  const VERT = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec3 aL; layout(location=4) in vec2 aU; layout(location=5) in float aM;
uniform mat4 uV,uM; uniform float uMirror;
out vec3 vP,vN,vC,vL; out vec2 vU; flat out float vM;
void main(){ vec4 w=uM*vec4(aP,1.); vP=w.xyz; vN=mat3(uM)*aN; vC=aC; vL=aL; vU=aU; vM=aM; w.y*=uMirror; gl_Position=uV*w; }`;
  const FRAG = `in vec3 vP,vN,vC,vL; in vec2 vU; flat in float vM;
uniform vec3 uEye; uniform vec4 uFog; uniform float uTime,uHot; uniform sampler2D uSheet,uGlass; uniform vec2 uSize; uniform vec3 uDark;
out vec4 o;${TONE}
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float tiles(vec2 p,vec2 w){ vec2 i=2.*(abs(fract((p-.5*w)*.5)-.5)-abs(fract((p+.5*w)*.5)-.5))/w; return .5-.5*i.x*i.y; }
vec3 sky(vec3 r){ float s=smoothstep(.42,.1,abs(r.x/max(r.y,.05)))*step(.02,r.y); return mix(vec3(.16,.24,.27),vec3(.5,.47,.4),r.y*.5+.5)+vec3(1.,.92,.75)*s*.9; }
void main(){
  float tag=floor(vM/16.+.001); int m=int(vM-tag*16.+.5);
  vec3 N=normalize(vN), E=uEye-vP; float d=length(E); vec3 V=E/d; if(dot(N,V)<0.) N=-N;
  vec3 c=vC; float hot=tag>.5&&abs(tag-uHot)<.5?1.:0.;
  if(m==${SHADOW}){ float r=length(vU); o=vec4(0,0,0,vC.r*pow(smoothstep(1.,.15,r),1.4)); return; }
  if(m==${GLOW}){ float r=length(vU); o=vec4(vC*pow(max(0.,1.-r),2.2),0.); return; }
  if(m==${GLASS}){ float s=vP.z*.8+vP.x*.8+vP.y*.55; float g=smoothstep(.46,.5,fract(s*.42))*smoothstep(.66,.62,fract(s*.42)); float f=pow(1.-abs(dot(N,V)),3.); o=vec4(vec3(.8,.95,1.)*(g*.07+f*.16),g*.05+f*.12); return; }
  if(m==${LAMP}) c=vC*1.25;
  else if(m==${LED}) c=vC*(.35+1.1*step(.35,fract(sin(dot(floor(vP*21.),vec3(12.9,78.2,37.7)))*43758.5+uTime*.7)));
  else if(m==${PULSE}) c=vC*(.55+.75*pow(.5+.5*sin(uTime*2.2-vP.x*2.1-vP.y),2.));
  else if(m==${INK}){ c=pow(texture(uSheet,vU).rgb,vec3(2.2))*max(vL,vec3(.97)); }
  else if(m==${FLOOR}||m==${STREET}){
    vec2 q=vP.xz, px=gl_FragCoord.xy/uSize; float f=pow(1.-max(dot(N,V),0.),3.), k, r; vec2 bend;
    if(m==${FLOOR}){
      vec2 t=q/.58, w=max(abs(dFdx(t)),abs(dFdy(t)))+.002, id=floor(t); float a=tiles(t,w), far=clamp(max(w.x,w.y)*1.2,0.,1.);
      c=mix(vC,uDark,a)*(1.+(hash(id)-.5)*.16*(1.-far));
      vec2 g=abs(fract(t)-.5); float line=smoothstep(.5-.022-w.x,.5-.012,g.x)+smoothstep(.5-.022-w.y,.5-.012,g.y); c*=1.-.45*clamp(line,0.,1.)*(1.-far);
      bend=(vec2(hash(id+7.),hash(id+19.))-.5)*.02*(1.-far); k=.1+.62*f; r=1.6;
    } else {
      float n=noise(q*vec2(.3,.5))*.65+noise(q*1.3)*.35, pool=smoothstep(.5,.6,n); c=vC*(.8+.35*noise(q*14.))*(1.-.4*pool);
      bend=(vec2(noise(q*5.),noise(q*5.+9.))-.5)*mix(.012,.002,pool); k=mix(.05,.34,pool)+.3*f*pool; r=mix(4.,1.4,pool);
    }
    vec3 g=pow(textureLod(uGlass,px+bend,r).rgb,vec3(2.2));
    c=c*vL*(1.-k*.55)+g*k;
  } else {
    if(m==${TILE}){ vec2 t=vU/vec2(.2,.1); t.x+=.5*mod(floor(t.y),2.); vec2 w=fwidth(t), g=abs(fract(t)-.5); float line=smoothstep(.5-.05-w.x,.5-.03,g.x)+smoothstep(.5-.08-w.y,.5-.05,g.y); c*=(1.-.3*clamp(line,0.,1.)*clamp(1.-w.y*1.5,0.,1.))*(.94+.12*hash(floor(t))); }
    vec3 R=reflect(-V,N); float f=pow(1.-max(dot(N,V),0.),4.);
    if(m==${METAL}) c=c*(sky(R)*1.15+vL*.35);
    else if(m==${GLOSS}||m==${TILE}) c=c*vL+sky(R)*(.05+.35*f);
    else c=c*vL;
  }
  c*=1.+hot*(.55+.35*sin(uTime*7.));
  o=vec4(tone(haze(c,d,uFog)),1.);
}`;
  const SCREEN_V = `uniform mat4 uV,uM; uniform float uMirror; out vec2 vU; out vec3 vP; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vU=q; vec4 w=uM*vec4(q-.5,0,1); vP=w.xyz; w.y*=uMirror; gl_Position=uV*w; }`;
  const SCREEN_F = `in vec2 vU; in vec3 vP; uniform sampler2D uImage; uniform vec4 uCrop,uFog; uniform vec3 uEye,uTint; uniform float uHave,uFlip; out vec4 o;${TONE}
void main(){ vec2 u=vec2(vU.x,uFlip>.5?vU.y:1.-vU.y); vec3 c=mix(uTint,pow(texture(uImage,u*uCrop.xy).rgb,vec3(2.2))*1.04,uHave); o=vec4(tone(haze(c,length(uEye-vP),uFog)),1.); }`;
  const SKY_V = `out vec2 vU; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vU=q; gl_Position=vec4(q,.9999,1); }`;
  const SKY_F = `in vec2 vU; uniform vec3 uTop,uLow; uniform vec4 uLens; out vec4 o;${TONE} float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
void main(){ float y=(vU.y-uLens.y)/uLens.x; float t=clamp(y*.95+.02,0.,1.); vec3 c=mix(uLow,uTop,pow(t,.55)); vec2 g=vec2(vU.x*uLens.z,y)*42.; float s=step(.982,h(floor(g)))*smoothstep(.16,.0,length(fract(g)-.5))*smoothstep(.45,.9,t); o=vec4(tone(c+s*.7),1.); }`;

  let total = 0;
  let main; let glass; let dome;
  try { main = compile(VERT, FRAG); glass = compile(SCREEN_V, SCREEN_F); dome = compile(SKY_V, SKY_F); } catch (error) { console.error(error); root.classList.remove('yuru'); return; }

  const upload = (b) => {
    total += (b.solid.length + b.floor.length + b.soft.length + b.moving.reduce((n, p) => n + p.ix.length, 0)) / 3;
    const parts = { solid: [0, b.solid.length], floor: [b.solid.length, b.floor.length], soft: [b.solid.length + b.floor.length, b.soft.length] };
    const all = b.solid.concat(b.floor, b.soft);
    parts.moving = b.moving.map((p) => { const range = [all.length, p.ix.length]; for (const i of p.ix) all.push(i); return { range, base: p.base, motion: p.motion }; });
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(all), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 3, 9], [4, 2, 12], [5, 1, 14]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, o * 4); });
    gl.bindVertexArray(null);
    return { vao, ...parts, count: b.v.length / STRIDE };
  };

  const texture = (w = 1, h = 1, data = null) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  };
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const picture = (source) => {
    const t = texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  };

  // --- Duraklar -------------------------------------------------------------
  // Her durak bir kamera duruşudur: yer, bakış, görüş açısı ve merceğin dikey kayması (dikeyler hep dik kalsın diye baş eğilmez).
  let W = 1; let H = 1; let stops = []; let plates = []; let track = []; let stages = [];
  const aim = (pos, target, x, y, fov) => {
    const f = 1 / Math.tan((fov * DEG) / 2);
    const [dx, dy, dz] = [0, 1, 2].map((i) => target[i] - pos[i]);
    const yaw = Math.atan2(-dx, -dz) + Math.atan((x * (W / H)) / f);
    const ahead = -(-Math.sin(yaw) * -dx + -Math.cos(yaw) * -dz) || 1; // hedefin kameradan uzaklığı, bakış yönünde
    return { pos, yaw, fov, lift: y - (f * dy) / Math.abs(ahead) };
  };
  const view = (c) => mul(RY(-c.yaw), T(-c.pos[0], -c.pos[1], -c.pos[2]));
  const lens = (c, w, h) => {
    const f = 1 / Math.tan((c.fov * DEG) / 2); const near = 0.12; const far = 140;
    return [f / (w / h), 0, 0, 0, 0, f, 0, 0, 0, -c.lift, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
  };

  function plan() {
    const tall = W / H < 0.95;
    const fov = tall ? 62 : clamp(50 * Math.max(1, 1.5 / (W / H)), 50, 64);
    stops = []; track = []; plates = [];
    const stop = (y, cam, els = [], extra = {}) => { stops.push({ y, cam }); for (const el of els) if (el) plates.push({ el, stop: stops.length - 1, ...extra }); };
    const topOf = (el) => el.getBoundingClientRect().top + scrollY;
    const pasaj = $('.pasaj'); const avlu = $('.avlu'); const son = $('.kapanis');
    const step = H * (tall ? 0.8 : 0.74); const climb = H * 0.86;
    if (pasaj) pasaj.style.height = `${Math.round(H * 2.95 + (shops.length - 1) * step)}px`;
    if (avlu) avlu.style.height = `${Math.round(H * 3.4 + (floors.length - 1) * climb)}px`;
    if (son) son.style.height = `${Math.round(H * 2.5)}px`;

    stop(0, { pos: [0, 1.62, 4.2], yaw: 0, fov, lift: tall ? 0.02 : -0.04 }, [$('.tabela')], { rise: 3.4, reach: 4.4, rods: true });
    plates.push({ el: $('.kapilar'), stop: 0, rise: -1.1, reach: 2.6 });
    if (pasaj) {
      const y0 = topOf(pasaj);
      stop(y0, { pos: [0, 1.62, 3.05], yaw: 0, fov, lift: tall ? 0.1 : 0.02 }, [$('.pano', pasaj)], { rise: 3.6, reach: 3.6, rods: true, hang: true });
      shops.forEach((s, i) => {
        const cam = tall
          ? aim([-s.side * 1.85, 1.62, s.z + 2.3], [s.side * (HALF + 0.5), 1.78, s.z + 0.66], 0, 0.27, 69)
          : aim([-s.side * 1.7, 1.62, s.z + 2.75], [s.side * HALF, 1.9, s.z + 0.2], s.side * 0.36, -0.02, fov);
        stop(y0 + H * 0.95 + i * step, cam, [$('.etiket', s.el)], { reach: tall ? 1.7 : 2.3, shop: i });
      });
      stop(y0 + pasaj.offsetHeight - H, { pos: [0, 1.62, END + 5.5], yaw: 0, fov, lift: 0 });
    }
    if (avlu && floors.length) {
      const y0 = topOf(avlu); const zc = END - 0.7;
      stop(y0 + H * 0.5, { pos: [0, 1.62, END + 3.2], yaw: 0, fov, lift: -0.02 }, [$('.pano', avlu)], { reach: 3.4, rise: 3, hang: true });
      floors.forEach((f, i) => {
        const x = tall ? 0 : i % 2 ? -1.2 : 1.2;
        const cam = aim([x, f.y + 1.75, zc], [0, f.y + 1.6, END - DEEP], tall ? 0 : 0.36, tall ? 0.44 : 0, tall ? 66 : fov);
        stop(y0 + H * 1.5 + i * climb, cam, [$('.etiket', f.el)], { reach: 3, floor: i });
      });
    }
    if (son) {
      const y0 = topOf(son); const room = son.offsetHeight - H;
      stop(y0, { pos: [-3, 9.5, FRONT + 25], yaw: -0.1, fov, lift: 0.1 });
      stop(y0 + room, aim([tall ? 0 : -2.2, 1.7, FRONT + (tall ? 25 : 16.5)], [0, 5.0, FRONT], tall ? 0 : 0.4, tall ? 0.42 : 0.12, fov), [$('.yaz', son)], { reach: 6, rise: -3 });
    }
    track = stops.map((s) => s.y);
    stages = $$('.sabit').map((el) => ({ el, top: topOf(el.parentElement), room: el.parentElement.offsetHeight - H }));
    for (const p of plates) {
      const stage = stages.find((s) => s.el.contains(p.el));
      p.stage = stage;
      p.el.style.transform = '';
      let [x, y] = [0, 0];
      for (let e = p.el; e && e !== stage.el; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
      Object.assign(p, { x, y, w: p.el.offsetWidth, h: p.el.offsetHeight });
    }
  }

  /** Kaydırma yerini durak sırasına çevirir; her durakta biraz beklenir, aradaki yol yumuşak geçilir. */
  const place = (y) => {
    let i = 0;
    while (i < track.length - 2 && y >= track[i + 1]) i++;
    if (track.length < 2) return 0;
    const t = clamp((y - track[i]) / Math.max(1, track[i + 1] - track[i]));
    return i + ease((t - 0.14) / 0.72);
  };
  const between = (s) => {
    const i = Math.min(stops.length - 1, Math.floor(s)); const j = Math.min(stops.length - 1, i + 1); const t = s - i;
    const [a, b] = [stops[i].cam, stops[j].cam];
    return { pos: a.pos.map((v, k) => mix(v, b.pos[k], t)), yaw: mix(a.yaw, b.yaw, t), fov: mix(a.fov, b.fov, t), lift: mix(a.lift, b.lift, t) };
  };

  // --- Levhalar: sayfa öğesini kameranın gördüğü yere koyan matris ------------
  function pin(p, cam, now, y) {
    const away = now - p.stop; const far = Math.abs(away);
    const st = p.el.style;
    const on = far < 0.62;
    if (p.on !== on) { p.on = on; p.el.classList.toggle('uzak', !on); if (!on) { st.transform = ''; st.opacity = ''; } }
    if (!on) return;
    const rest = stops[p.stop].cam; const D = p.reach;
    const f0 = H / 2 / Math.tan((rest.fov * DEG) / 2); const f = H / 2 / Math.tan((cam.fov * DEG) / 2); const k = D / f0;
    const ox = W / 2 - p.x; const oy = H / 2 - (rest.lift * H) / 2 - p.y;
    const back = chain(T(...rest.pos), RY(rest.yaw));
    const up = p.rise ? (p.hang ? p.rise * ease(far * 1.7) : p.rise * ease(far * 1.5)) : 0;
    const R = chain(view(cam), T(0, up, 0), back);
    const w0 = -R[2] * k; const w1 = R[6] * k; const w3 = -(-R[10] * D + R[14]);
    const dy = (-(cam.lift - rest.lift) * H) / 2;
    if (w3 < 0.35) { st.opacity = 0; return; }
    const m = [f * R[0] * k, -f * R[1] * k + dy * w0, 0, w0, -f * R[4] * k, f * R[5] * k + dy * w1, 0, w1, 0, 0, w3, 0, f * (-R[8] * D + R[12]), -f * (-R[9] * D + R[13]) + dy * w3, 0, w3].map((v) => +(v / w3).toFixed(6));
    const off = p.stage.top - y > 0 ? p.stage.top - y : Math.min(0, p.stage.top + p.stage.room - y);
    const flat = far < 0.0005 && !off;
    st.transformOrigin = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
    st.transform = flat ? '' : `translateY(${(-off).toFixed(1)}px) matrix3d(${m.join()})`;
    st.opacity = p.rods ? '' : clamp(2.4 - far * 4.4).toFixed(3);
    p.up = up;
  }

  // --- Çizim ----------------------------------------------------------------
  const world = {};
  let sheetTexture; let mirror; let hot = 0; let clock = 0;
  const fogIn = [...times(color.petrol, 0.75), 0.014]; const fogOut = [...lin('#2a3c5c'), 0.004]; const fogYard = [...times(color['petrol-acik'], 0.7), 0.008];
  const rods = { mesh: null, list: [] };

  function pools() {
    const w = Math.max(2, canvas.width >> 1); const h = Math.max(2, canvas.height >> 1);
    if (mirror?.w === w && mirror?.h === h) return;
    if (mirror) { gl.deleteTexture(mirror.t); gl.deleteRenderbuffer(mirror.z); gl.deleteFramebuffer(mirror.f); }
    const t = texture(w, h); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
    mirror = { t, z, f, w, h };
  }

  function paint(c, scene, now) {
    const { width, height } = canvas;
    const fog = scene === 'street' ? fogOut : fogIn.map((v, i) => mix(v, fogYard[i], clamp((END + 6 - c.pos[2]) / 6)));
    const list = scene === 'street' ? [world.street, world.hall, world.yard] : scene === 'yard' ? [world.yard] : [world.hall, world.yard];
    const VP = mul(lens(c, W, H), view(c));
    const low = c.pos[1] < (scene === 'street' ? 60 : 3.6);
    const pass = (flip) => {
      gl.clearColor(...fog.slice(0, 3).map((v) => v ** (1 / 2.2)), 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (scene === 'street') {
        gl.useProgram(dome.p); gl.depthMask(false);
        gl.uniform3fv(dome.at.uTop, lin('#123a63')); gl.uniform3fv(dome.at.uLow, lin('#ef8f63')); gl.uniform4f(dome.at.uLens, flip * (1 / Math.tan((c.fov * DEG) / 2)), c.lift, W / H, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);
      }
      gl.useProgram(main.p);
      gl.uniformMatrix4fv(main.at.uV, false, VP); gl.uniform1f(main.at.uMirror, flip); gl.uniform3fv(main.at.uEye, [c.pos[0], c.pos[1] * flip, c.pos[2]]); gl.uniform4fv(main.at.uFog, fog);
      gl.uniform1f(main.at.uTime, now); gl.uniform1f(main.at.uHot, hot); gl.uniform2f(main.at.uSize, width, height); gl.uniform3fv(main.at.uDark, color['petrol-acik']);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sheetTexture); gl.uniform1i(main.at.uSheet, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, flip < 0 ? sheetTexture : mirror.t); gl.uniform1i(main.at.uGlass, 1);
      for (const mesh of list) {
        if (!mesh) continue;
        gl.bindVertexArray(mesh.vao);
        gl.uniformMatrix4fv(main.at.uM, false, I());
        gl.drawElements(gl.TRIANGLES, mesh.solid[1], gl.UNSIGNED_INT, 0);
        if (flip > 0) gl.drawElements(gl.TRIANGLES, mesh.floor[1], gl.UNSIGNED_INT, mesh.floor[0] * 4);
        for (const part of mesh.moving) {
          if (Math.abs(part.base[14] - c.pos[2]) > 24 || Math.abs(part.base[13] - c.pos[1]) > 9) continue;
          gl.uniformMatrix4fv(main.at.uM, false, mul(part.base, part.motion(now))); gl.drawElements(gl.TRIANGLES, part.range[1], gl.UNSIGNED_INT, part.range[0] * 4);
        }
      }
      if (scene !== 'yard' && world.hall) {
        gl.useProgram(glass.p); gl.bindVertexArray(null);
        gl.uniformMatrix4fv(glass.at.uV, false, VP); gl.uniform1f(glass.at.uMirror, flip); gl.uniform3fv(glass.at.uEye, [c.pos[0], c.pos[1] * flip, c.pos[2]]); gl.uniform4fv(glass.at.uFog, fog); gl.uniform1i(glass.at.uImage, 0); gl.activeTexture(gl.TEXTURE0);
        for (const s of screens) {
          const back = Math.cos(s.turn * Math.PI) < 0; const img = s.tex[s.face[back ? 1 : 0]];
          gl.uniformMatrix4fv(glass.at.uM, false, chain(s.m, RX(s.turn * Math.PI), S(s.w, s.h, 1)));
          gl.uniform1f(glass.at.uHave, img?.t ? 1 : 0); gl.uniform1f(glass.at.uFlip, back ? 1 : 0); gl.uniform3fv(glass.at.uTint, blend(s.shop.tint, C.white, 0.75));
          gl.bindTexture(gl.TEXTURE_2D, img?.t || sheetTexture); gl.uniform4fv(glass.at.uCrop, img?.crop || [1, 1, 0, 0]);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
      if (flip > 0) {
        gl.useProgram(main.p);
        if (rods.list.length) { gl.bindVertexArray(rods.mesh.vao); for (const m of rods.list) { gl.uniformMatrix4fv(main.at.uM, false, m); gl.drawElements(gl.TRIANGLES, rods.mesh.solid[1], gl.UNSIGNED_INT, 0); } }
        gl.enable(gl.BLEND); gl.depthMask(false); gl.uniformMatrix4fv(main.at.uM, false, I());
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sheetTexture);
        for (const mesh of list) if (mesh) { gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.soft[1], gl.UNSIGNED_INT, mesh.soft[0] * 4); }
        gl.disable(gl.BLEND); gl.depthMask(true);
      }
    };
    if (low) {
      pools();
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.f); gl.viewport(0, 0, mirror.w, mirror.h);
      pass(-1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mirror.t); gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.viewport(0, 0, width, height);
    pass(1);
  }

  // Görüntüler yaklaştıkça yüklenir
  function feed(s) {
    s.shop.images.forEach((src, i) => {
      if (s.tex[i] || !s.face.includes(i)) return; // yalnız panonun iki yüzündekiler
      const slot = s.tex[i] = {};
      const img = new Image();
      img.src = src;
      img.decode().then(() => {
        const ratio = img.naturalWidth / img.naturalHeight; const want = s.w / s.h;
        slot.crop = ratio > want ? [want / ratio, 1, 0, 0] : [1, ratio / want, 0, 0];
        slot.t = picture(img);
        wake();
      }).catch(() => {}); // görüntü gelmezse pano dükkânın renginde kalır
    });
  }

  // --- Döngü ----------------------------------------------------------------
  const hand = { x: 0, y: 0, tx: 0, ty: 0 };
  let s = 0; let ready = false; let running = false; let last = 0; let ratio = 1; let slow = 0; let front = -1; let awake = 0;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const inView = () => stages.some((g) => scrollY > g.top - H && scrollY < g.top + g.room + H);

  function frame(at) {
    if (!running) return;
    if (document.hidden || !inView()) { running = false; return; }
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (at - last) / 1000 || 0.016);
    const quiet = at - awake > 1500;
    if (quiet && dt < 0.03) return; // kimse kıpırdamıyorsa saniyede 30 kare yeter
    last = at; clock += dt;
    const y = clamp(scrollY, 0, root.scrollHeight - H);
    const goal = place(y);
    s = Math.abs(goal - s) > 2.5 ? goal : s + (goal - s) * (1 - Math.exp(-dt * 9));
    if (Math.abs(goal - s) < 0.0004) s = goal;
    hand.x += (hand.tx - hand.x) * (1 - Math.exp(-dt * 4)); hand.y += (hand.ty - hand.y) * (1 - Math.exp(-dt * 4));
    gaze.x = hand.x; gaze.y = hand.y;
    const base = between(s);
    draw(base, y);
    // Yavaş ekran kartında çözünürlük kendiliğinden düşer
    if (quiet) return;
    slow = dt > 0.026 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24 && ratio > 0.8 && !coarse) { ratio = Math.max(0.75, ratio * 0.8); slow = 0; size(); }
  }

  function draw(base, y) {
    rods.list = [];
    for (const p of plates) {
      pin(p, base, s, y);
      if (!p.on || !p.rods) continue;
      const rest = stops[p.stop].cam; const k = p.reach / (H / 2 / Math.tan((rest.fov * DEG) / 2));
      const m = chain(T(...rest.pos), RY(rest.yaw)); const cy = H / 2 - (rest.lift * H) / 2;
      for (const side of [0.2, 0.8]) { const q = point(m, [(p.x + p.w * side - W / 2) * k, (cy - p.y) * k, -p.reach - 0.02]); const foot = q[1] + (p.up || 0) - 0.05; if (foot < 4.8) rods.list.push(chain(T(q[0], foot, q[2]), S(1, 4.85 - foot, 1))); }
    }
    const street = stops.length > 1 && s > stops.length - 2.001 && $('.kapanis') && y > track[track.length - 2] - H;
    const scene = street ? 'street' : world.yard && base.pos[2] < END ? 'yard' : 'hall'; // kemerden geçince koridor arkada kalır
    const view_ = { ...base, pos: [base.pos[0] + hand.x * 0.1, base.pos[1] - hand.y * 0.05, base.pos[2]], yaw: base.yaw - hand.x * 0.022 };
    if (hot && s < 0.4) { const h = shops[hot - 1]; view_.yaw -= h.side * 0.05; }
    for (const g of screens) {
      const d = Math.abs(g.shop.z - view_.pos[2]);
      if (scene === 'hall' ? d < 9 : false) feed(g);
      g.turn += (g.on - g.turn) * 0.14;
    }
    paint(view_, scene, clock);
    shutter(y);
    const now = plates.find((p) => p.shop !== undefined && Math.abs(s - p.stop) < 0.5)?.shop ?? -1;
    if (now !== front) { front = now; guide(); }
  }
  const wake = () => { if (!ready || !walk) return; awake = performance.now(); if (!running && !document.hidden && inView()) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

  // Dükkândan dükkâna geçmek için küçük levha
  let sign;
  function signpost() {
    const stage = $('.pasaj .sabit');
    if (!stage || shops.length < 2) return;
    const arrow = '<svg class="icon" aria-hidden="true"><use href="#i-chevron"></use></svg>';
    sign = Object.assign(document.createElement('nav'), { className: 'gezinti', innerHTML: `<button type="button" aria-label="Önceki dükkân">${arrow}</button><p></p><button type="button" aria-label="Sonraki dükkân">${arrow}</button>` });
    sign.setAttribute('aria-label', 'Dükkânlar arasında');
    sign.dataset.kapali = '';
    const [back, next] = $$('button', sign);
    back.addEventListener('click', () => { const i = Math.max(0, front); go(i ? stops[shopStop(i - 1).stop].y : target('#projeler')); });
    next.addEventListener('click', () => { const i = front + 1; go(i < shops.length ? stops[shopStop(i).stop].y : target($('#hizmetler') ? '#hizmetler' : '#iletisim')); });
    stage.append(sign);
  }
  function guide() {
    if (!sign) return;
    sign.toggleAttribute('data-kapali', front < 0);
    if (front >= 0) $('p', sign).textContent = `${front + 1} / ${shops.length}`;
  }

  // Kepenkler: düz bölümlere geçerken iner, avluya ve sokağa çıkarken kalkar
  const shutters = [];
  function shutter(y) {
    for (const k of shutters) {
      const t = k.open ? 1 - clamp((y - k.stage.top) / (H * 0.55)) : clamp((y - (k.stage.top + k.stage.room - H * 0.6)) / (H * 0.6));
      const v = k.open ? t * t : ease(t);
      if (Math.abs(v - k.v) < 0.0005) continue;
      k.v = v; k.el.style.visibility = v ? '' : 'hidden'; k.el.style.transform = `translateY(${((v - 1) * 101).toFixed(2)}%)`;
    }
  }

  function size() {
    W = root.clientWidth; H = innerHeight;
    if (!walk) { const box = $('.sabit', hero).getBoundingClientRect(); W = box.width; H = box.height; }
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    if (walk) canvas.style.height = `${H}px`;
  }
  function resize() {
    root.style.setProperty('--ekran', `${innerHeight}px`);
    size();
    if (!walk) { still_(); return; }
    plan();
    for (const k of shutters) { k.stage = stages.find((g) => g.el === k.el.parentElement); k.v = -1; }
    s = place(scrollY);
    if (ready) { draw(between(s), scrollY); wake(); }
  }
  /** Hareket kapalıysa: açılışın arkasında tek, durağan bir kare. */
  function still_() { if (!ready) return; const tall = W / H < 0.95; paint({ pos: [0, 1.62, 4.2], yaw: 0, fov: tall ? 62 : 50, lift: -0.04 }, 'hall', 1.2); }

  // --- Dışarıdan kullanılanlar ------------------------------------------------
  const shopStop = (i) => plates.find((p) => p.shop === i);
  const jump = (y) => scrollTo({ top: y, behavior: 'instant' });
  /** Uzağa gidilecekse kepenk iner, yer değişir, kepenk kalkar: kilometrelerce kaydırma izletilmez. */
  let gate;
  function go(y, after) {
    if (Math.abs(y - scrollY) < H * 1.3) { scrollTo({ top: y, behavior: 'smooth' }); after?.(); return; }
    gate ??= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'kepenk gecis' }));
    const close = gate.animate([{ transform: 'translateY(-101%)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
    close.onfinish = () => { jump(y); s = place(y); wake(); after?.(); gate.animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }], { duration: 520, delay: 90, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' }); };
  }
  /** Bağlantının gösterdiği yer: dükkân, kat ya da bölüm. */
  function target(hash) {
    if (hash === '' || hash === '#') return 0;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!el) return null;
    const i = shops.findIndex((x) => x.el.contains(el)); const f = floors.findIndex((x) => x.el === el);
    if (i >= 0) return stops[shopStop(i).stop].y;
    if (f >= 0) return stops[plates.find((p) => p.floor === f).stop].y;
    const top = el.getBoundingClientRect().top + scrollY;
    if (el.classList.contains('avlu')) return top + H * 0.75;
    if (el.classList.contains('kapanis')) return root.scrollHeight - innerHeight;
    return top;
  }
  window.pasaj = {
    walk,
    /** Aranan işe uyan dükkânın tabelası yanar. */
    light(id) { const el = id && document.getElementById(id); hot = el ? shops.findIndex((x) => x.el.contains(el)) + 1 : 0; if (walk) wake(); else still_(); },
    go(hash, after) { const y = walk ? target(hash) : null; if (y === null) return false; go(y, after); return true; },
    durak: (i) => stops[i]?.y ?? 0,
    get olcu() { return { ucgen: total, ratio, en: canvas.width, boy: canvas.height, raf: shelves.at(-1) }; },
    /** Dükkânın panosu döner, arka yüzünden istenen programın görüntüsü çıkar. */
    show(el, src) {
      const g = screens.find((x) => x.shop.el.contains(el));
      const i = g ? g.shop.images.findIndex((x) => x.endsWith(`/${src}`)) : -1;
      if (i < 0 || g.face[g.on] === i) return;
      g.on = 1 - g.on; g.face[g.on] = i; feed(g); wake();
    },
  };

  function listen() {
    addEventListener('scroll', wake, { passive: true });
    document.addEventListener('visibilitychange', wake);
    let width = innerWidth; let height = innerHeight;
    addEventListener('resize', () => { if (innerWidth === width && coarse && Math.abs(innerHeight - height) < 140) return; width = innerWidth; height = innerHeight; ratio = scale(); resize(); }); // telefonda adres çubuğu gizlenince sahne sıçramasın
    if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { hand.tx = (e.clientX / innerWidth) * 2 - 1; hand.ty = (e.clientY / innerHeight) * 2 - 1; wake(); }, { passive: true });
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      const hash = a.getAttribute('href'); const y = target(hash);
      if (y === null) return;
      e.preventDefault();
      history.pushState(null, '', hash === '#' ? location.pathname : hash);
      const el = document.getElementById(hash.slice(1));
      go(y, () => { const h = el && ((el.matches('.mal') && $('.mal-ad', el)) || $('h3 a', el) || el.querySelector('h3, h2')); if (h) { if (!h.matches('a')) h.tabIndex = -1; h.focus({ preventScroll: true }); } });
    });
    addEventListener('popstate', () => { const y = target(location.hash); if (y !== null) { jump(y); s = place(y); wake(); } });
    // Klavyeyle gelen odak, görünmeyen bir levhadaysa oraya yürünür
    document.addEventListener('focusin', (e) => {
      const p = plates.find((x) => x.el.contains(e.target));
      if (!p || Math.abs(place(scrollY) - p.stop) < 0.3) return;
      const y = p.floor === undefined && p.stop === 0 ? 0 : stops[p.stop].y;
      jump(y); s = place(y); wake();
    });
    canvasClick();
    // Raftaki programın üstüne gelince panoda onun görüntüsü çıkar
    for (const row of $$('.dukkan [data-gorsel]')) for (const when of ['pointerenter', 'focusin']) row.addEventListener(when, () => window.pasaj.show(row, row.dataset.gorsel));
  }
  // Vitrine tıklayan programın sayfasına gider
  function canvasClick() {
    const stage = $('.pasaj .sabit');
    stage?.addEventListener('click', (e) => {
      if (e.target.closest('.etiket, .pano, nav, a, button') || front < 0) return;
      const left = shops[front].side < 0;
      if (W / H < 0.95 ? e.clientY < H * 0.55 : left ? e.clientX < W * 0.6 : e.clientX > W * 0.4) $('.mal-ad, h3 a', shops[front].el).click();
    });
  }

  const scale = () => Math.min(devicePixelRatio || 1, coarse ? 1.6 : 1.75) * (W * H > 2.6e6 && !coarse ? 0.85 : 1);

  async function start() {
    if (walk) {
      document.body.prepend(canvas);
      for (const [q, open_] of [['.pasaj', false], ['.avlu', true], ['.avlu', false], ['.kapanis', true]]) {
        const stage = $(`${q} .sabit`);
        if (!stage) continue;
        const el = Object.assign(document.createElement('div'), { className: `kepenk ${open_ ? 'kalkan' : 'inen'}` });
        el.setAttribute('aria-hidden', 'true');
        stage.append(el);
        shutters.push({ el, open: open_, v: -1 });
      }
    } else $('.sabit', hero).prepend(canvas);
    if (walk) signpost();
    size(); ratio = scale(); resize();
    document.body.classList.add('kurulu');
    await Promise.race([Promise.all([document.fonts.load('800 60px "Baloo 2"', 'Ağİış'), document.fonts.ready]), new Promise((done) => { setTimeout(done, 2500); })]).catch(() => {});
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const hall = await hallway();
    const pole = new Mesh(); pole.zone = { low: [0.5, 0.5, 0.5], high: [0.7, 0.7, 0.7], lights: [] }; pole.cyl(0, 0, 0, 0.022, 1, C.gold, { mat: METAL, seg: 10 });
    rods.mesh = upload(pole);
    world.hall = upload(hall);
    sheetTexture = picture(sheet);
    ready = true;
    resize();
    for (const g of screens.slice(0, 4)) feed(g);
    requestAnimationFrame(() => canvas.classList.add('hazir'));
    if (!walk) { addEventListener('resize', resize); setTimeout(still_, 900); setTimeout(still_, 2500); return; }
    listen();
    if (location.hash) { const y = target(location.hash); if (y !== null) { jump(y); s = place(y); } }
    wake();
    // Avlu ve sokak ilk kareden sonra kurulur
    await new Promise((done) => { (window.requestIdleCallback || setTimeout)(done, { timeout: 1500 }); });
    const [yard, road] = [await courtyard(), await street()];
    await breathe();
    gl.deleteTexture(sheetTexture);
    sheetTexture = picture(sheet);
    world.yard = upload(yard);
    await breathe();
    world.street = upload(road);
    wake();
  }
  canvas.addEventListener('webglcontextlost', () => { root.classList.remove('yuru'); location.reload(); });
  start();
})();
