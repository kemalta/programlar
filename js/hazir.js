// İlk boyamadan önce çalışır: hareket tercihini ve 3B yürüyüşün açılıp açılmayacağını sayfa çizilmeden belirler, böylece düzen sonradan kaymaz.
(() => {
  const root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem('hareket'); } catch { /* depolama kapalı: işletim sisteminin ayarı geçerli */ }
  const still = saved ? saved === 'kapali' : matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add(still ? 'still' : 'motion');
  if (window !== top) root.classList.add('cerceveli'); // paneldeki küçük önizleme: her harfte yeniden yüklenir, 3B kurulmaz
  if (still || window !== top || !window.WebGL2RenderingContext || navigator.connection?.saveData || innerHeight < 480) return;
  root.classList.add('yuru');
  addEventListener('load', () => { if (!window.pasaj) root.classList.remove('yuru'); }); // sahne dosyası gelmediyse sayfa düz hâliyle okunur
})();
