# GLYPH-Ω Reef

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/sudo-su-sudo/glyph-omega-reef)

The deploy link signs you into Cloudflare and deploys `worker.js`. Its `GITHUB_OWNER` and `GITHUB_REPO` variables are configured automatically.

The optional repository-dispatch secret provides crawler-triggered pulses:

1. Create a fine-grained GitHub token at https://github.com/settings/personal-access-tokens/new
2. Limit it to `sudo-su-sudo/glyph-omega-reef` and grant **Contents: Read and Write**
3. In the Cloudflare Worker dashboard, open **Settings > Variables and Secrets**, add `GITHUB_TOKEN`, and redeploy

Evolution still runs every 30 minutes through GitHub Actions without the secret. Each successful generation is also saved under a `reef-gen-N` Git tag. Tags point directly to the complete commit, so a later branch mistake does not erase the tagged snapshot.

## Protecting recoverable history

The workflow never force-pushes and stops if it cannot read the existing DNA. For additional protection, open [repository rulesets](https://github.com/sudo-su-sudo/glyph-omega-reef/settings/rules) and create:

- A branch ruleset for `main` that blocks deletion and force pushes.
- A tag ruleset for `reef-gen-*` that blocks updates and deletions.

Do not add bypass actors if you want these rules to apply to repository administrators too. Repository owners can still delete or disable the entire repository; keep an independent mirror or clone for protection against that.

To keep a local full-history mirror, run `git clone --mirror https://github.com/sudo-su-sudo/glyph-omega-reef.git` and periodically run `git remote update` inside that mirror.
