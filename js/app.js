import { messages, timeTools } from './i18n.js';
import { icon } from './icons.js';
import { isStory, snapshot, matches, features, picture } from './news.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const root = document.documentElement;
const reader = $('#reader');
const pageSize = 12;
const filters = { category: 'all', language: 'all', query: '', source: '' };
let data, copy, time, error, busy = false, results = [], limit = pageSize;
let slides = [], briefs = [], slide = 0, savedOnly = false, returnTo, noticeTimer;
const initialLanguage = root.lang.split('-')[0];
let locale = Object.hasOwn(messages, initialLanguage) ? initialLanguage : 'en';
let layout = get('layout') === 'list' ? 'list' : 'grid';
const saved = new Map();
const recentCovers = [];
try {
  for (const item of JSON.parse(get('bookmarks') || '[]')) {
    if (isStory(item)) saved.set(item.url, item);
  }
} catch { /* Ignore corrupt browser data. */ }

function get(key) {
  try { return localStorage.getItem('relay.' + key); } catch { return null; }
}

function put(key, value) {
  try { localStorage.setItem('relay.' + key, value); return true; }
  catch { notify(copy.memory); return false; }
}

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function label(el, text) {
  el.setAttribute('aria-label', text);
  if (el.tagName === 'BUTTON') el.title = text;
}

function notify(text) {
  const notice = $('#notice');
  clearTimeout(noticeTimer);
  notice.hidden = false;
  notice.textContent = text;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 3000);
}

const translated = (map, key) => Object.hasOwn(map, key) ? map[key] : key;
const topic = key => translated(copy.topics, key);
const language = key => translated(copy.languages, key);

function localize() {
  slides = [];
  copy = messages[locale];
  time = timeTools(copy);
  root.lang = copy.code;
  $('meta[name="description"]').content = copy.description;
  $('#locale').value = locale;
  $('#locale-label').textContent = copy.localeName;
  $('#search').placeholder = copy.search;
  $$('[data-i18n]').forEach(el => { el.textContent = copy[el.dataset.i18n]; });
  $$('[data-label]').forEach(el => label(el, copy[el.dataset.label]));
  showTheme();
}

function showTheme() {
  const dark = root.dataset.theme === 'dark';
  label($('#theme'), dark ? copy.light : copy.dark);
  $('#theme').replaceChildren(icon(dark ? 'sun' : 'moon'));
}

function stamp(story, mode = 'relative') {
  const el = node('time', '', time(story.publishedAt, mode));
  el.dataset.stamp = story.publishedAt;
  el.dataset.mode = mode;
  el.title = time(story.publishedAt, 'full');
  if (/^\d{4}-/.test(story.publishedAt) && Number.isFinite(Date.parse(story.publishedAt))) {
    el.dateTime = story.publishedAt;
  }
  return el;
}

function updateTimes() {
  $$('time[data-stamp]').forEach(el => {
    el.textContent = time(el.dataset.stamp, el.dataset.mode);
  });
  $$('.update-time').forEach(el => {
    el.textContent = data ? time(data.updatedAt, 'update') : busy ? copy.loading : '';
    el.title = data ? time(data.updatedAt, 'full') : '';
  });
}

function meta(story, mode = 'relative') {
  const line = node('div', 'meta');
  const tag = node('span', 'tag', topic(story.category));
  tag.dataset.topic = story.category;
  const mark = node('span', 'mark', translated(copy.marks, story.language));
  mark.title = language(story.language);
  line.append(tag, node('span', 'publisher', story.source), stamp(story, mode), mark);
  return line;
}

function bookmarkState(el) {
  const active = saved.has(el.dataset.url);
  const text = active ? copy.remove : copy.save;
  label(el, text + ' · ' + el.dataset.title);
  el.setAttribute('aria-pressed', String(active));
  el.replaceChildren(icon('bookmark'));
  if (el.closest('dialog')) el.append(node('span', '', text));
}

function bookmark(story) {
  const el = node('button', 'bookmark');
  el.dataset.url = story.url;
  el.dataset.title = story.title;
  bookmarkState(el);
  el.onclick = () => {
    const active = saved.has(story.url);
    if (active) saved.delete(story.url);
    else saved.set(story.url, story);
    if (put('bookmarks', JSON.stringify([...saved.values()])) && !reader.open) {
      notify(active ? copy.removedNotice : copy.savedNotice);
    }
    $$('.bookmark').filter(b => b.dataset.url === story.url).forEach(bookmarkState);
    if (savedOnly && !reader.open) {
      const index = $$('#cards .bookmark').indexOf(el);
      render();
      const buttons = $$('#cards .bookmark');
      (buttons[Math.min(index, buttons.length - 1)] || $('#saved')).focus({ preventScroll: true });
    }
  };
  return el;
}

function storyText(story, featured) {
  const title = node(featured ? 'h2' : 'h3', 'story-title');
  const open = node('button', 'read', story.title);
  open.lang = story.language;
  open.onclick = () => details(story, open);
  title.append(open);
  const summary = node('p', 'summary', story.summary || copy.summaryMissing);
  if (story.summary) summary.lang = story.language;
  return [title, summary];
}

function card(story) {
  const article = node('article', 'card');
  const cover = node('div', 'cover');
  cover.append(picture(story, { recent: recentCovers }));
  const body = node('div', 'card-body');
  body.append(meta(story), ...storyText(story, false));
  article.append(cover, body, bookmark(story));
  return article;
}

function showSlide(index) {
  slide = (index + slides.length) % slides.length;
  const story = slides[slide];
  const media = picture(story, { hero: true });
  const flag = node('span', 'feature-label');
  flag.append(icon('star'), copy.focus);
  const body = node('div', 'feature-copy');
  body.append(meta(story), ...storyText(story, true));
  $('#feature').replaceChildren(media, flag, body);
  $$('#dots button').forEach((b, i) => b.setAttribute('aria-pressed', String(slide === i)));
}

function highlights() {
  const stories = data.articles;
  slides = features(stories);
  $('#controls').hidden = slides.length <= 1;
  $('#dots').replaceChildren(...slides.map((_, i) => {
    const item = node('button');
    label(item, copy.slide(i + 1));
    item.onclick = () => showSlide(i);
    return item;
  }));
  showSlide(slide);
  // Group short, text-only bulletins separately. Don't repeat these five in
  // the grid on the landing page. Search and all filtered views use every item.
  const candidates = stories.filter(a => a !== slides[0]).slice(0, 32);
  const wires = candidates.filter(a => !a.image && a.title.length <= 65);
  briefs = wires.length >= 5 ? wires.slice(0, 5) : candidates.slice(0, 5);
  $('.opening').classList.toggle('solo', !briefs.length);
  $('#toggle-briefs').hidden = briefs.length < 3;
  updateToggle();
  $('#timeline').replaceChildren(...briefs.map(story => {
    const item = node('li');
    const btn = node('button');
    btn.onclick = () => details(story, btn);
    const title = node('span', 'bullet-title', story.title);
    title.lang = story.language;
    btn.append(stamp(story, 'clock'), title);
    item.append(btn);
    return item;
  }));
}

function updateToggle() {
  const expanded = $('.bulletins').classList.contains('expanded');
  const button = $('#toggle-briefs');
  button.setAttribute('aria-expanded', String(expanded));
  button.replaceChildren(expanded ? copy.lessBriefs : copy.allBriefs, icon(expanded ? 'up' : 'down'));
}

function updateOptions() {
  const pool = savedOnly ? [...saved.values()] : data?.articles || [];
  const categories = new Set(pool.map(a => a.category));
  const topics = ['all', ...Object.keys(copy.topics).filter(k => categories.has(k)),
    ...[...categories].filter(k => !Object.hasOwn(copy.topics, k))];
  const languages = new Set(['all', ...pool.map(a => a.language).sort().reverse()]);
  if (!topics.includes(filters.category)) filters.category = 'all';
  if (!languages.has(filters.language)) filters.language = 'all';
  $('#categories').replaceChildren(...topics.map(key => {
    const b = node('button', 'category', topic(key));
    b.dataset.category = key;
    b.onclick = () => {
      filters.category = key;
      filterChanged();
      b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    return b;
  }));
  $('#language').replaceChildren(...[...languages].map(key => new Option(language(key), key)));
}

function normalHeader() {
  const title = savedOnly ? copy.saved : copy.news;
  $('#heading').textContent = title;
  document.title = title + ' · Relay';
  for (const id of ['home', 'saved', 'sources']) {
    const selected = id === (savedOnly ? 'saved' : filters.source ? 'sources' : 'home');
    if (selected) $('#' + id).setAttribute('aria-current', 'page');
    else $('#' + id).removeAttribute('aria-current');
  }
  $('#clear').hidden = !$('#search').value;
  $('kbd').hidden = !$('#clear').hidden;
  $('#language').value = filters.language;
  $('#language-label').textContent = language(filters.language);
  $$('.category').forEach(b => b.setAttribute('aria-pressed', String(filters.category === b.dataset.category)));
  $('#cards').classList.toggle('rows', layout === 'list');
  for (const id of ['grid', 'list']) $('#' + id).setAttribute('aria-pressed', String(layout === id));
  updateTimes();
}

function message(kind) {
  const box = $('#message');
  const help = kind === 'error' && error === 'format' ? copy.format : copy[kind + 'Hint'];
  const action = node('button', 'ts-button');
  if (kind === 'noResults') {
    action.textContent = copy.reset;
    action.onclick = () => reset(savedOnly);
  } else if (kind === 'noSaved') {
    action.textContent = copy.home;
    action.onclick = () => reset(false);
  } else {
    action.textContent = copy.retry;
    action.onclick = load;
  }
  box.replaceChildren(icon(({ error: 'error', noResults: 'search', noSaved: 'bookmark' })[kind] || 'rss'),
    node('h2', '', copy[kind]), node('p', '', help), action);
  box.hidden = false;
  $('#status').textContent = copy[kind] + ' ' + help;
}

function addPage(from) {
  const end = Math.min(limit, results.length);
  $('#cards').append(...results.slice(from, end).map(card));
  $('#progress').textContent = copy.progress(end, results.length);
  $('#more').hidden = end === results.length;
  $('#pagination').hidden = results.length === 0;
  $('#status').textContent = copy.progress(end, results.length);
}

function render(rebuild = true) {
  if (rebuild) updateOptions();
  normalHeader();
  const items = savedOnly ? [...saved.values()].reverse() : data?.articles || [];
  const filtered = filters.query || filters.source || filters.category !== 'all' || filters.language !== 'all';
  const loading = !data && busy && !savedOnly;
  const landing = !savedOnly && !filtered && items.length > 0;
  $('#opening').hidden = !landing && !loading;
  $('#message').hidden = $('#pagination').hidden = true;
  $('#work').setAttribute('aria-busy', String(busy));
  $('.scope').hidden = !items.length || !(savedOnly || filtered);
  $('.reset').hidden = !filtered;
  $('.tools').hidden = !items.length && !loading;
  $('main').classList.toggle('loading', loading);
  recentCovers.length = 0;
  $('#cards').replaceChildren();
  if (loading) {
    $('#status').textContent = copy.loading;
    $('#cards').append(...Array.from({ length: 4 }, () => node('div', 'skeleton')));
    return;
  }
  if (landing && (rebuild || !slides.length)) highlights();
  results = items.filter(story => matches(story, filters));
  if (landing && items.length > briefs.length + 1) {
    results = results.filter(story => story !== slides[0] && !briefs.includes(story));
  }
  const selected = data?.sources.find(s => s.id === filters.source);
  const scope = [savedOnly && copy.saved, selected?.name, filters.query && copy.searchResults].filter(Boolean);
  $('#scope-title').textContent = [...scope, copy.count(results.length)].join(' · ');
  if (results.length) addPage(0);
  else if (error && !data && !savedOnly) message('error');
  else if (!items.length) message(savedOnly ? 'noSaved' : 'empty');
  else message('noResults');
}

function filterChanged() {
  limit = pageSize;
  render(false);
}

function reset(bookmarks = false, source = '') {
  savedOnly = bookmarks;
  slide = 0;
  limit = pageSize;
  $('#search').value = '';
  Object.assign(filters, { category: 'all', language: 'all', query: '', source });
  render();
  window.scrollTo(0, 0);
}

async function load() {
  if (busy) return;
  busy = true;
  const refreshing = Boolean(data);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  $$('.refresh').forEach(b => { b.disabled = true; });
  if (!data) render();
  try {
    const response = await fetch('./data/news.json', { cache: 'no-cache', signal: controller.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const json = await response.json();
    try { data = snapshot(json); }
    catch { throw new SyntaxError('Invalid news data'); }
    error = null;
    if (filters.source && !data.sources.some(s => s.id === filters.source)) filters.source = '';
    slides = [];
    if (refreshing) notify(copy.refreshed);
  } catch (err) {
    error = err instanceof SyntaxError ? 'format' : 'error';
    if (data) notify(copy.refreshError);
  } finally {
    busy = false;
    clearTimeout(timer);
    $$('.refresh').forEach(b => { b.disabled = false; });
    render();
  }
}

function dialog(title, content, trigger) {
  returnTo = trigger;
  $('#reader-title').textContent = title;
  $('#reader-body').replaceChildren(content);
  reader.showModal();
  reader.scrollTop = 0;
}

function details(story, trigger) {
  const body = node('article', 'details');
  const heading = node('h3', '', story.title);
  heading.lang = story.language;
  const summary = node('p', '', story.summary || copy.summaryMissing);
  if (story.summary) summary.lang = story.language;
  const figure = node('figure');
  const caption = node('figcaption');
  figure.append(picture(story, { caption: key => { caption.textContent = copy[key]; } }), caption);
  const actions = node('div', 'detail-actions');
  const link = node('a', 'ts-button', copy.original);
  link.href = story.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.append(icon('external'));
  const save = bookmark(story);
  actions.append(save, link);
  body.append(heading, meta(story, 'full'), figure, summary, actions);
  dialog(copy.detail, body, trigger);
  bookmarkState(save);
}

function sourceList() {
  const list = node('div', 'source-list');
  if (!data?.sources.length) {
    list.textContent = busy ? copy.loading : error ? copy.error : copy.empty;
  }
  for (const source of data?.sources || []) {
    const button = node('button');
    const count = data.articles.filter(a => a.sourceId === source.id).length;
    const info = node('span');
    const status = source.status === 'ok' ? '' : copy[source.status];
    info.append(node('strong', '', source.name), node('small', '',
      [topic(source.category), language(source.language), copy.count(count), status].filter(Boolean).join(' · ')));
    if (source.lastSuccess) button.title = copy.lastSuccess(time(source.lastSuccess, 'full'));
    button.append(icon('rss'), info, icon('right'));
    button.disabled = !count;
    button.onclick = () => {
      reader.close();
      reset(false, source.id);
    };
    list.append(button);
  }
  dialog(copy.sources, list, $('#sources'));
}

$$('[data-icon]').forEach(el => el.append(icon(el.dataset.icon)));
$('#home').onclick = () => reset();
$('#saved').onclick = () => reset(true);
$('#sources').onclick = sourceList;
$('#top').onclick = () => { window.scrollTo(0, 0); $('#home').focus(); };
$('#close').onclick = () => reader.close();
reader.addEventListener('click', e => {
  const r = reader.getBoundingClientRect();
  if (e.target === reader && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) reader.close();
});
reader.addEventListener('close', () => {
  $('#reader-body').replaceChildren();
  if (savedOnly && results.some(story => !saved.has(story.url))) render();
  (returnTo?.isConnected ? returnTo : $('#feed')).focus({ preventScroll: true });
});
$('#locale').onchange = e => {
  locale = e.target.value;
  localize();
  put('locale', locale);
  render();
};
$('#theme').onclick = () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  put('theme', root.dataset.theme);
  showTheme();
};
$('#language').onchange = e => {
  filters.language = e.target.value;
  filterChanged();
};
for (const id of ['grid', 'list']) {
  $('#' + id).onclick = () => { layout = id; put('layout', layout); normalHeader(); };
}
$('#toggle-briefs').onclick = () => {
  $('.bulletins').classList.toggle('expanded');
  updateToggle();
};
$('#prev').onclick = () => showSlide(slide - 1);
$('#next').onclick = () => showSlide(slide + 1);
$('#hero').onkeydown = e => {
  if (!slides.length) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    const reading = e.target.matches('.read');
    showSlide(slide + (e.key === 'ArrowLeft' ? -1 : 1));
    if (reading) $('#feature .read').focus();
  }
};
$('#more').onclick = () => {
  limit += pageSize;
  addPage(limit - pageSize);
  $('#cards').children[limit - pageSize].querySelector('.read').focus({ preventScroll: true });
};
$('.reset').onclick = () => { reset(savedOnly); $('#feed').focus(); };
$$('.refresh').forEach(button => { button.onclick = load; });
$('#search').oninput = e => {
  filters.query = e.target.value.trim();
  filterChanged();
};
$('#clear').onclick = () => {
  $('#search').value = '';
  filters.query = '';
  filterChanged();
  $('#search').focus();
};
document.addEventListener('keydown', e => {
  if (reader.open || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/' && !e.target.matches('input,select,textarea')) {
    e.preventDefault();
    $('#search').focus();
  } else if (e.key === 'Escape' && e.target === $('#search')) $('#clear').click();
});

localize();
load();
setInterval(updateTimes, 60000);
