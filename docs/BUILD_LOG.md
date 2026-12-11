# Build log — dated

The competition's build-in-public award wants a dated trail. This is the in-repo one; the
day-by-day narrative lives alongside the code in the project doc set. Newest last.

- **2026-11-22** — Repo created. Deterministic market-state core (universe fetch, 26 h staleness
  bound, multiplier-true string arithmetic), ERC-8021 attribution helper byte-verified against
  the official docs, `ClubView` contract + cold-start replay fixture, FR-12 module boundaries
  enforced by ESLint. 28 tests.
- **2026-11-22** — Full v1 in one day: SQLite indexer over registry events, three-model committee
  pipeline (scout → validate → explain → numeric check → localise), o1 + Aerodrome route
  builders, gated buy flow, all pages, OG share cards. Independent code review found 5 criticals;
  all fixed same night — the headline: one fail-closed gate instead of three weaker inline ones,
  and chain-verified receipts (no client-claimed buy is ever recorded).
- **2026-11-24** — Independent day-2 review: engine good, surface thin. Cut the nine-surface spec
  to Inspector + Console + landing. Region-neutral branding sweep; demo club renamed.
- **2026-11-25** — Deadline extended to 12 Dec; two partners joined the track. Found and fixed a
  real credibility bug: the demo replay aged against the wall clock and told a Wednesday visitor
  the market was closed for the weekend. Replays now render as of their capture moment.
- **2026-11-28** — Full UI/UX pass, verified by rendering every page at 1280 px and 360 px:
  stacked ledger records under 560 px (zero horizontal overflow), fixed unstyled action panels,
  RTL bidi fixes, one primary action per screen. Screenshot harness added (`scripts/shoot.mjs`).
- **2026-11-29** — Consolidated review verified the uncomfortable truth: the code had never
  touched a blockchain. Working tree committed; ordering changed to deploy-first.
- **2026-11-30** — Inspector shipped: one drawer, three tabs (Calls · Derivation · Proof),
  server-assembled evidence bundles, triggers on every holding. Honest refusal for feedless
  tokens: only NAV-fed stocks pass the gate, and the others are refused as
  `NO_REFERENCE_PRICE` — not with a false weekend story.
- **2026-12-11** — Submission day. Single-language refactor finished; broken tests fixed;
  README rewritten; private repo published; deploy runbook and submission pack written. The
  mainnet deploy and the first attributed transactions are the final step.

- **2026-12-11 (later)** — Repo audit against the house standard, with the
  toolchain finally running in a clean environment rather than only on the
  build machine. That immediately paid: the suite was 79/80, not 80/80, because
  one test reached the live Coinbase API and so passed or failed depending on
  where it ran. Behind it was a real defect — a market-data outage fell past
  every handled case to a generic 500 that also relayed the raw upstream error
  to the client, in a product whose whole claim is that it refuses in writing.
  Fixed: `MarketDataError` on every failure path, `503 MARKET_DATA_UNAVAILABLE`
  with plain-language copy, internal text logged rather than returned. Suite is
  now 82 and hermetic. Added the banner and technical poster (every figure read
  from source by `scripts/facts.py`, which refuses to render from a red run),
  the `competition/` folder, architecture, system card, evidence map and
  feedback docs, a CI workflow that asserts the custody and model-boundary
  guarantees rather than just lint, and an honest Vercel runbook. Fixed the
  screenshot harness, which was hardcoded to one laptop's filesystem and
  pointed at a club id and a language page that no longer exist — and which
  cheerfully photographed Next's error boundary and reported ok, because an
  error page does not overflow. It now asserts each page really rendered. Ten
  screenshots, zero horizontal overflow at 1280 px and 360 px. Removed the
  duplicate Connect-wallet button from the club page.

Tests at time of writing: **82 TypeScript** (`npm run evidence`, recorded in
`evidence/tests.json`) + 16 Solidity, all green.
