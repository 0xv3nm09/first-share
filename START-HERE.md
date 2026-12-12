FIRST SHARE — FINAL DELIVERABLES
Prepared 12 December 2026

START HERE
  1. README.md            the product, the numbers, and the 60-second tour
  2. https://first-share.vercel.app   the live app — club 1 is the first real club
  3. docs/BUILD_LOG.md    the dated trail, including the days things went wrong

WHAT EACH THING IS
  src/                    the app — Next.js 16, TypeScript, viem/wagmi
  contracts/              ClubRegistry.sol — deployed on Base mainnet, holds no funds
  docs/ARCHITECTURE.md    trust zones, the seven-refusal gate, lint boundaries
  SYSTEM_CARD.md          hard guarantees, one-command check each
  docs/EVIDENCE.md        criterion → claim → command, nothing taken on trust
  docs/DESIGN.md          the interface system and how to extend it
  docs/RUN-GUIDE.md       zero to running, zero-key path first
  docs/DEPLOY-VERCEL.md   deploying, and the replay/live platform difference
  docs/BUILD_LOG.md       dated trail, written as the work happened
  docs/media/             the banner (README) and the technical poster
  evidence/               machine artifacts — tests.json, attribution.json
  scripts/shoot.mjs       responsive QA — every page at 1280px and 360px
  scripts/gen-posters.py  the poster generator (facts.py feeds it real numbers)

UPDATED TODAY (12 Dec)
  docs/media/             both images are the final versions
  production              https://first-share.vercel.app serves the latest build
  on-chain                club 1 buy executed — tx 0xf48ae3c9…, receipt-verified

HONEST NOTES
  Live values on the site are read from chain at request time — snapshots,
  not permanent performance claims.
  The $1 buy executed through o1, a whitelisted venue: B20 tokens revert
  transfers initiated by other venues, so o1 is the one execution route and
  the fallback is unreachable by design.
  Judging weights (50/25/25) are assumed, not published.
  Two clubs appear on the leaderboard: id 0 was created before the Builder
  Code was registered and is not dashboard-attributed; id 1 is. Both are real.
