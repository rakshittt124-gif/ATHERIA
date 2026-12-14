// Runs before first paint so the page never flashes the wrong theme.
(function () {
  try {
    var saved = localStorage.getItem('aetheria-theme');
    var current = document.documentElement.getAttribute('data-theme');
    var theme = saved === 'light' || saved === 'dark' ? saved
      : current === 'light' || current === 'dark' ? current
      : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) { /* storage blocked: stay light */ }
})();
