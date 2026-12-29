// Kurumsal tema: açılışta seçilen işin gerçek ekranını gösterir, tema listesini kapatır. Betik yoksa işler düz bağlantıdır.
(() => {
  // Tema listesi: dışına tıklayınca ya da Escape ile kapanır
  const theme = document.querySelector('.tema');
  document.addEventListener('click', (event) => { if (!theme.contains(event.target)) theme.open = false; });
  theme.addEventListener('keydown', (event) => { if (event.key === 'Escape' && theme.open) { theme.open = false; theme.querySelector('summary').focus(); } });

  const desk = document.querySelector('.masa');
  if (!desk) return;
  const links = [...desk.querySelectorAll('[data-is]')];
  const screens = [...desk.querySelectorAll('[data-ekran]')];
  let now = 0;
  const show = (n) => {
    links.forEach((a, i) => a.classList.toggle('secili', i === n));
    if (n === now) return;
    now = n;
    screens.forEach((s, i) => { s.hidden = i !== n; s.classList.toggle('geldi', i === n); });
  };
  show(0);
  // Fare listenin üstünden geçerken ekranlar titremesin: kısa bir duraklama bekler
  let timer;
  links.forEach((a, n) => {
    a.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(show, 90, n); } });
    a.addEventListener('focus', () => show(n));
  });
  const list = desk.querySelector('.isler');
  list.addEventListener('pointerleave', () => clearTimeout(timer));
  const warm = () => { for (const img of desk.querySelectorAll('.sahne img')) img.loading = 'eager'; };
  if (matchMedia('(min-width: 60rem)').matches) desk.addEventListener('pointerenter', warm, { once: true });

  // Yazılan işe uyan programın ekranı da gelir (js/deney.js haber verir)
  desk.querySelector('.finder').addEventListener('bulundu', (event) => {
    const n = screens.findIndex((s) => s.dataset.proje === event.detail?.proje);
    if (n >= 0) show(n);
  });
})();
