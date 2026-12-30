# How a new version goes live

```
branch -> pull request -> checks on GitHub -> merge to main -> Vercel builds, and waits for the checks -> live -> tag -> release
```

If a check fails, Vercel does not give the new version to the visitors. The old version stays live.

## Set up once

1. **GitHub**: Settings > Rules > Rulesets > New branch ruleset for `main`. Require a pull request (0 approvals) and the checks `Code and tests`, `Package security` and `Docker and attacks`. Block force pushes.
2. **GitHub**: Settings > Advanced Security. Turn on Dependabot alerts, Dependabot security updates, secret scanning with push protection, private vulnerability reporting, and CodeQL (default setup).
3. **Vercel**: Create New > Project, choose this repository, press Deploy. `vercel.json` has all settings. No environment variables are needed.
4. **Vercel**: Settings > Build and Deployment > Deployment Checks > Add Checks > GitHub. Choose the same three checks.
5. **Vercel**: Firewall. Add one rate limit rule: path starts with `/api/`, 300 requests in 60 seconds for each IP address, answer 429. Set Bot Protection to Log first.
6. **GitHub**: Settings > Secrets and variables > Actions > Variables. Add `LIVE_URL` with the address of the website. Then Actions > Live website > Run workflow.
7. **Render**: if the old website stays there, set Auto-Deploy to "After CI Checks Pass".

## Every new version

1. New branch. Change the code, and the version with `npm version minor --no-git-tag-version` (or `patch` for a small fix).
2. Push the branch and open a pull request. Vercel makes a test address for it.
3. When all checks are green and the test address looks right, merge.
4. Actions > Live website > Run workflow.
5. Tag it. GitHub makes the release.

```bash
git switch main && git pull
git tag -a v1.1.0 -m "MarketPulse 1.1.0"
git push origin v1.1.0
```

## Go back to the old version

1. **Vercel**: open the project, press **Instant Rollback** on the production deployment, and confirm. The free plan can go back one version.
2. Undo the change in git too: on the merged pull request press **Revert**, and merge the new pull request.
3. After a rollback, Vercel does not put new versions live by itself. Promote the repaired version by hand in Deployments.

Saved stocks and numbers of the visitors are in their own browser, so a rollback does not delete them.

## During an attack

- Vercel stops large network attacks by itself.
- Too many visits at once: Firewall > **Attack Mode**. Each visitor gets a short browser check. Turn it off afterwards.
- One address asks too much: Firewall > block the IP address.
- Look at Usage each week. The free plan has a monthly limit. When it is used up, the website can stop until the next period.
- The free plan is for personal, non-commercial use only. With paid adverts or paying customers, the Pro plan is needed.
