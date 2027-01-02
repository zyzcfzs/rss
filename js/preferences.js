// Resolve these before the stylesheet loads to avoid flashing the wrong theme.
(() => {
  const root = document.documentElement;
  const locales = { zh: 'zh-CN', en: 'en-US', es: 'es-ES' };
  let lang = navigator.language.toLowerCase().split('-')[0];
  let theme = 'light';
  try {
    const stored = localStorage.getItem('relay.locale');
    if (Object.hasOwn(locales, stored)) lang = stored;
    if (localStorage.getItem('relay.theme') === 'dark') theme = 'dark';
  } catch { /* Private browsing may block storage. */ }
  root.lang = Object.hasOwn(locales, lang) ? locales[lang] : locales.en;
  root.dataset.theme = theme;
})();
