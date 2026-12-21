// Ana sayfanın ziyaretçiye verdiği yanıtlar: başlıktaki soruya yazılan yanıtı anlar, şemaları denenebilir yapar.
// Yazılan hiçbir şey bilgisayardan çıkmaz. Betik yoksa sayfa ve şemalar durağan hâliyle okunur.
(() => {
  const still = document.documentElement.classList.contains('still');
  const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
  const wait = (ms) => new Promise((done) => { setTimeout(done, still ? 0 : ms); });

  // --- Başlığın sorusuna yanıt ------------------------------------------
  const form = document.querySelector('.finder');
  if (form) setUpFinder();

  function setUpFinder() {
    const input = form.querySelector('input');
    const lead = document.querySelector('.hero-lead');
    const first = lead.textContent;
    const picker = document.querySelector('[data-secici]');
    const stage = document.querySelector('.open');
    const MARKS = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
    const words = (text) => text.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (h) => MARKS[h]).split(/[^a-z0-9]+/).filter((w) => w.length > 1);
    // Anlamı taşımayan sözcükler sonucu bozmasın
    const EMPTY = new Set(words('bir bu şu ve ile için de da mi mı ne nasıl var yok çok en ben benim bana istiyorum istedim lazım gerek yapmak yap etmek olsun program programı uygulama takip bilgisayarda bilgisayarım kolay hızlı'));
    const list = JSON.parse(document.getElementById('programlar').textContent)
      .map((p) => ({ ...p, strong: words(p.guclu), weak: words(p.zayif).filter((w) => w.length > 3 && !EMPTY.has(w)) }));
    // Türkçe ekler sona gelir: sözcüklerin başı aynıysa aynı işten söz ediliyordur
    const alike = (a, b) => {
      let n = 0;
      while (n < a.length && a[n] === b[n]) n++;
      return a === b ? 4 : (n >= 3 && n === Math.min(a.length, b.length)) || n >= 5 || (n === 4 && Math.min(a.length, b.length) <= 6) ? 3 : 0;
    };
    const search = (text) => {
      const asked = words(text).filter((w) => !EMPTY.has(w));
      let best = null;
      for (const p of list) {
        let score = 0;
        for (const w of asked) {
          const strong = Math.max(0, ...p.strong.map((s) => alike(w, s)));
          score += strong || (p.weak.some((s) => alike(w, s)) ? 1.5 : 0);
        }
        if (score >= 3 && score > (best?.score ?? 0)) best = { ...p, score };
      }
      return { asked, best };
    };
    let found = null;
    let shown = '';
    const answer = () => {
      const { asked, best } = search(input.value);
      found = best;
      let text = first;
      if (best) text = best.is === null ? `Buna en yakın: ${best.ad}. Bul’a bas, sayfasını aç.` : `Buna en yakın: ${best.ad}. Bul’a bas, indirmeye geç.`;
      else if (asked.join('').length > 4) text = 'Buna uyan bir programım yok. Bul’a bas, bana yaz.';
      if (text !== shown) { shown = text; lead.textContent = text; }
      lead.classList.toggle('replied', text !== first);
      if (best && best.is !== null) picker?.dispatchEvent(new CustomEvent('sec', { detail: best.is }));
    };
    let timer;
    input.addEventListener('input', () => {
      const box = input.getBoundingClientRect();
      const along = Math.min(box.width - 20, 20 + input.value.length * 9);
      stage.dispatchEvent(new CustomEvent('dalga', { detail: { x: box.left + along, y: box.top + box.height / 2, small: true } }));
      clearTimeout(timer);
      timer = setTimeout(answer, 140);
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      clearTimeout(timer);
      if (!input.value.trim()) { input.focus(); return; }
      answer();
      if (!found) { document.getElementById('iletisim').scrollIntoView(); document.querySelector('.mail').focus({ preventScroll: true }); return; }
      if (found.is === null) { location.href = found.url; return; }
      const button = document.querySelector(`#pencere-${found.is} .btn-primary`);
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: 'nearest' });
      const box = button.getBoundingClientRect();
      stage.dispatchEvent(new CustomEvent('dalga', { detail: { x: box.left + box.width / 2, y: box.top } }));
    });
  }

  // --- Denenebilir şemalar ----------------------------------------------
  function panelOf(figure) {
    const reply = make('p', { className: 'try-reply' });
    reply.setAttribute('role', 'status');
    const row = make('div', { className: 'try-row' });
    figure.append(make('div', { className: 'try' }, row, reply));
    return {
      row,
      say: (text) => { if (reply.textContent !== text) reply.textContent = text; },
      // Ziyaretçi dokununca şema kendi kendine oynamayı bırakır, artık onun
      take: () => { figure.classList.add('live'); figure.classList.remove('run'); },
    };
  }
  function slider(label, min, max, value) {
    const input = make('input', { type: 'range', min, max, value });
    return { input, field: make('label', { className: 'try-range' }, make('span', { textContent: label }), input) };
  }
  const button = (text, onclick) => make('button', { type: 'button', className: 'btn', textContent: text, onclick });
  // Ekrandaki noktayı şemanın kendi ölçüsüne çevirir
  const place = (svg, event) => new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());

  function buyut(figure, { row, say, take }) {
    const svg = figure.querySelector('svg');
    const columns = [...figure.querySelectorAll('.sutun')];
    const line = figure.querySelector('.tarama');
    const { input, field } = slider('Taramayı sürükle', 0, 100, 53);
    const show = () => {
      take();
      const at = (input.value / 100) * columns.length;
      columns.forEach((c, i) => { c.style.opacity = Math.min(1, Math.max(0, i + 1 - at)); });
      line.style.transform = `translateX(${at * 20}px)`;
      say(input.value > 97 ? 'Bitti: Her kare dört kat ayrıntıyla yeniden çizildi.' : input.value < 3 ? 'Bu, küçük fotoğrafın elindeki bütün bilgi.' : 'Çizginin solu modelin tahmini, sağı elindeki kareler.');
    };
    input.addEventListener('input', show);
    svg.classList.add('grab-x');
    const drag = (event) => { input.value = ((place(svg, event).x - 30) / 300) * 100; show(); };
    svg.addEventListener('pointerdown', (event) => { svg.setPointerCapture(event.pointerId); if (event.pointerType === 'mouse') drag(event); }); // parmak kaydırıyor olabilir, yana hareketi bekle
    svg.addEventListener('pointermove', (event) => { if (svg.hasPointerCapture(event.pointerId)) drag(event); });
    row.append(field);
    say('Resmin üstünde de sürükleyebilirsin.');
  }

  function karart(figure, { row, say, take }) {
    const svg = figure.querySelector('svg');
    const bars = [...figure.querySelectorAll('.bant')];
    const secret = figure.querySelector('.gizli');
    const input = make('input', { type: 'text', maxLength: 14, value: secret.textContent, autocomplete: 'off', spellcheck: false });
    const field = make('label', { className: 'try-text' }, make('span', { textContent: 'Gizlenecek yazı' }), input);
    let covered = true;
    const move = (bar, x, y) => { bar.style.transform = `translate(${x}px, ${y}px)`; };
    const tell = () => say(covered ? 'İki sayfa şimdi aynı görünüyor. Kutuları yeniden kaldırabilirsin.' : `Soldaki dosyadan kopyalanan: “${secret.textContent}”. Sağdakinden: hiçbir şey.`);
    const flip = button('Kutuları kaldır', () => { take(); covered = !covered; for (const b of bars) move(b, 0, covered ? 0 : 66); flip.textContent = covered ? 'Kutuları kaldır' : 'Kutuları koy'; tell(); });
    input.addEventListener('input', () => { take(); secret.textContent = input.value || ' '; tell(); });
    for (const bar of bars) {
      let from = null;
      // Parmakla: dokununca kalkar ya da geri gelir, sayfa kaydırması kesilmez. Fareyle: sürüklenir.
      bar.addEventListener('click', (event) => { if (event.pointerType !== 'mouse') flip.click(); });
      bar.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'mouse') return;
        take();
        bar.setPointerCapture(event.pointerId);
        const p = place(svg, event);
        const now = new DOMMatrix(getComputedStyle(bar).transform);
        from = { x: p.x - now.m41, y: p.y - now.m42 };
        bar.classList.add('held');
      });
      bar.addEventListener('pointermove', (event) => {
        if (!from) return;
        const p = place(svg, event);
        const y = Math.min(80, Math.max(-100, p.y - from.y));
        move(bar, Math.min(40, Math.max(-40, p.x - from.x)), y);
        const off = Math.abs(y) > 20;
        if (off === covered) { covered = !off; flip.textContent = covered ? 'Kutuları kaldır' : 'Kutuları koy'; tell(); }
      });
      const drop = () => { from = null; bar.classList.remove('held'); };
      bar.addEventListener('pointerup', drop);
      bar.addEventListener('pointercancel', drop);
    }
    row.append(field, flip);
    say(`Kendi yazını yaz, kutu${matchMedia('(pointer: coarse)').matches ? 'ya dokun' : 'yu tutup sürükle'}. Yazdığın bu sayfadan çıkmaz.`);
  }

  function tarih(figure, { row, say, take }) {
    const mark = figure.querySelector('.gun');
    const note = figure.querySelector('.bildirim');
    const left = figure.querySelector('.kalan-gun');
    const { input, field } = slider('Günleri ilerlet', 0, 10, 3);
    const show = () => {
      take();
      const days = 10 - input.value;
      const rung = days <= 7;
      mark.style.transform = `translateX(${input.value * 30}px)`;
      note.style.opacity = rung ? 1 : 0;
      note.style.transform = rung ? 'none' : 'translateY(24px)';
      left.textContent = days ? `${days} gün kaldı` : 'Bugün bitiyor';
      input.setAttribute('aria-valuetext', days ? `Son güne ${days} gün` : 'Son gün');
      say(rung ? 'Windows denetimi başlattı, kayıt bulundu, bildirim çıktı.' : `Son güne ${days} gün var. Denetim çalıştı, haber verecek bir şey bulmadı ve kapandı.`);
    };
    input.addEventListener('input', show);
    row.append(field);
    say('Bu örnekte hatırlatma 7 gün kalaya kurulu.');
  }

  function elden(figure, { row, say, take }) {
    const line = figure.querySelector('.okuma');
    const dot = figure.querySelector('.akim');
    const record = figure.querySelector('.kayit');
    let busy = false;
    const read = async () => {
      if (busy) return;
      busy = true;
      take();
      record.style.opacity = 0.15;
      say('Okunuyor.');
      if (!still) {
        line.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translateY(121px)' }, { opacity: 0, transform: 'translateY(121px)' }], { duration: 900 });
        await wait(850);
        say('Etiketten gelen: BT-0014. Hepsi bu.');
        dot.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translateX(46px)' }], { duration: 700 });
        await wait(700);
      }
      record.style.opacity = 1;
      say('Etiketten gelen: BT-0014. Kalan bilgiyi program kendi veritabanından açtı.');
      busy = false;
    };
    row.append(button('Etiketi okut', read));
    say('Telefonunun kamerasıyla da dene, kod gerçek: Yalnızca numarayı göreceksin.');
  }

  function akis(figure, { row, say, take }) {
    const TOTAL = 500;
    const STEP = 100;
    const KINDS = [['Sağlam', 'u0', -66], ['Tamirlik', 'u1', 0], ['Defolu', 'u2', 66]];
    const boxes = KINDS.map((_, i) => figure.querySelector(`.say-${i}`));
    const rest = figure.querySelector('.say-kalan');
    const label = figure.querySelector('.ad-kalan');
    const source = figure.querySelector('.atolye');
    let counts = [0, 0, 0];
    let begun = false;
    const left = () => TOTAL - counts[0] - counts[1] - counts[2];
    const paint = () => { boxes.forEach((b, i) => { b.textContent = counts[i]; }); rest.textContent = left(); label.textContent = 'Atölyede'; };
    const begin = () => { if (!begun) { begun = true; take(); counts = [0, 0, 0]; paint(); } };
    KINDS.forEach(([name, dot, y], i) => {
      const b = button(`+${STEP} ${name.toLocaleLowerCase('tr')}`, () => {
        begin();
        if (left() < STEP) {
          say(`Atölyede ${left()} adet kaldı, ${STEP} teslim alınamaz.`);
          if (!still) source.animate([0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 320 });
          return;
        }
        counts[i] += STEP;
        if (!still) figure.querySelector(`.${dot}`).animate(
          [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: `translate(${y ? 26 : 40}px, 0)`, offset: 0.2 }, { opacity: 1, transform: `translate(${y ? 92 : 80}px, ${y}px)`, offset: 0.75 }, { opacity: 0, transform: `translate(120px, ${y}px)` }], { duration: 650 });
        paint();
        say(left() ? `${counts.filter(Boolean).join(' + ')} döndü, ${left()} atölyede. Toplam hâlâ ${TOTAL}.` : `${counts.filter(Boolean).join(' + ')} = ${TOTAL}. Hepsi hesapta. Bir tane daha almayı dene.`);
      });
      row.append(b);
    });
    row.append(button('Baştan', () => { begun = false; begin(); say(`${TOTAL} adet atölyede.`); }));
    say('Ürünleri sen teslim al. Kalandan fazlasını almayı da dene.');
  }

  function kilit(figure, { row, say, take }) {
    if (!globalThis.crypto?.subtle) return; // güvenli bağlantı yoksa tarayıcı şifrelemeye izin vermez
    // Şifresi DEVRE olan küçük bir kutu: gerçek tuz, gerçek 600.000 tur, gerçek AES-256-GCM
    const box = Uint8Array.from(atob('Jb+PDdxNbnOCh3Cgsn+40l5Mf4m1e9Qw1aOCw+KUT0+DF1RTBgu2hLzHuN0vw0BQy74='), (c) => c.charCodeAt(0));
    const bow = figure.querySelector('.kemer');
    const dot = figure.querySelector('.akim');
    const input = make('input', { type: 'text', maxLength: 20, autocomplete: 'off', spellcheck: false, placeholder: 'Örnek: DEVRE' });
    const field = make('label', { className: 'try-text' }, make('span', { textContent: 'Deneme şifresi' }), input);
    const go = button('Kilidi dene', attempt);
    async function attempt() {
      const typed = input.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      if (!typed) { say('Önce bir şifre yaz. Doğrusu DEVRE.'); input.focus(); return; }
      if (go.disabled) return;
      go.disabled = true;
      take();
      bow.style.transform = 'none';
      figure.classList.add('work');
      say('600.000 tur hesaplanıyor.');
      const begin = performance.now();
      let opened = false;
      try {
        const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(typed), 'PBKDF2', false, ['deriveKey']);
        const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: box.slice(0, 16), iterations: 600000 }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.slice(16, 28) }, key, box.slice(28));
        opened = true;
      } catch { /* yanlış şifre: GCM doğrulaması tutmaz */ }
      const time = Math.max(1, Math.round(performance.now() - begin)).toLocaleString('tr');
      if (!still) dot.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translateX(142px)' }], { duration: 500 });
      await wait(480);
      figure.classList.remove('work');
      bow.style.transform = opened ? 'translateY(-9px)' : 'none';
      if (!opened && !still) bow.animate([0, -4, 4, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 300 });
      say(`Tarayıcın 600.000 turu ${time} milisaniyede hesapladı. ${opened ? 'Şifre doğru, kilit açıldı.' : 'Şifre yanlış, kilit kapalı kaldı. Sonraki deneme aynı hesabı baştan ister.'}`);
      go.disabled = false;
    }
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') attempt(); });
    row.append(field, go);
    say('Hesap gerçek, senin bilgisayarında yapılır. Yanlış bir şifre de dene.');
  }

  const SETUPS = { buyut, karart, tarih, elden, akis, kilit };
  for (const [name, setUp] of Object.entries(SETUPS)) {
    for (const figure of document.querySelectorAll(`.sema-${name}`)) setUp(figure, panelOf(figure));
  }

  // --- Katman yığını: imleçle eğilir, levhaya tıklayınca açıklaması gelir ---
  const stack = document.querySelector('.stack');
  if (stack) {
    const layers = [...document.querySelectorAll('.layer')];
    [...stack.querySelectorAll('.plate')].forEach((plate, i) => plate.addEventListener('click', () => layers[i].scrollIntoView({ block: 'center' })));
    if (!still && matchMedia('(hover: hover)').matches) {
      const inner = stack.querySelector('.stack-in');
      stack.addEventListener('pointermove', (event) => {
        const box = stack.getBoundingClientRect();
        inner.style.setProperty('--tilt-z', `${(((event.clientX - box.left) / box.width - 0.5) * 36).toFixed(1)}deg`);
        inner.style.setProperty('--tilt-x', `${(((event.clientY - box.top) / box.height - 0.5) * -22).toFixed(1)}deg`);
      }, { passive: true });
      stack.addEventListener('pointerleave', () => { inner.style.removeProperty('--tilt-z'); inner.style.removeProperty('--tilt-x'); });
    }
  }
})();
