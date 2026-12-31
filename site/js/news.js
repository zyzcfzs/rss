// Treat both the feed snapshot and locally stored data as untrusted input.
export function isStory(item) {
  if (!item || !['title', 'url', 'sourceId', 'source', 'category', 'language'].every(
    k => typeof item[k] === 'string' && item[k].trim()
  ) || !['publishedAt', 'summary'].every(k => typeof item[k] === 'string')) return false;
  try {
    const link = new URL(item.url);
    return ['http:', 'https:'].includes(link.protocol) && !link.username && !link.password;
  } catch { return false; }
}

export function snapshot(data) {
  if (!data || data.schemaVersion !== 1 || !Array.isArray(data.articles) || !Array.isArray(data.sources)
      || !data.sources.every(s => s && ['id', 'name', 'category', 'language'].every(k => typeof s[k] === 'string'))
      || typeof data.updatedAt !== 'string' || !Number.isFinite(Date.parse(data.updatedAt))) {
    throw new TypeError('Invalid snapshot');
  }
  const articles = data.articles.filter(isStory);
  if (data.articles.length && !articles.length) throw new TypeError('Invalid stories');
  return { ...data, articles };
}

export function matches(story, filters) {
  if (filters.category !== 'all' && filters.category !== story.category) return false;
  if (filters.language !== 'all' && filters.language !== story.language) return false;
  if (filters.source && filters.source !== story.sourceId) return false;
  if (!filters.query) return true;
  const haystack = [story.title, story.summary, story.source].join(' ').normalize('NFKC').toLowerCase();
  return filters.query.normalize('NFKC').toLowerCase().split(/\s+/).every(word => haystack.includes(word));
}

// Use the illustration library for matching subjects and as a network fallback.
const covers = [
  [/卫星|太空|空间站|satellite|space station/i, 'hero'],
  [/铁路|高铁|railway|bullet train/i, 'train'],
  [/汽车|比亚迪|智驾|electric car/i, 'auto'],
  [/股市|股票|A股|基金|期货|stock market|trading/i, 'markets'],
  [/日本|东京|Tokyo|Japan/i, 'japan'],
  [/微单|相机|mirrorless|camera/i, 'camera'],
  [/跨年|心愿卡|烟花|fireworks/i, 'newyear'],
  [/暴雨|台风|storm|hurricane/i, 'rain'],
  [/芯片|算力|半导体|semiconductor|microchip/i, 'technology'],
  [/国际|外交|俄罗|联合国|summit|diplomat/i, 'world'],
  [/央行|supermarket/i, 'business']
];

export function picture(story, { hero = false, caption, recent } = {}) {
  const img = new Image();
  img.alt = '';
  img.loading = hero ? 'eager' : 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  if (hero) img.fetchPriority = 'high';
  const specific = covers.find(([pattern]) => pattern.test(story.title))?.[1];
  const topic = ['world', 'technology', 'design', 'sports', 'business'].includes(story.category)
    ? story.category : story.category === 'science' ? 'hero' : 'design';
  const remote = typeof story.image === 'string' && /^https:\/\//i.test(story.image);
  const key = specific || topic;
  const repeated = recent?.slice(-5).includes(key);
  recent?.push(specific || !remote ? key : null);
  const local = () => {
    img.onerror = null;
    if (recent && (repeated || (!specific && !remote))) {
      // An expanded text card is preferable to consecutive identical covers.
      img.hidden = true;
      return;
    }
    img.src = './assets/images/' + key + '.webp';
    caption?.('illustration');
  };
  if ((specific && !repeated) || !remote) local();
  else {
    img.onerror = local;
    img.src = story.image;
    caption?.('sourceImage');
  }
  return img;
}

// The spotlight is independent of the chronologically sorted feed. Rotate by
// topic, preferring recent stories with a relevant cover over repeated subjects.
export function features(articles) {
  const pool = articles.slice(0, 60);
  const newest = Date.parse(pool[0]?.publishedAt);
  const recent = pool.filter(a => newest - Date.parse(a.publishedAt) <= 36 * 3600_000);
  const picks = [], used = new Set();
  for (const [pattern] of covers) {
    const candidate = recent.find(a => pattern.test(a.title) && !used.has(a.category));
    if (candidate) {
      picks.push(candidate);
      used.add(candidate.category);
    }
    if (picks.length === 4) break;
  }
  for (const article of recent) {
    if (picks.length === 4) break;
    if (!used.has(article.category) && article.image) {
      picks.push(article);
      used.add(article.category);
    }
  }
  return [...new Set([...picks, ...pool])].slice(0, 4);
}
