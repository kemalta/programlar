// Site JavaScript olmadan da okunur ve kullanılır; burası şifreli indirmeyi, kopyalamayı, menüyü ve şemaların hareketini ekler. 3B yürüyüş: js/pasaj.js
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

  // Hareket tercihini js/hazir.js sayfa çizilmeden uygular; ziyaretçi düğmeyle değiştirebilir.
  const still = document.documentElement.classList.contains('still');
  if (document.querySelector('.giris')) addMotionButton();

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
    if (!still || document.documentElement.classList.contains('cerceveli')) return; // 3B açılamayan yerde öneri de yok
    // Hareketi işletim sistemi kapattıysa ziyaretçi 3B yürüyüşten haberdar olsun; açmak ona kalır
    const offer = Object.assign(document.createElement('button'), { type: 'button', className: 'btn yuruyus-ac', textContent: '3B yürüyüşü aç' });
    offer.addEventListener('click', () => { scrollTo({ top: 0, behavior: 'instant' }); button.click(); }); // yürüyüş kapıdan başlasın
    document.querySelector('.kapilar').after(offer);
  }

  // Telefonda menü açılır listedir: bir bağlantıya dokununca kapanır
  const menu = document.getElementById('menu');
  menu?.addEventListener('click', (event) => { if (event.target.closest('a')) menu.hidePopover?.(); });

  // Telefonda uzun bölümler kısa başlar
  for (const [selector, limit, label] of [['.tools', 8, 'teknolojinin'], ['.hows', 3, 'açıklamanın']]) {
    const long = document.querySelector(selector);
    if (!long || long.children.length <= limit + 1) continue;
    long.classList.add('short');
    const more = Object.assign(document.createElement('button'), { type: 'button', className: 'btn tools-more', textContent: `${long.children.length} ${label} tümünü göster` });
    more.addEventListener('click', () => {
      long.classList.remove('short');
      more.remove();
      long.children[limit].querySelector('a, input, button')?.focus({ preventScroll: true });
    });
    long.after(more);
  }

  // Ekran görüntüsü dokununca tam ekranda açılır. Küçük ekranda yazılar okunacak boyda başlar, parmakla gezilir.
  const shots = document.querySelectorAll('[data-buyut]');
  if (shots.length) {
    const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
    const box = document.createElement('dialog');
    box.className = 'buyuk';
    box.setAttribute('aria-label', 'Ekran görüntüsü');
    box.innerHTML = `<div class="buyuk-ust"><p></p><div><button class="btn" type="button" data-boy></button><button class="btn" type="button" aria-label="Kapat">${icon('close')}</button></div></div><div class="buyuk-cam" tabindex="0" role="group" aria-label="Görüntü"></div>`;
    document.body.append(box);
    const [text, size, close, frame] = ['p', '[data-boy]', '[aria-label="Kapat"]', '.buyuk-cam'].map((q) => box.querySelector(q));
    const photo = new Image();
    frame.append(photo);
    let full = false;
    const fit = () => {
      const room = Math.min((frame.clientWidth - 32) / photo.naturalWidth, (frame.clientHeight - 16) / photo.naturalHeight);
      photo.style.width = `${Math.round(photo.naturalWidth * (full ? Math.max(1, room) : Math.min(1.5, room)))}px`;
      size.textContent = full ? 'Ekrana sığdır' : 'Gerçek boy';
      size.hidden = room >= 1;
    };
    for (const link of shots) {
      link.addEventListener('click', (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
        event.preventDefault();
        const small = link.querySelector('img');
        text.textContent = link.closest('figure').querySelector('figcaption').textContent;
        photo.alt = small.alt;
        photo.onload = () => { full = innerWidth < 768; fit(); frame.scrollTo(0, 0); };
        photo.src = link.href;
        box.showModal();
      });
    }
    size.addEventListener('click', () => { full = !full; fit(); });
    close.addEventListener('click', () => box.close());
    frame.addEventListener('click', (event) => { if (event.target === frame) box.close(); });
    addEventListener('resize', () => { if (box.open && photo.naturalWidth) fit(); });
  }

  // Şemalar yalnızca görünürken çalışır
  const figures = document.querySelectorAll('.sema');
  if (!still && figures.length) {
    const seen = new IntersectionObserver((list) => { for (const x of list) x.target.classList.toggle('run', x.isIntersecting && !x.target.classList.contains('live')); }, { threshold: 0.35 });
    for (const f of figures) seen.observe(f);
  }

  // Mandallı gazeteler sayfanın hızıyla savrulur, durunca yerine oturur
  const papers = document.querySelector('.gazeteler');
  if (papers && !still) {
    let near = false; let moving = false; let angle = 0; let speed = 0; let last = scrollY;
    const sway = () => {
      const push = Math.max(-60, Math.min(60, scrollY - last));
      last = scrollY;
      speed += (-push * 0.42 - angle) * 0.055; // yay: itilir, geri döner, söner
      speed *= 0.9;
      angle += speed;
      papers.style.setProperty('--savrul', Math.max(-38, Math.min(38, angle)).toFixed(2));
      moving = near && (Math.abs(angle) > 0.05 || Math.abs(speed) > 0.05 || push !== 0);
      if (moving) requestAnimationFrame(sway);
    };
    const start = () => { if (near && !moving) { moving = true; last = scrollY; requestAnimationFrame(sway); } };
    new IntersectionObserver(([x]) => { near = x.isIntersecting; start(); }).observe(papers);
    addEventListener('scroll', start, { passive: true });
  }
})();
