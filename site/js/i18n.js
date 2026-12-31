export const messages = {
  zh: {
    code: 'zh-CN', locale: '界面语言', localeName: '中文', nav: '主导航', home: '首页', saved: '我的收藏',
    sources: '订阅源', news: '新闻列表', search: '搜索新闻、来源…', clear: '清空搜索', skip: '跳到新闻列表',
    light: '切换至浅色模式', dark: '切换至深色模式', top: '回到顶部',
    highlights: '焦点与快讯', focus: '焦点新闻', latest: '最新快讯', allBriefs: '展开快讯', lessBriefs: '收起快讯', next: '下一条焦点', previous: '上一条焦点',
    slide: n => `第 ${n} 条焦点`, refresh: '重新读取新闻数据', updated: time => `更新于 ${time}`,
    categories: '按分类筛选', topics: { all: '全部', technology: '科技', world: '国际', business: '财经', science: '科学', sports: '体育', design: '设计' },
    layout: '列表布局', grid: '卡片视图', list: '列表视图', language: '按新闻语言筛选',
    languages: { all: '全部语言', zh: '中文', en: '英文' }, marks: { zh: '中文', en: 'EN' },
    more: '加载更多', progress: (n, total) => `已显示 ${n} / ${total} 条`, count: n => `${n} 条新闻`,
    detail: '新闻详情', original: '阅读原文', close: '关闭', save: '收藏', remove: '取消收藏',
    savedNotice: '已加入我的收藏', removedNotice: '已取消收藏', summaryMissing: '该来源未提供摘要，可前往原文查看。', illustration: 'AI 生成的主题配图', sourceImage: '订阅源配图',
    loading: '正在加载新闻…', refreshed: '已重新读取新闻数据', retry: '重新加载', reset: '清除筛选',
    empty: '暂无新闻', emptyHint: '订阅源暂时没有可展示的内容，请稍后再试。',
    noResults: '没有找到匹配的新闻', noResultsHint: '试试其他关键词，或清除当前筛选条件。',
    noSaved: '还没有收藏', noSavedHint: '点击新闻旁的书签，就能把它保存在这个浏览器里。',
    error: '无法加载新闻', errorHint: '请检查网络连接，确认新闻数据文件已发布后重试。',
    refreshError: '刷新失败，已保留当前内容。', format: '新闻数据格式有误，请联系网站维护者。',
    memory: '浏览器未能保存设置，本次更改仅在当前页面有效。',
    cached: '沿用上次数据', unavailable: '暂时不可用', lastSuccess: time => `上次成功更新于 ${time}`,
    searchResults: '搜索结果', unknown: '时间未知', now: '刚刚',
    time: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
    date: { month: 'numeric', day: 'numeric' },
    fullDate: { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
  },
  en: {
    code: 'en-US', locale: 'Interface language', localeName: 'English', nav: 'Main navigation', home: 'Home', saved: 'Saved',
    sources: 'Sources', news: 'News feed', search: 'Search news or sources…', clear: 'Clear search', skip: 'Skip to news',
    light: 'Switch to light mode', dark: 'Switch to dark mode', top: 'Back to top',
    highlights: 'Featured and latest news', focus: 'In focus', latest: 'Latest briefs', allBriefs: 'Show all briefs', lessBriefs: 'Show less', next: 'Next feature', previous: 'Previous feature',
    slide: n => `Feature ${n}`, refresh: 'Reload news data', updated: time => `Updated ${time}`,
    categories: 'Filter by category', topics: { all: 'All', technology: 'Tech', world: 'World', business: 'Business', science: 'Science', sports: 'Sports', design: 'Design' },
    layout: 'Feed layout', grid: 'Grid view', list: 'List view', language: 'Filter by article language',
    languages: { all: 'All languages', zh: 'Chinese', en: 'English' }, marks: { zh: '中文', en: 'EN' },
    more: 'Load more', progress: (n, total) => `Showing ${n} of ${total}`, count: n => `${n} ${n === 1 ? 'story' : 'stories'}`,
    detail: 'Story details', original: 'Read original', close: 'Close', save: 'Save', remove: 'Remove from saved',
    savedNotice: 'Saved to this browser', removedNotice: 'Removed from saved', summaryMissing: 'No summary available. Read the original story for more.', illustration: 'AI-generated illustration', sourceImage: 'Image from the feed',
    loading: 'Loading news…', refreshed: 'News data reloaded', retry: 'Try again', reset: 'Clear filters',
    empty: 'No stories yet', emptyHint: 'The feeds have no stories to display. Try again later.',
    noResults: 'No stories found', noResultsHint: 'Try another keyword or clear your filters.',
    noSaved: 'No saved stories yet', noSavedHint: 'Use the bookmark on a story to save it in this browser.',
    error: 'Couldn’t load the news', errorHint: 'Check your connection and make sure the news file has been published.',
    refreshError: 'Refresh failed. Your current stories are still available.', format: 'Invalid news data. Please contact the site maintainer.',
    memory: 'Browser storage is unavailable. Changes will only last until you reload.',
    cached: 'Previous data', unavailable: 'Unavailable', lastSuccess: time => `Last successful update on ${time}`,
    searchResults: 'Search results', unknown: 'Time unknown', now: 'Just now',
    time: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
    date: { month: 'short', day: 'numeric' },
    fullDate: { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
  }
};

export function timeTools(copy) {
  const format = options => new Intl.DateTimeFormat(copy.code, options);
  const clock = format(copy.time), date = format(copy.date), full = format(copy.fullDate);
  const relative = new Intl.RelativeTimeFormat(copy.code, { numeric: 'always', style: 'narrow' });
  return (value, mode = 'relative') => {
    if (!value) return copy.unknown;
    // Only the normalized timestamp is unambiguous across browsers.
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)) return value;
    const d = new Date(value), now = new Date();
    if (!Number.isFinite(d.getTime())) return value;
    if (mode === 'full') return full.format(d);
    const sameDay = d.toDateString() === now.toDateString();
    if (mode === 'clock') return sameDay ? clock.format(d) : date.format(d);
    if (mode === 'update') return copy.updated(sameDay ? clock.format(d) : full.format(d));
    const seconds = Math.floor((now - d) / 1000);
    if (seconds < -60) return full.format(d);
    if (seconds < 60) return copy.now;
    const [size, unit] = seconds < 3600 ? [60, 'minute'] : seconds < 86400 ? [3600, 'hour'] : [86400, 'day'];
    return relative.format(-Math.floor(seconds / size), unit);
  };
}
