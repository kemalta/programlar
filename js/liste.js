// Bütün programlar sayfası: arama ve süzme. Seçim adreste durur (#konu=it&ara=yedek), bağlantısı paylaşılabilir. Yazılan hiçbir şey bilgisayardan çıkmaz.
(() => {
  const form = document.querySelector('.suz');
  const cards = [...document.querySelectorAll('.parca')];
  const status = document.getElementById('sonuc');
  const ask = document.getElementById('ara');
  const onlyReady = document.getElementById('iner');
  const MARKS = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
  const plain = (text) => text.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (h) => MARKS[h]);
  const texts = new Map(cards.map((c) => [c, ` ${plain(c.dataset.ara).replace(/[^a-z0-9]+/g, ' ')}`]));
  const clear = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: 'Süzmeyi kaldır' });
  let tech = '';

  const read = () => {
    const wish = new URLSearchParams(location.hash.slice(1));
    tech = wish.get('teknoloji') ?? '';
    ask.value = wish.get('ara') ?? '';
    onlyReady.checked = wish.has('iner');
    ([...form.elements.konu].find((r) => r.value === (wish.get('konu') ?? '')) ?? form.elements.konu[0]).checked = true;
  };
  const write = () => {
    const wish = new URLSearchParams();
    if (form.elements.konu.value) wish.set('konu', form.elements.konu.value);
    if (ask.value.trim()) wish.set('ara', ask.value.trim());
    if (onlyReady.checked) wish.set('iner', '1');
    if (tech) wish.set('teknoloji', tech);
    history.replaceState(null, '', `${location.pathname}${wish.size ? `#${wish}` : ''}`);
  };
  const apply = () => {
    // Türkçe ekler sona gelir: uzun sözcüğün son harfleri tutmasa da olur (faturalar, fatura)
    const words = plain(ask.value).split(/[^a-z0-9]+/).filter(Boolean);
    const holds = (text, w) => text.includes(` ${w}`) || (w.length > 5 && text.includes(` ${w.slice(0, Math.max(5, w.length - 3))}`));
    const topic = form.elements.konu.value;
    let n = 0;
    for (const c of cards) {
      const fits = (!topic || c.dataset.konu === topic) && (!onlyReady.checked || c.dataset.iner === '1')
        && (!tech || c.dataset.teknoloji.split('|').includes(tech)) && words.every((w) => holds(texts.get(c), w));
      c.hidden = !fits;
      n += fits;
    }
    const narrowed = topic || onlyReady.checked || tech || words.length;
    status.textContent = !narrowed ? '' : `${tech ? `${tech}: ` : ''}${n ? `${n} program` : 'Buna uyan program yok. Ne aradığını bana yazabilirsin.'}`;
    if (narrowed) status.append(' ', clear);
  };

  form.hidden = false;
  read();
  apply();
  let timer;
  ask.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { apply(); write(); }, 120); });
  form.addEventListener('change', () => { apply(); write(); });
  form.addEventListener('submit', (event) => { event.preventDefault(); apply(); write(); });
  clear.addEventListener('click', () => { form.reset(); tech = ''; apply(); write(); ask.focus(); });
  addEventListener('hashchange', () => { read(); apply(); });
})();
