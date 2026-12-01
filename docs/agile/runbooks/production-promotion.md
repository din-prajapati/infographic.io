---
title: Production promotion
type: runbook
tags: [deploy, railway, production]
updated: 2026-11-30
---

# Production promotion

Since **2026-11-30** production does not deploy on merge.

| Environment | Railway trigger branch | Deploys when |
|---|---|---|
| staging | `main` | every push / merge to `main` |
| production | `release/production` | `release/production` moves |

`release/production` was created at `4334eab`, the commit production served at the time. See [BL-57](../BACKLOG.md).

## Promote

1. Pick the `main` commit to release and confirm staging serves it and is healthy:
   `curl -s https://infographic-production-staging.up.railway.app/api/v1/health` → `commitSha` matches, `db` is `connected`.
2. Clear that release's gates. For the V3 release: BL-54 migration check, BL-56 acceptance sweep, one real rental poster checked visually.
3. Fast-forward — never force:
   ```bash
   git fetch origin
   git push origin <sha>:refs/heads/release/production   # rejected unless it is a fast-forward
   ```
4. Production runs `preDeployCommand` (`npm run db:deploy`): migrations are applied before the new build starts.
5. Watch production swap: `curl -s https://app.buildographic.com/api/v1/health` until `commitSha` is the new commit and `uptime` has dropped. Deploys take 3–5 minutes; a probe before the swap measures the old build.
6. Run post-deploy operator steps one command at a time, verified at the data layer (for the V3 release: `seed-premium-templates.ts --refresh --dry-run`, then `--refresh`, then `update-template-images.ts` — the refresh resets template images to SVG stubs, the second script restores them).
7. A failed build leaves the previous deployment serving. On 2026-11-30 Railway's builder timed out (`DeadlineExceeded`) on a same-code rebuild; production kept serving. Retry the build only when there is new code to ship.

## Resume automatic production deploys

Railway → project `infographic-ai` → **production** → service → Settings → Source: set the branch back to `main`. Update this runbook, `deploy.yml`'s header and BL-57 when you do.
