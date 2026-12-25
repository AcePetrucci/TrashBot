# Hosting options for an always-on bot

Type: research
Status: resolved
Blocked by: —

## Question

The bot is one Node process (Effect v4, TypeScript) that holds a Discord gateway connection all the time. It needs no public HTTP endpoint. Traffic is a few servers of friends: tiny CPU, under 256 MB of memory.

Find the hosting options that meet the map's criteria:

- $0 per month preferred, up to about $5 allowed. Give the real monthly cost for this workload, and whether a free tier allows a process that never sleeps.
- Deploy on `git push` (or one CLI command), with no server to maintain.
- **One fast step from a PC to stop production and to start it again**, for example a CLI command or a dashboard toggle. Name the exact command or action.
- Logs readable from the PC.
- A persistent volume, if the provider has one: a SQLite database on the host depends on it.

Candidates to check at least: Fly.io, Railway, Render, Koyeb, Northflank, Oracle Cloud free tier, a small VPS (Hetzner or similar) with a deploy tool. Rule out any that cannot hold a long-lived outbound WebSocket, and say why.

Primary sources only: the providers' pricing and docs pages. Date every price.

This gates the hosting and database ticket.

## Answer

All facts checked 2026-12-25 against the providers' own pages, except where marked **unverified**.

### Verdict

- **Fly.io, Free plan** is the strongest fit on paper. A 256 MB always-on Machine costs $2.19/month, and the Free plan covers $5 of usage each month. A card is required. It has volumes, a clean stop/start CLI, and 7 days of logs.
- **Railway, Free plan** costs $0 with no card. Its docs say a bot with an open WebSocket stays awake. The limits are tight: no "Always" restart policy (10 restarts on failure), 3-day logs, a 0.5 GB volume, and services stop when the $5 credit runs out.
- **Railway, Hobby** is the same platform for a flat $5/month (this workload fits in the included $5). It removes the Free plan limits.
- **Northflank, Sandbox** is free and "always on, no sleeping", with volumes. A card is required. The smallest plan price and the free-tier plan limits are not on the live pricing page.
- Render, Koyeb and Hetzner fail on cost or on sleep rules. Oracle Always Free costs $0 but is a server to maintain, and it can reclaim an idle VM.

### Comparison

| Provider | Monthly cost, this workload | Always-on on free tier? | Deploy | Stop / start from PC | Logs from PC | Volume + cost |
|---|---|---|---|---|---|---|
| Fly.io (Free plan) | $0 (≈$2.19 + volume inside $5 allowance) | Yes | GitHub Actions running `flyctl deploy --remote-only`, or `fly deploy` | `fly machine stop <id> -a <app>` / `fly machine start <id> -a <app>` | `fly logs -a <app>`; 7-day search (beta) | Yes, $0.15/GB/month; Free plan cap 5 GB |
| Railway (Free) | $0 (≈$2-3 of the $5 credit, **estimate**) | Sleeps after 5-10 min of no *outbound* traffic; a WebSocket keeps it awake | GitHub auto-deploy on push, or `railway up` | `railway down -y` / dashboard "Redeploy" (or `railway redeploy -y`, **unverified** after `down`) | `railway logs`; 3-day history | Yes, 1 volume, 0.5 GB max |
| Railway (Hobby) | $5 flat (usage under the included $5) | Yes | Same | Same | `railway logs`; 7-day history | Yes, $0.15/GB/month, 5 GB max |
| Northflank (Sandbox) | $0 (within "$20/mo of resources") | Yes, "Always on, no sleeping" | Git repo link with CI/CD | Dashboard pause/resume or scale to 0; CLI `northflank pause service` / `resume service` (**flags unverified**) | Dashboard; `northflank get service logs` | Yes ("Volumes and persistence" included); $0.11657/GiB/month on paid |
| Oracle Always Free | $0 | Yes, but idle VMs "may be reclaimed" | You build it (SSH, Docker, a deploy tool) | `ssh` + `systemctl stop/start` or `docker stop/start` | `ssh` + `journalctl` / `docker logs` | 200 GB block storage free |
| Render | $7 (cheapest paid worker) | No: workers have no free tier | — | — | — | $0.25/GB, not on free |
| Koyeb | $29+ (Pro plan) for new users | No: free instance is web-only and scales to zero | — | — | — | Not on eco/free instances |
| Hetzner VPS | From €5.49 excl. VAT | n/a | — | — | — | — |

### Notes per provider

**Fly.io**
- Free plan: "$5 of usage every month once you add a card". Personal orgs only. Limits: 3 Machines, 5 GB volumes, 1 member. Usage above $5 moves the org to Developer (pay as you go, no monthly fee). New accounts also get $1 one-time credit for 7 days without a card.
- shared-cpu-1x, 256 MB, started all month: $2.19. 512 MB: $3.69. Volumes: $0.15/GB/month, billed also when the Machine is stopped. Snapshots: first 10 GB free.
- A shared IPv4 is free. The bot needs no inbound HTTP, so the app can run with no `[http_service]` section.
- Stop/start: `fly machine stop` and `fly machine start` take Machine IDs; without a terminal, the ID is required. Do not use `fly scale count 0`: the docs say "Scaling down destroys Machines".
- A deploy does not start a stopped Machine (Fly community staff answer, not a docs page). This is good for the dev workflow: a push while prod is stopped does not start a second bot. It also means a deploy alone never brings prod back.
- Git push deploy is through GitHub Actions with a `FLY_API_TOKEN` secret from `fly tokens create deploy`. The docs show no native GitHub integration.
- Logs: 7-day retention; log search is beta.
- Sources: https://docs.fly.io/about/pricing, https://docs.fly.io/flyctl/machine-stop/, https://docs.fly.io/flyctl/scale-count/, https://docs.fly.io/launch/continuous-deployment-with-github-actions/, https://docs.fly.io/monitoring/search-logs, https://community.fly.io/t/suspended-machines-are-stopped-on-new-deploy/24592

**Railway**
- Free plan: "$5 of resource usage each month", no card. Raised from $1 on 2026-12-04. Caps per service: 0.5 GB RAM, 1 vCPU, 1 volume of 0.5 GB.
- Sleep: "Sleep is triggered by outbound inactivity". The Free plan page names "a bot with an open WebSocket" as a service that stays awake. The Discord gateway heartbeat is outbound, so the bot should stay up. The changelog still says always-on services need a paid plan. That wording is a policy risk, not a technical one.
- Free plan limits that matter: restart policy "Always" is not available, and "On Failure" stops after 10 restarts. Railway picks the region for services without a volume. Log history is 3 days. "When the $5 runs out, your services stop until the next billing cycle".
- Cost: usage is billed per second on real use. RAM ≈ $10/GB/month, CPU ≈ $20/vCPU/month. A Node process near 150 MB with near-idle CPU lands near $2-3/month. This is an **estimate**; measure it after deploy.
- Hobby: $5/month with $5 usage included; you pay the excess. Always-on, unlimited restarts, 7-day logs, 5 GB volumes at about $0.15/GB/month.
- Stop/start: `railway down -y` removes the latest deployment, not the service. To start again, the docs name `railway up`, which uploads the *local directory* (so it would deploy dev code). The safe start is the dashboard "Redeploy" on the last deployment. Whether `railway redeploy -y` works after `down` is **unverified**. `railway scale <region>=0` exists too, but its full-stop behavior is not documented.
- Sources: https://railway.com/pricing, https://docs.railway.com/pricing/free-plan, https://docs.railway.com/reference/pricing/plans, https://railway.com/changelog/2026-12-04-free-plan-5-dollars, https://docs.railway.com/reference/app-sleeping, https://docs.railway.com/deployments/restart-policy, https://docs.railway.com/cli/down, https://docs.railway.com/cli/redeploy, https://docs.railway.com/cli/scale, https://docs.railway.com/reference/cli-api

**Northflank**
- Sandbox tier: "Up to $20/mo of resources on Northflank Cloud", "2 services, 2 jobs, and 1 database", "Always on, no sleeping". "A valid payment method is required to help prevent abuse." What happens above $20 is not stated.
- The compute-plan docs list `nf-compute-10` (0.1 vCPU, 256 MB), but the live pricing table starts at `nf-compute-50` ($12/month). Older Northflank pages give about $2.70/month for `nf-compute-10`. Whether the Sandbox allows that plan, and its current price, are **unverified**.
- Scale to 0 makes the service unavailable. With CI on, it still builds new commits; with CD on, scaling up deploys the latest build. Pause is an API call (`POST .../services/{id}/pause`, `.../resume` with `instances`). The CLI form `northflank pause service --projectId <p> --serviceId <s>` comes from a Northflank guide; the exact flags are **unverified**.
- Volume price: $0.11657/GiB/month. Volume size limits on Sandbox are not stated.
- Sources: https://northflank.com/pricing, https://northflank.com/docs/v1/application/billing/resource-plans-and-quotas, https://northflank.com/docs/v1/application/scale/scale-instances, https://northflank.com/docs/v1/api/project/services/pause-service, https://northflank.com/docs/v1/api/project/services/resume-service, https://northflank.com/docs/v1/api/project/services/get-service-logs

**Oracle Cloud Always Free**
- Ampere A1: 1,500 OCPU hours and 9,000 GB hours per month, "equivalent to 2 OCPUs and 12 GB of memory". Or two AMD E2.1.Micro VMs (1/8 OCPU, 1 GB). 200 GB block storage.
- Reclamation: a VM counts as idle when, over 7 days, 95th-percentile CPU is under 20%, network is under 20%, and (A1 only) memory is under 20%. A small bot meets all three, so Oracle "may" reclaim it. Whether a Pay As You Go upgrade removes this risk is **unverified**.
- It holds a WebSocket without problems, but it fails "no server to maintain": OS patches, a process manager, and a deploy tool are yours.
- Source: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm

### Ruled out

- **Render**: background workers have no free instance ("Other service types don't support Free instances"). Free web services spin down after 15 minutes without *inbound* traffic, which kills a gateway bot. Cheapest paid worker: $7/month, over budget. https://render.com/docs/free, https://render.com/pricing
- **Koyeb**: the free instance is web-service only, "can't be used as a" Worker, and scales to zero after 1 hour without traffic. The live pricing page lists only Pro ($29/month) and up; third-party sources say Starter closed to new users in February 2026 (**unverified** on a Koyeb page). Volumes are preview-only and not on eco or free instances. https://www.koyeb.com/docs/reference/instances, https://www.koyeb.com/pricing, https://www.koyeb.com/docs/reference/volumes
- **Hetzner (and similar VPS)**: cheapest cloud plan starts at €5.49/month excl. VAT, over $5 after VAT, and it is a server to maintain. IPv4 cost not shown on the page. https://www.hetzner.com/cloud

### Points for the hosting + database decision

- SQLite on the host needs a volume: Fly (up to 5 GB free-plan cap), Railway (0.5 GB on Free), Northflank (size unstated). On Railway Free, a volume also fixes the region.
- The stop/start step is cleanest on Fly (two CLI commands, deploys do not restart a stopped bot). On Railway the "start" step is a dashboard click or an unverified CLI path.
- Fly and Northflank need a card on file; Railway Free does not.
