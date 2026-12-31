// Static, same-origin paths. Data from feeds is never inserted as SVG or HTML.
const paths = {
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c5.4 5.5 5.4 14.5 0 20-5.4-5.5-5.4-14.5 0-20Z',
  languages: 'M2 5h13M8.5 2v3M5 9c1.3 3.1 3.6 5.3 6.2 6.6M12 5C11 11 7.6 15 3 17M12 22l5-13 5 13M13.5 18h7',
  moon: 'M20.9 13.3A9 9 0 0 1 10.7 3.1 9 9 0 1 0 20.9 13.3Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  right: 'm9 5 7 7-7 7', left: 'm15 5-7 7 7 7', up: 'm5 15 7-7 7 7', down: 'm5 9 7 7 7-7',
  close: 'M6 6l12 12M6 18 18 6', external: 'M5 19 19 5M6 5h13v13',
  bolt: 'M14 2 3.5 14h7L10 22l10.5-12h-7Z',
  bookmark: 'M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.6L5 21Z',
  refresh: 'M20 10a8.2 8.2 0 0 0-14-4L3 9m0-5v5h5M4 14a8.2 8.2 0 0 0 14 4l3-3m0 5v-5h-5',
  grid: 'M3 4q0-1 1-1h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1ZM14 4q0-1 1-1h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1ZM3 15q0-1 1-1h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1ZM14 15q0-1 1-1h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1Z',
  list: 'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  all: 'M2 7l10-5 10 5-10 5-10-5Zm0 5 10 5 10-5M2 17l10 5 10-5',
  star: 'M12 2c.9 6.9 3.1 8.1 9 10-5.9 1.9-8.1 3.1-9 10-.9-6.9-3.1-8.1-9-10 5.9-1.9 8.1-3.1 9-10Z',
  rss: 'M4 4a16 16 0 0 1 16 16M4 10a10 10 0 0 1 10 10M7 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  error: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7v6m0 3v.5'
};

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon i-' + name);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
