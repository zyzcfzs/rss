// Keep the target fixed. Only the scheduled handler can dispatch a run.
const repository = 'zyzcfzs/rss';
const workflow = 'news.yml';
const branch = 'main';

export default {
  async scheduled(controller, env) {
    const token = env.GH_TOKEN?.trim();
    if (!token) throw new Error('Missing Worker secret GH_TOKEN');

    const scheduledAt = new Date(controller.scheduledTime).toISOString();
    const endpoint = `https://api.github.com/repos/${repository}/actions/workflows/${workflow}/dispatches`;
    // A timed-out POST may already have created a run. Do not blindly resend it.
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'relay-rss-scheduler',
        'X-GitHub-Api-Version': '2026-03-10',
      },
      body: JSON.stringify({ ref: branch, inputs: { scheduled_at: scheduledAt } }),
    });

    if (!response.ok) {
      const id = response.headers.get('x-github-request-id') || 'unknown';
      throw new Error(`GitHub dispatch failed: HTTP ${response.status}, request ${id}, scheduled ${scheduledAt}`);
    }
    const run = response.status === 200 ? await response.json() : null;
    console.log('GitHub dispatch accepted', scheduledAt, run?.html_url || `HTTP ${response.status}`);
  },
};
