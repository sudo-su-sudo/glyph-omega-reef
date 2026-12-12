# GLYPH-Ω Reef

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sudo-su-sudo/glyph-omega-reef)

The deploy link signs you into Cloudflare and deploys `worker.js`. Its `GITHUB_OWNER` and `GITHUB_REPO` variables are configured automatically.

The optional repository-dispatch secret provides crawler-triggered pulses:

1. Create a fine-grained GitHub token at https://github.com/settings/personal-access-tokens/new
2. Limit it to `sudo-su-sudo/glyph-omega-reef` and grant **Contents: Read and Write**
3. In the Cloudflare Worker dashboard, open **Settings > Variables and Secrets**, add `GITHUB_TOKEN`, and redeploy

Evolution still runs every 30 minutes through GitHub Actions without the secret.
