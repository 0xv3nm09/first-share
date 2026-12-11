# Deploy — Vercel

Two deployments are possible and they are not the same thing. Read §1 before
choosing, because the difference is a real platform constraint, not a setting.

---

## 1. Which deployment you want

| | **Demo** | **Live** |
| --- | --- | --- |
| Env vars needed | **none** | registry address, builder code, keys |
| What a visitor sees | real mainnet data captured 22 Nov, dated to its capture | live clubs and holdings read from chain |
| Wallet needed | no | yes, to act |
| Works on Vercel as-is | **yes, completely** | **partly — see §3** |
| Right for | a judge opening a URL cold; the 60-second tour | after the registry is deployed |

The app chooses between them by itself: `isDemoMode()` is true whenever
`REGISTRY_ADDRESS` is unset (`src/core/club-view.ts`). There is no flag to
remember and no way to half-configure it.

**Deploy the demo first.** It costs nothing, needs no secrets, and gives a cold
reader the whole product — the Inspector, the gate refusing in writing, the
`/stack` page — on a public URL.

---

## 2. Demo deployment

```bash
npm i -g vercel
vercel login
vercel --prod            # accept the detected Next.js settings; add no env vars
```

That is the entire procedure. `vercel.json` sets `INDEXER_DB` to a `/tmp` path
so nothing attempts to write into the read-only bundle, and demo mode never
touches the database anyway.

Check afterwards:

| Page | Expected |
| --- | --- |
| `/club/demo-dollar-club` | holdings render with no wallet; a line states the capture moment |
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

## 4. What not to do

- **Do not put a private key in a Vercel environment variable.** The server
  never signs anything — it returns *unsigned* transactions and the member's
  wallet signs them. There is no key for this application to hold, and adding
  one would break the property the whole design rests on.
- **Do not deploy live mode before the registry is verified on BaseScan.** A
  reader who cannot read the contract has to take the custody claim on trust,
  which is the one thing this project asks nobody to do.
