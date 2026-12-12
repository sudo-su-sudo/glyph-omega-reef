// Set secrets/vars: GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const ua = request.headers.get('user-agent') || '';

    let observer = 'HUMAN';
    if (/googlebot|bingbot|duckduckbot|applebot/i.test(ua)) observer = 'SEARCH_BOT';
    else if (/gptbot|claudebot|ccbot|oai-searchbot|perplexity/i.test(ua)) observer = 'AI_BOT';
    else if (/bot|crawl|spider|curl|wget/i.test(ua)) observer = 'AMBIENT_BOT';

    const rawUrl = `https://raw.githubusercontent.com/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/main/index.html`;
    const res = await fetch(rawUrl, { cf: { cacheTtl: 60, cacheEverything: true } });
    const body = await res.text();
    const etag = res.headers.get('etag') || '"gen-live"';

    if (
      env.GITHUB_TOKEN &&
      (url.pathname === '/' || url.pathname.startsWith('/tx/'))
    ) {
      ctx.waitUntil(
        fetch(`https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/dispatches`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.GITHUB_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'GLYPH-OMEGA-Diode',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            event_type: 'crawler_pulse',
            client_payload: { observer, path: url.pathname }
          })
        })
      );
    }

    return new Response(body, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        ETag: etag,
        'X-Observer-Class': observer
      }
    });
  }
};
