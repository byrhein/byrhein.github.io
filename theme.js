(() => {
  const key = 'rhein-theme';
  const root = document.documentElement;
  const url = new URL(location.href);
  let theme = url.searchParams.get('theme');
  if (theme !== 'dark' && theme !== 'light') {
    try { theme = localStorage.getItem(key); } catch { /* Storage may be unavailable. */ }
  }
  function apply(value) {
    root.dataset.theme = value === 'dark' ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').content =
      root.dataset.theme === 'dark' ? '#000000' : '#ffffff';
  }
  apply(theme);
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.theme-toggle');
    const grip = document.querySelector('.cord-grip');
    function syncButton() {
      const dark = root.dataset.theme === 'dark';
      button.setAttribute('aria-pressed', String(dark));
      grip.setAttribute('aria-pressed', String(dark));
      grip.title = dark ? '点击或下拉切回日间' : '点击或下拉开启夜览';
      button.title = dark ? '切回日间' : '开启夜览';
    }
    syncButton();
    button.hidden = false;
    function toggle() {
      apply(root.dataset.theme === 'dark' ? 'light' : 'dark');
      syncButton();
      document.dispatchEvent(new Event('themechange'));
      try { localStorage.setItem(key, root.dataset.theme); } catch { /* Keep the session usable. */ }
      const current = new URL(location.href);
      if (current.searchParams.has('theme')) {
        current.searchParams.set('theme', root.dataset.theme);
        history.replaceState(history.state, '', current);
      }
    }
    button.addEventListener('click', toggle);
    import('./theme-cord.js').then(({ mountCord }) => mountCord(grip, toggle));
  });
})();
