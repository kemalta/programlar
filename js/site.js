// Site JavaScript olmadan da okunur ve kullanılır; burası şifreli indirmeyi, kopyalamayı, açılıştaki iş seçimini ve ana sayfanın hareketini ekler.
(() => {
  const status = document.querySelector('[data-status]');
  const say = (text) => { status.textContent = ''; setTimeout(() => { status.textContent = text; }, 50); };

  for (const button of document.querySelectorAll('[data-copy]')) {
    button.hidden = false;
    const code = button.parentElement.querySelector('code');
    let timer;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.dataset.state = 'done';
        say('Komut kopyalandı.');
        clearTimeout(timer);
        timer = setTimeout(() => { delete button.dataset.state; }, 2000);
      } catch {
        // Pano izni yoksa metni seç: kullanıcı kendi kısayoluyla kopyalar.
        const range = document.createRange();
        range.selectNodeContents(code);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        say('Pano erişimi kapalı. Komut seçildi, kısayolla kopyala.');
      }
    });
  }

  // İndirmeler şifreli dosyadır (biçimi: araclar/kilit.py). Şifre hiçbir yere gönderilmez, dosya burada açılır.
  const locked = [...document.querySelectorAll('[data-kilit]')];
  if (locked.length) setUpLocks();

  async function openLocked(url, password, signal, onProgress) {
    const HEAD = 92;
    const mark = new TextEncoder().encode('KLT1');
    const answer = await fetch(url, { signal, cache: 'no-cache' });
    if (!answer.ok) throw new Error('indirilemedi');
    const total = Number(answer.headers.get('content-length')) || 0;
    const reader = answer.body.getReader();
    const chunks = [];
    let got = 0;
    let contentKey = null;
    let head = new Uint8Array(0);
    const open = (key, iv, data) => crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: mark }, key, data);
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      if (!contentKey && got >= HEAD) {
        head = new Uint8Array(await new Blob(chunks).slice(0, HEAD).arrayBuffer());
        if (mark.some((b, i) => head[i] !== b)) { reader.cancel(); throw new Error('bozuk'); }
        const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
        const boxKey = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: head.slice(4, 20), iterations: 600000 }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        let inner;
        try { inner = await open(boxKey, head.slice(20, 32), head.slice(32, 80)); } catch { reader.cancel(); throw new Error('sifre'); }
        contentKey = await crypto.subtle.importKey('raw', inner, 'AES-GCM', false, ['decrypt']);
      }
      if (contentKey && total) onProgress(Math.min(100, Math.floor((got / total) * 100)));
    }
    if (!contentKey) throw new Error('bozuk');
    try { return await open(contentKey, head.slice(80, HEAD), await new Blob(chunks).slice(HEAD).arrayBuffer()); } catch { throw new Error('bozuk'); }
  }

  function setUpLocks() {
    const dialog = document.createElement('dialog');
    dialog.className = 'lock';
    dialog.setAttribute('aria-labelledby', 'kilit-baslik');
    dialog.innerHTML = `<form novalidate>
<h2 id="kilit-baslik"></h2>
<label for="kilit-sifre">İndirme şifresi</label>
<input id="kilit-sifre" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="80" aria-describedby="kilit-durum">
<p class="lock-status" id="kilit-durum" role="status"></p>
<div class="lock-actions"><button class="btn btn-primary" type="submit">İndir</button><button class="btn" type="button">Vazgeç</button></div>
<p><a class="text-link">Şifren yoksa bana yaz</a></p>
</form>`;
    document.body.append(dialog);
    const [form, title, input, status, submit, cancel, mail] = ['form', 'h2', 'input', '.lock-status', '[type=submit]', '[type=button]', 'a'].map((q) => dialog.querySelector(q));
    let target = null;
    let work = null;
    const tell = (text, bad = false) => {
      status.textContent = text;
      status.classList.toggle('bad', bad);
      input.setAttribute('aria-invalid', String(bad));
    };
    const busy = (on) => { submit.disabled = on; input.readOnly = on; };
    for (const link of locked) {
      link.setAttribute('role', 'button');
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('keydown', (event) => { if (event.key === ' ') { event.preventDefault(); link.click(); } });
      link.addEventListener('click', (event) => {
        event.preventDefault();
        target = link;
        title.textContent = link.dataset.ad;
        mail.href = link.getAttribute('href');
        input.value = '';
        tell('');
        busy(false);
        dialog.showModal();
        input.focus();
      });
    }
    cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { work?.abort(); work = null; input.value = ''; });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (work) return;
      const password = input.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      if (!password) { tell('Şifreyi yaz.', true); input.focus(); return; }
      if (!window.crypto?.subtle) { tell('Tarayıcın dosyayı burada açamıyor. Siteye https:// ile başlayan adresten gir.', true); return; }
      const mine = work = new AbortController();
      const link = target;
      busy(true);
      tell('Şifre denetleniyor.');
      let step = -1;
      try {
        const data = await openLocked(link.dataset.kilit, password, mine.signal, (percent) => {
          if (Math.floor(percent / 10) === step || mine.signal.aborted) return; // ekran okuyucu her yüzdeyi okumasın
          step = Math.floor(percent / 10);
          tell(percent < 100 ? `İndiriliyor: %${step * 10}` : 'Dosya açılıyor.');
        });
        if (mine.signal.aborted) return;
        const address = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
        const save = document.createElement('a');
        save.href = address;
        save.download = link.dataset.dosya;
        dialog.append(save);
        save.click();
        save.remove();
        setTimeout(() => URL.revokeObjectURL(address), 60000);
        dialog.close();
        say(`${link.dataset.dosya} indirildi.`);
      } catch (error) {
        if (mine.signal.aborted) return;
        work = null;
        busy(false);
        tell({ sifre: 'Bu şifre bu programı açmıyor. Kontrol edip yeniden dene.', bozuk: 'Dosya eksik ya da bozuk geldi. Yeniden dene.' }[error.message] || 'Dosya indirilemedi. Bağlantını kontrol edip yeniden dene.', true);
        input.focus();
        input.select();
      }
    });
  }

  // Hareket: ilk açılışta işletim sisteminin ayarına uyar, ziyaretçi düğmeyle değiştirebilir.
  const saved = (() => { try { return localStorage.getItem('hareket'); } catch { return null; } })();
  const still = saved ? saved === 'kapali' : matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add(still ? 'still' : 'motion');
  if (document.querySelector('[data-secici]')) addMotionButton();

  function addMotionButton() {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'motion-button';
    button.textContent = still ? 'Hareketi aç' : 'Hareketi kapat';
    button.addEventListener('click', () => {
      try { localStorage.setItem('hareket', still ? 'acik' : 'kapali'); } catch { say('Tarayıcı bu seçimi kaydetmeye izin vermiyor.'); return; }
      location.reload();
    });
    item.append(button);
    document.querySelector('.nav ul').append(item);
  }

  // Telefonda menü açılır listedir: bir bağlantıya dokununca kapanır
  const menu = document.getElementById('menu');
  menu?.addEventListener('click', (event) => { if (event.target.closest('a')) menu.hidePopover?.(); });

  // Telefonda uzun teknoloji dizini kısa başlar
  const tools = document.querySelector('.tools');
  if (tools && tools.children.length > 8) {
    tools.classList.add('short');
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'btn tools-more';
    more.textContent = `${tools.children.length} teknolojinin tümünü göster`;
    more.addEventListener('click', () => {
      tools.classList.remove('short');
      more.remove();
      tools.children[8].querySelector('a')?.focus({ preventScroll: true });
    });
    tools.after(more);
  }

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  let restack = () => {};
  let wake = () => {};
  let route = () => {};

  // Açılıştaki işler: betik yoksa her biri programın sayfasına giden bağlantıdır.
  const picker = document.querySelector('[data-secici]');
  if (picker) setUpPicker();
  setUpTraces();
  setUpDiagrams();
  if (!still) setUpDepth();

  function setUpPicker() {
    const jobs = [...picker.querySelectorAll('[data-is]')];
    const list = picker.querySelector('ul');
    const paneOf = (job) => document.getElementById(job.dataset.is);
    const choose = (chosen, focus) => {
      for (const job of jobs) {
        const on = job === chosen;
        job.setAttribute('aria-selected', String(on));
        job.tabIndex = on ? 0 : -1;
        paneOf(job).classList.toggle('on', on);
      }
      restack(jobs.indexOf(chosen));
      route(jobs.indexOf(chosen));
      if (focus) chosen.focus();
      const shift = chosen.getBoundingClientRect().left - list.getBoundingClientRect().left; // telefonda yana kayan listede seçilen iş görünsün
      if (list.scrollWidth > list.clientWidth && (shift < 0 || shift + chosen.offsetWidth > list.clientWidth)) list.scrollLeft += shift - 16;
    };
    list.setAttribute('role', 'tablist');
    const wide = matchMedia('(min-width: 60rem)');
    const turn = () => list.setAttribute('aria-orientation', wide.matches ? 'vertical' : 'horizontal');
    turn();
    wide.addEventListener('change', turn);
    for (const job of jobs) {
      job.parentElement.setAttribute('role', 'presentation');
      job.setAttribute('role', 'tab');
      job.setAttribute('aria-controls', job.dataset.is);
      paneOf(job).setAttribute('role', 'tabpanel');
      paneOf(job).setAttribute('aria-labelledby', job.id);
    }
    choose(jobs[0]);
    picker.addEventListener('sec', (event) => { const job = jobs[event.detail]; if (job && job.getAttribute('aria-selected') !== 'true') choose(job); });
    list.addEventListener('click', (event) => {
      const job = event.target.closest('[data-is]');
      if (!job || event.ctrlKey || event.metaKey || event.shiftKey) return; // yeni sekmede açma çalışmaya devam etsin
      event.preventDefault();
      choose(job);
    });
    list.addEventListener('keydown', (event) => {
      const i = jobs.indexOf(event.target);
      if (i < 0) return;
      const next = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: jobs.length - 1, ' ': i }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      choose(jobs[(next + jobs.length) % jobs.length], true);
    });
    for (const job of jobs) paneOf(job).addEventListener('click', (event) => {
      if (event.target.closest('.slab') && job.getAttribute('aria-selected') !== 'true') choose(job);
    });
  }

  // Şemalar yalnızca görünürken çalışır; katman yığını okunan hizmeti öne çıkarır.
  function setUpDiagrams() {
    const figures = document.querySelectorAll('.sema');
    if (!still && figures.length) {
      const seen = new IntersectionObserver((list) => { for (const x of list) x.target.classList.toggle('run', x.isIntersecting && !x.target.classList.contains('live')); }, { threshold: 0.35 });
      for (const f of figures) seen.observe(f);
    }
    const layers = [...document.querySelectorAll('.layer')];
    const plates = [...document.querySelectorAll('.plate')];
    if (!layers.length) return;
    const light = (n) => plates.forEach((p, i) => p.classList.toggle('on', i === n));
    const reading = new IntersectionObserver((list) => {
      for (const x of list) if (x.isIntersecting) light(layers.indexOf(x.target));
    }, { rootMargin: '-50% 0px -50% 0px' }); // ekranın ortasından geçen katman
    for (const l of layers) reading.observe(l);
    light(0);
  }

  // Açılıştaki devre yolları: her işten çıkan yol programın penceresine girer, sinyal seçilen işin yolundan akar.
  function setUpTraces() {
    const stage = document.querySelector('.open');
    const panes = document.querySelector('.panes');
    if (!stage || !panes) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'traces';
    canvas.setAttribute('aria-hidden', 'true');
    stage.prepend(canvas);
    const pen = canvas.getContext('2d');
    const jobs = [...picker.querySelectorAll('[data-is]')];
    const token = (name) => getComputedStyle(stage).getPropertyValue(name).trim();
    const dim = token('--color-line');
    const base = token('--color-trace');
    const gold = token('--color-label');
    const wide = matchMedia('(min-width: 60rem)');
    let paths = [];
    let on = 0;
    let since = 0;
    let visible = true;
    let running = false;
    let drawn = 0;
    let hot = -1; // imlecin üstünde durduğu iş
    let hand = null; // imlecin ekrandaki yeri
    let waves = [];
    const GRID = 26;

    // Köşeleri 45° kırılan yol; toplam uzunluğu ile birlikte
    const measure = (points) => {
      let length = 0;
      const steps = points.map((p, i) => { if (i) length += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]); return [...p, length]; });
      return { steps, length };
    };
    const layout = () => {
      const box = stage.getBoundingClientRect();
      const scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * scale);
      canvas.height = Math.round(box.height * scale);
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      const pane = panes.getBoundingClientRect();
      const slab = panes.querySelector('.slab');
      const px = pane.left - box.left;
      const py = pane.top - box.top;
      const ph = slab ? slab.offsetHeight : pane.height;
      const right = box.width;
      paths = jobs.map((job, i) => {
        const j = job.getBoundingClientRect();
        const lane = (i - (jobs.length - 1) / 2) * 13;
        const out = wide.matches ? (i < jobs.length / 2 ? py - 30 - (jobs.length / 2 - i) * 15 : py + ph + 34 + (i - jobs.length / 2) * 15) : 0;
        if (!wide.matches) { // telefonda yazının arkasından geçmez: yollar pencerenin altından çıkıp açılır
          const x = px + pane.width / 2 + lane;
          const end = px + (pane.width * (i + 0.5)) / jobs.length;
          const y = py + pane.height;
          return measure([[x, y - ph * 0.7], [x, y + 6], [end, y + 6 + Math.min(Math.abs(end - x), 40)], [end, box.height]]);
        }
        const x0 = j.right - box.left;
        const y0 = j.top - box.top + j.height / 2;
        const yb = py + ph * 0.5 + lane;
        const turn = x0 + 14 + Math.abs(i - (jobs.length - 1) / 2) * 6;
        const reach = Math.min(Math.abs(yb - y0), 56); // araya sığmayan dikey yol 45°lik iki kırıkla geçilir
        const dir = Math.sign(yb - y0) || 1;
        const mid = [[turn, y0], [turn + reach / 2, y0 + (dir * reach) / 2], [turn + reach / 2, yb - (dir * reach) / 2], [turn + reach, yb]];
        const inside = px + pane.width * 0.45 + lane;
        const side = Math.abs(out - yb);
        return measure([[x0, y0], ...mid, [inside, yb], [inside + side * 0.25, yb + (out - yb) * 0.25], [inside + side * 0.25, yb + (out - yb) * 0.6], [inside + side * 0.65, out], [right, out]]);
      });
      draw(performance.now());
    };
    const trace = (path, from, to) => {
      pen.beginPath();
      let started = false;
      for (let i = 1; i < path.steps.length; i++) {
        const [x1, y1, a] = path.steps[i - 1];
        const [x2, y2, b] = path.steps[i];
        if (b < from || a > to || b === a) continue;
        const at = (d) => [x1 + ((x2 - x1) * (d - a)) / (b - a), y1 + ((y2 - y1) * (d - a)) / (b - a)];
        if (!started) { pen.moveTo(...at(Math.max(a, from))); started = true; }
        pen.lineTo(...at(Math.min(b, to)));
      }
      pen.stroke();
    };
    const draw = (now) => {
      pen.clearRect(0, 0, canvas.width, canvas.height);
      if (!still) touch(now);
      pen.lineWidth = 2;
      pen.lineJoin = 'round';
      paths.forEach((p, i) => {
        pen.strokeStyle = i === hot ? gold : i === on ? base : dim;
        trace(p, 0, p.length);
        pen.fillStyle = i === on ? gold : base;
        pen.beginPath();
        pen.arc(p.steps[0][0], p.steps[0][1], 4, 0, 7);
        pen.fill();
      });
      const p = paths[on];
      if (!p) return;
      pen.strokeStyle = gold;
      if (still) { trace(p, 0, p.length); return; }
      const speed = 0.62; // piksel / ms
      const gap = Math.max(520, p.length / 2);
      const run = (now - since) * speed;
      pen.lineWidth = 3;
      for (let k = 0; k * gap < p.length + gap; k++) {
        const head = (run % gap) + k * gap;
        if (head > run) break; // ilk sinyal yola yeni çıktı
        for (let t = 0; t < 4; t++) { // kuyruğu sönen sinyal
          pen.globalAlpha = 1 - t * 0.24;
          trace(p, Math.max(0, head - (t + 1) * 34), Math.max(0, Math.min(p.length, head - t * 34)));
        }
        pen.globalAlpha = 1;
      }
    };
    // Lehim noktaları: imlecin çevresinde yanar, dokununca halka hâlinde dışarı yayılır
    const touch = (now) => {
      waves = waves.filter((w) => now - w.at < w.life);
      if (!hand && !waves.length) return;
      const box = canvas.getBoundingClientRect();
      const lit = [];
      if (hand) lit.push({ x: hand.x - box.left, y: hand.y - box.top, reach: 150, power: (d) => (1 - d / 150) * 0.9 });
      for (const w of waves) {
        const age = (now - w.at) / w.life;
        const ring = w.size * (1 - (1 - age) ** 2);
        lit.push({ x: w.x - box.left, y: w.y - box.top, reach: ring + 40, power: (d) => Math.max(0, 1 - Math.abs(d - ring) / 40) * (1 - age) });
      }
      pen.fillStyle = gold;
      for (const l of lit) {
        for (let x = Math.max(0, Math.ceil((l.x - l.reach) / GRID)) * GRID; x < Math.min(box.width, l.x + l.reach); x += GRID) {
          for (let y = Math.max(0, Math.ceil((l.y - l.reach) / GRID)) * GRID; y < Math.min(box.height, l.y + l.reach); y += GRID) {
            const d = Math.hypot(x - l.x, y - l.y);
            const p = d < l.reach ? l.power(d) : 0;
            if (p < 0.04) continue;
            pen.globalAlpha = Math.min(1, p) * 0.75;
            pen.beginPath();
            pen.arc(x, y, 1.2 + p * 1.6, 0, 7);
            pen.fill();
          }
        }
      }
      pen.globalAlpha = 1;
    };
    const loop = (now) => {
      if (!visible || document.hidden) { running = false; return; }
      if (!wide.matches) { // telefon: yollar ekranda değilse dur, ekrandaysa saniyede 30 kare yeter
        if (!waves.length && panes.getBoundingClientRect().bottom > innerHeight + 40) { running = false; draw(now); return; }
        if (now - drawn < 30) { requestAnimationFrame(loop); return; }
        drawn = now;
      }
      draw(now);
      requestAnimationFrame(loop);
    };
    const start = () => { if (!still && !running && visible && !document.hidden) { running = true; requestAnimationFrame(loop); } };
    route = (n) => { on = n; since = performance.now(); if (still) draw(since); };
    route(Math.max(0, jobs.findIndex((j) => j.getAttribute('aria-selected') === 'true')));
    const wave = (x, y, small) => { if (!still) waves = [...waves.slice(-5), { x, y, at: performance.now(), life: small ? 700 : 1300, size: small ? 170 : 620 }]; start(); };
    stage.addEventListener('dalga', (event) => wave(event.detail.x, event.detail.y, event.detail.small));
    // Parmakla kaydırmaya başlamak dokunuş sayılmaz: dalga yalnızca tamamlanan dokunuşta çıkar
    stage.addEventListener('click', (event) => { if (event.clientX || event.clientY) wave(event.clientX, event.clientY); });
    addEventListener('scroll', () => { if (!running && !wide.matches) start(); }, { passive: true });
    if (matchMedia('(hover: hover)').matches) {
      stage.addEventListener('pointermove', (event) => {
        hand = { x: event.clientX, y: event.clientY };
        hot = jobs.indexOf(event.target.closest('[data-is]'));
      }, { passive: true });
      stage.addEventListener('pointerleave', () => { hand = null; hot = -1; });
    }
    new ResizeObserver(layout).observe(stage);
    new IntersectionObserver(([x]) => { visible = x.isIntersecting; start(); }).observe(stage);
    document.addEventListener('visibilitychange', start);
  }

  // 3B sahneler. Yalnızca transform ve opacity değişir; ölçüler dönmeyen dış kutudan okunur.
  function setUpDepth() {
    const scenes = [];
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

    const panes = document.querySelector('.panes');
    const deck = panes ? [...panes.querySelectorAll('.pane')] : [];
    if (deck.some((p) => p.querySelector('.slab'))) {
      for (const s of panes.querySelectorAll('.slab')) s.classList.add('solid');
      let front = -1;
      restack = (n) => {
        if (n === front) return;
        deck.forEach((p, i) => {
          p.classList.toggle('leaving', i === front);
          p.style.setProperty('--k', Math.min((i - n + deck.length) % deck.length, 5)); // beşten derindekiler aynı yerde durur, deste ekrandan taşmaz
          p.querySelector('img')?.setAttribute('aria-hidden', String(i !== n));
        });
        if (front >= 0) panes.classList.remove('deal');
        front = n;
      };
      panes.classList.add('deck', 'deal');
      restack(Math.max(0, deck.findIndex((p) => p.classList.contains('on'))));
      if (matchMedia('(hover: hover)').matches) {
        addEventListener('pointermove', (e) => {
          mouse.tx = e.clientX / innerWidth - 0.5;
          mouse.ty = e.clientY / innerHeight - 0.5;
          wake();
        }, { passive: true });
      }
      scenes.push(() => {
        mouse.x += (mouse.tx - mouse.x) * 0.12;
        mouse.y += (mouse.ty - mouse.y) * 0.12;
        const gone = clamp(-panes.getBoundingClientRect().top / innerHeight + 0.15);
        return () => {
          panes.style.setProperty('--ry', `${(-9 + mouse.x * 16 + gone * 14).toFixed(2)}deg`);
          panes.style.setProperty('--rx', `${(4 - mouse.y * 12 + gone * 40).toFixed(2)}deg`);
          panes.style.setProperty('--far', `${(-gone * 260).toFixed(1)}px`);
        };
      });
    }

    // Silindir: geniş ekranda bölüm sabitlenir, kaydırma pencereleri yatay eksende döndürür.
    const roll = document.querySelector('.roll');
    const cards = roll ? [...roll.querySelectorAll('.download')] : [];
    const roomy = matchMedia('(min-width: 60rem) and (min-height: 38rem)');
    const canSpin = cards.length > 2 && cards.every((c) => c.querySelector('.slab'));
    let shown = 0;
    const spinning = () => canSpin && roomy.matches;
    const fit = () => {
      if (!canSpin) return;
      roll.classList.toggle('spin', roomy.matches);
      roll.style.setProperty('--n', cards.length - 1);
      cards.forEach((c, i) => {
        c.querySelector('.slab').classList.add('solid');
        if (!roomy.matches) {
          c.classList.remove('front');
          c.querySelector('.download-text').removeAttribute('style');
          c.querySelector('.slab').removeAttribute('style');
        }
      });
      wake();
    };
    if (canSpin) {
      roomy.addEventListener('change', fit);
      // Klavyeyle gelen odak görünmeyen bir programa düşerse silindir ona döner.
      roll.addEventListener('focusin', (e) => {
        const i = cards.indexOf(e.target.closest('.download'));
        if (i < 0 || !spinning() || Math.round(shown) === i) return;
        const room = roll.offsetHeight - innerHeight;
        scrollTo({ top: roll.getBoundingClientRect().top + scrollY + (room * i) / (cards.length - 1), behavior: 'instant' });
      });
      scenes.push(() => {
        if (!spinning()) return null;
        const box = roll.getBoundingClientRect();
        if (box.bottom < 0 || box.top > innerHeight) return null;
        const raw = clamp(-box.top / (box.height - innerHeight)) * (cards.length - 1);
        const base = Math.floor(raw);
        const t = clamp((raw - base - 0.22) / 0.56); // her pencere önde biraz durur
        const goal = base + t * t * (3 - 2 * t);
        shown += (goal - shown) * 0.16;
        if (Math.abs(goal - shown) < 0.0005) shown = goal; else wake();
        const enter = clamp(box.top / innerHeight);
        const tall = cards[0].querySelector('.slab').offsetHeight;
        const radius = tall * 0.92;
        return () => cards.forEach((c, i) => {
          const off = i - shown;
          const angle = -off * (360 / Math.max(cards.length, 5)) + enter * 60;
          const text = c.querySelector('.download-text');
          c.classList.toggle('front', Math.abs(off) < 0.5);
          c.querySelector('.slab').style.transform = `translateZ(${(-radius).toFixed(1)}px) rotateY(-7deg) rotateX(${angle.toFixed(2)}deg) translateZ(${radius.toFixed(1)}px)`;
          text.style.opacity = clamp(1 - Math.abs(off) * 2.6).toFixed(3);
          text.style.transform = `translateY(${(off * 90).toFixed(1)}px)`;
        });
      });
    }

    // Katman yığını: bölüm yaklaşırken levhalar üst üste durur, ekrana girince açılır
    const stack = document.querySelector('.stack');
    if (stack) scenes.push(() => {
      const box = stack.parentElement.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return null;
      const open = clamp((innerHeight - box.top) / (innerHeight * 0.9));
      return () => stack.style.setProperty('--open', (0.12 + 0.88 * open * open).toFixed(3));
    });

    // Doğrularak gelen görüntüler ve satırlar
    // Telefonda yalnızca iş görüntüleri: dar sütunda yatan başlık altındaki yazının üstüne biniyor
    const wideScreen = matchMedia('(min-width: 60rem)');
    const lean = [
      ...[...document.querySelectorAll('.work')].map((el, i) => [el, el.querySelector('.slab'), (v) => `translateZ(${-v * 200}px) rotateY(${(i % 2 ? -1 : 1) * v * 42}deg) rotateX(${v * 14}deg)`]),
      ...[...document.querySelectorAll('.part-head, .about, .contact .section')].map((el) => [el, el.querySelector('h2'), (v) => `translateY(${v * 70}px) rotateX(${-v * 78}deg)`, () => wideScreen.matches]),
      ...[...document.querySelectorAll('.project')].map((el) => [el, el.querySelector('a'), (v) => `translateZ(${-v * 90}px) rotateX(${-v * 62}deg)`, () => wideScreen.matches]),
      ...cards.map((el) => [el, el.querySelector('.slab'), (v) => `translateZ(${-v * 120}px) rotateX(${v * 48}deg)`, () => wideScreen.matches && !spinning()]),
    ].filter(([, target]) => target);
    wideScreen.addEventListener('change', () => { for (const [, target] of lean) target.style.transform = ''; wake(); });
    for (const [, target] of lean) {
      if (target.matches('.slab')) target.classList.add('solid');
    }
    scenes.push(() => {
      const work = [];
      const left = (document.documentElement.scrollHeight - innerHeight - scrollY) / (innerHeight * 0.3); // sayfa sonunda her şey düzelmiş olur
      for (const [el, target, shape, when = () => true] of lean) {
        if (!when()) continue;
        const box = el.getBoundingClientRect();
        if (box.bottom < -200 || box.top > innerHeight + 200) continue;
        const v = Math.min(clamp((box.top / innerHeight - 0.42) / 0.55), clamp(left)); // altta yatık, ortaya gelince düz
        work.push([target, v ? `perspective(1100px) ${shape(v * v)}` : 'none']);
      }
      return () => { for (const [target, value] of work) target.style.transform = value; };
    });

    let queued = false;
    let last = '';
    const frame = () => {
      queued = false;
      for (const write of scenes.map((read) => read())) write?.(); // önce hepsini oku, sonra yaz
      const now = [mouse.x.toFixed(3), mouse.y.toFixed(3)].join();
      if (now !== last) { last = now; wake(); }
    };
    wake = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
    addEventListener('scroll', () => wake(), { passive: true });
    addEventListener('resize', () => wake(), { passive: true });
    fit();
    wake();
  }
})();
