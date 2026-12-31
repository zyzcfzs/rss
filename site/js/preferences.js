// Resolve these before the stylesheet loads to avoid flashing the wrong theme.
(() => {
  const root = document.documentElement;
  let lang = navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  let theme = 'light';
  try {
    const stored = localStorage.getItem('relay.locale');
    if (['zh', 'en'].includes(stored)) lang = stored;
    if (localStorage.getItem('relay.theme') === 'dark') theme = 'dark';
  } catch { /* Private browsing may block storage. */ }
  root.lang = lang === 'zh' ? 'zh-CN' : 'en';
  root.dataset.theme = theme;
})();
