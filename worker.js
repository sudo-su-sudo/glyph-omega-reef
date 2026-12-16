// Set secrets/vars: GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const ua = request.headers.get('user-agent') || '';
    const rawUrl = `https://raw.githubusercontent.com/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/main/index.html`;

    if (url.pathname === '/health') {
      const checks = {
        repositoryConfigured: Boolean(env.GITHUB_OWNER && env.GITHUB_REPO),
        githubTokenConfigured: Boolean(env.GITHUB_TOKEN),
        sourceAvailable: false
      };

      if (checks.repositoryConfigured) {
        try {
          const source = await fetch(rawUrl, { cf: { cacheTtl: 60, cacheEverything: true } });
          checks.sourceAvailable = source.ok;
          checks.sourceStatus = source.status;
        } catch {
          checks.sourceStatus = 'unreachable';
        }
      }

      const healthy =
        checks.repositoryConfigured &&
        checks.githubTokenConfigured &&
        checks.sourceAvailable;
      return Response.json(
        { status: healthy ? 'ok' : 'degraded', checks },
        { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    let observer = 'HUMAN';
    if (/googlebot|bingbot|duckduckbot|applebot/i.test(ua)) observer = 'SEARCH_BOT';
    else if (/gptbot|claudebot|ccbot|oai-searchbot|perplexity/i.test(ua)) observer = 'AI_BOT';
    else if (/bot|crawl|spider|curl|wget/i.test(ua)) observer = 'AMBIENT_BOT';

    const res = await fetch(rawUrl, { cf: { cacheTtl: 60, cacheEverything: true } });
    if (!res.ok) {
      console.error(`Reef source fetch failed: ${res.status}`);
      return new Response('Reef source is temporarily unavailable.', {
        status: 502,
        headers: { 'Cache-Control': 'no-store' }
      });
    }
    const body = await res.text();
    const etag = res.headers.get('etag') || '"gen-live"';
    const shouldDispatch =
      Boolean(env.GITHUB_TOKEN) &&
      (url.pathname === '/' || url.pathname.startsWith('/tx/'));

    if (shouldDispatch) {
      ctx.waitUntil((async () => {
        const dispatch = await fetch(`https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/dispatches`, {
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
        });
        if (!dispatch.ok) {
          const details = (await dispatch.text()).slice(0, 300);
          console.error(`GitHub dispatch failed: ${dispatch.status} ${details}`);
          return;
        }
        console.log(`GitHub dispatch accepted: ${observer} ${url.pathname}`);
      })().catch((error) => {
        console.error('GitHub dispatch request failed:', error);
      }));
    }

    return new Response(body, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        ETag: etag,
        'X-Observer-Class': observer,
        'X-Pulse-Requested': shouldDispatch ? 'true' : 'false'
      }
    });
  }
};
