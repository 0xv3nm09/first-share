# Deploy — Vercel

Two deployments are possible and they are not the same thing. Read §1 before
choosing, because the difference is a real platform constraint, not a setting.

---

## 1. Which deployment you want

| | **Replay** | **Live** |
| --- | --- | --- |
| Env vars needed | **none** | registry address, builder code, keys |
| What a visitor sees | real mainnet data captured 22 Nov, dated to its capture | live clubs and holdings read from chain |
| Wallet needed | no | yes, to act |
| Works on Vercel as-is | **yes, completely** | **partly — see §3** |
| Right for | a judge opening a URL cold; the 60-second tour | after the registry is deployed |

The app chooses between them by itself: `isDemoMode()` is true whenever
`REGISTRY_ADDRESS` is unset (`src/core/club-view.ts`). There is no flag to
remember and no way to half-configure it.

**Deploy the replay first.** It costs nothing, needs no secrets, and gives a cold
reader the whole product — the Inspector, the gate refusing in writing, the
`/stack` page — on a public URL.

---

## 2. Replay deployment

```bash
npm i -g vercel
vercel login
vercel --prod            # accept the detected Next.js settings; add no env vars
```

That is the entire procedure. `vercel.json` sets `INDEXER_DB` to a `/tmp` path
so nothing attempts to write into the read-only bundle, and replay mode never
touches the database anyway.

Check afterwards:

| Page | Expected |
| --- | --- |
| `/club/replay-dollar-club` | holdings render with no wallet; a line states the capture moment |
| Inspector (`⌃` on a holding) | three tabs — Calls, Derivation, Proof |
| the buy panel | **disabled, with a written reason.** The replay was captured on a Sunday, so the gate refuses `STALE_FEED`. This is the product working |
| `/stack` | every layer's status, including what is degraded and why |

Then set the deployment URL as the repository's **Website** and put it at the
top of the README.

---

## 3. Live deployment — the honest constraint

The indexer is a `node:sqlite` read model over registry events
(`src/indexer/db.ts`). Vercel's filesystem is ephemeral: `/tmp` is writable but
is not shared between instances and does not survive a cold start.

**What that means in practice.** Live mode still *functions* — `syncRegistry`
rebuilds the read model from chain events, so a cold instance repopulates
itself. What you lose is persistence between instances: the first request to a
cold instance pays the full sync, and the cached committee briefs
(`upsertBrief`) do not survive it. For a club with a handful of proposals this
is a slow first request, not a broken app. It is not what you would run a real
service on.

Set these in the Vercel project (Settings → Environment Variables), all of them
`Production` scope:

| Variable | Value |
| --- | --- |
| `REGISTRY_ADDRESS` | the deployed `ClubRegistry` address |
| `NEXT_PUBLIC_REGISTRY_ADDRESS` | the same address |
| `DEPLOY_BLOCK` | the block it was deployed in — the sync start |
| `BUILDER_CODE` / `NEXT_PUBLIC_BUILDER_CODE` | from dashboard.base.org → Settings → Project Settings → Builder Code, **Encoded String** format |
| `RPC_URL` / `NEXT_PUBLIC_RPC_URL` | a Base mainnet endpoint — use a provider key, not the public one, under any real traffic |
| `O1_API_KEY` | optional; without it the route degrades and `/stack` says so |
| `VULTR_API_KEY` | optional; without it briefs fall back to the deterministic template |

`INDEXER_DB` is already set to `/tmp/firstshare-indexer.db` by `vercel.json`.

**If you want real persistence**, the change is contained: `src/indexer/db.ts`
is the only module that opens a database, and `getDb()` is the only entry point.
Swapping `node:sqlite` for a hosted Postgres means rewriting that one file's
query layer. Nothing else in the app knows what the storage is.

---

## 4. Keeping it deployed — do not deploy by hand

Deploying from a laptop is how the public URL ends up days behind the
repository with nobody noticing. Two ways to stop that, both about a minute:

**Connect the repository (preferred).** Vercel → the project → Settings → Git →
connect `0xv3nm09/first-share`, branch `master`. Every push deploys. No tokens
anywhere.

**Or use the workflow in this repo.** `.github/workflows/deploy-vercel.yml`
deploys on every push to `master` once three repository secrets exist —
`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. Without them it skips
with a notice rather than failing the checks tab. It also curls the resulting
URL and fails if the deployment does not return a rendered page, so a green
tick means the site is actually up rather than that a command exited zero.

Runtime configuration stays in the Vercel project's own Environment Variables
either way — not in the workflow file, where it would land in build logs.

## 5. The indexer will not keep up on the public RPC

Base produces a block about every 2 seconds — roughly 43,200 a day — and the
read model scans from `DEPLOY_BLOCK` to head. With the shipped defaults sized
for a free endpoint (100-block windows, a 300 ms pause between them) a single
day of elapsed chain costs about 430 requests and over two minutes of waiting,
and it grows every day. On an ephemeral filesystem a cold instance has no
database to resume from, so that work restarts on every cold start and never
converges: the club list would read empty or stale indefinitely.

So on any real deployment, use a provider that allows wide ranges and tell the
indexer about it:

| Variable | Public RPC default | With a real provider |
| --- | --- | --- |
| `INDEXER_WINDOW` | `100` | `10000` |
| `INDEXER_SYNC_DELAY_MS` | `300` | `0` |
| `INDEXER_MAX_WINDOWS` | `40` | `40` |

`vercel.json` already ships the right-hand column. `INDEXER_MAX_WINDOWS` is a
hard budget per request so a function can never hit its timeout — a partial
sync is a *shorter* sync, never a wrong one, because the stored high-water mark
only advances to the last contiguous successful window and the next call
resumes from there.

## 6. What not to do

- **Do not put a private key in a Vercel environment variable.** The server
  never signs anything — it returns *unsigned* transactions and the member's
  wallet signs them. There is no key for this application to hold, and adding
  one would break the property the whole design rests on.
- **Do not deploy live mode before the registry is verified on BaseScan.** A
  reader who cannot read the contract has to take the custody claim on trust,
  which is the one thing this project asks nobody to do.

## 7. The o1 route — the one remaining chance at a real buy

The first buy executed through o1 on 12 Dec (tx `0xf48ae3c9…`, block
69,526,868). It works because B20 restricts transfers to whitelisted venues
(finding F8 in [`FEEDBACK.md`](FEEDBACK.md)): SwapRouter02, UniversalRouter and
a direct pool all revert with empty data, while the quoter simulates the same
swap successfully.

**o1 is the venue this project was designed around, and it is the one that
works.** Authentication needed no key of our own: the *pre-configured shared*
bearer token for o1.exchange is published in **Coinbase's CDP Wallet-MCP
documentation** — not in Base's agent docs, which is where an earlier revision
of this file sent readers. That pointer was wrong and is corrected here rather
than quietly edited out.

`src/core/route-builder.ts` already spoke that exact API — `POST
https://api.o1.exchange/api/v2/order`, `networkId`, `signerAddress`, bearer
auth — so bringing the buy up was configuration, not code.

Two things bit on the way through, both written up as findings F9 and F10 in
[`FEEDBACK.md`](FEEDBACK.md): the order is denominated in the **quote token**
(ETH here, so `uiAmount: 1` builds a one-*ETH* purchase, not one share), and
the suggested `maxFeePerGas` came back below the prevailing Base fee and had to
be raised at signing. Read both before building an order.

**Test it before spending anything.** Building an order returns *unsigned*
transactions; nothing moves until they are signed. From a terminal with
ordinary internet access:

```bash
curl -s -X POST https://api.o1.exchange/api/v2/order \
  -H 'content-type: application/json' \
  -H "authorization: Bearer $O1_API_KEY" \
  -d '{"networkId":"8453",
       "signerAddress":"0xFf54BDBE47ddf41F32f130fcF14D98503ea825a6",
       "tokenAddress":"0xb20000000000000000000078ee7ce2fE4908108C",
       "uiAmount":"1.00","direction":"buy","slippageBps":100,
       "mevProtection":true,
       "quoteTokenAddress":"0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"}' | head -c 600
```

- **A JSON body with a `transactions` array** means o1 will route USDC→NVDAc,
  and the buy path can run. Set `O1_API_KEY` locally and on Vercel, then buy
  through the app so the transaction carries the Builder Code.
- **An error, or a route that reverts when signed**, means o1 is not whitelisted
  either, and F8 stands as written — which is still a finding worth reporting,
  just not a buy.

Either way the honest state is already documented, so nothing needs rewriting
if it fails.
