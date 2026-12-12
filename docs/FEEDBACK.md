# Build feedback — what went wrong, and what it cost

Written during the build rather than at the end. Two kinds of entry: friction in
the platforms and documentation this project depends on, and defects in our own
code that reality found and tests had not.

Severity: **S1** cost a day or would have shipped broken · **S2** cost hours ·
**S3** a papercut worth reporting.

---

## Part 1 — Platform and documentation friction

### F1 · `paused()` does not exist on B20 tokens, and reverts — S1

**Expected:** the OpenZeppelin convention, a `paused()` bool view.
**Actual:** B20 contracts expose `pausedFeatures()` returning `string[]`. A call
to `paused()` reverts with the OZ pause selector.
**Impact:** our fail-closed gate read `paused()`, got a revert, correctly
treated "unknown" as unsafe — and therefore **silently refused every single
token in the universe**. The gate was working perfectly and the product was
entirely non-functional. Tests passed throughout, because they stubbed the read.
**How it was found:** probing mainnet directly, not from documentation and not
from tests.
**Fix:** `src/core/pause.ts` reads `pausedFeatures()` and treats a non-empty
array as paused.
**Suggestion:** the tokenized-stocks API returns a `paused_features` field, and
the on-chain surface is `pausedFeatures()`. Neither the API reference nor the
B20 page states that the familiar `paused()` is absent. One sentence —
"`paused()` is not implemented; use `pausedFeatures()`" — would have saved a
day, and anyone porting an OZ-shaped integration will hit this.

### F2 · Builder Code registration is not where the obvious guess puts it — S2

**Expected:** `base.dev`, which is where a developer looks first.
**Actual:** registration is on the Base Dashboard (`dashboard.base.org`), and
the code lives under **Settings → Project Settings → Builder Code**, where the
format selector must be switched to **Encoded String** to get the hex suffix.
**Suggestion:** the spec pages describe the byte layout thoroughly and say
comparatively little about where a human obtains the code. A single "where to
get your code" line at the top of the Builder Codes index would do it.

### F3 · wagmi's config-level `dataSuffix` is silently not applied — S1 if missed

A `dataSuffix` set in `createConfig` is **not** applied to connector-client
transactions (wagmi #5248). It must be passed on every `useWriteContract` /
`useSendTransaction` call.

**Why this one is dangerous:** it fails silently and in the direction that
costs the most. Everything works; transactions confirm; the integration looks
correct. The only symptom is that the transactions are unattributed — which, in
a competition scored half on attributed traction, is indistinguishable from not
having built the product. We pass it per call in `src/app/create/page.tsx` and
`src/app/_components/club-actions.tsx`, and then assert the suffix decodes back
to our code before signing, because an integration this easy to get silently
wrong deserves an assertion rather than a convention.

### F4 · Most of the tokenised universe has no official NAV feed — S2

**Expected:** a `nav_price` on a token means a price we can rely on.
**Actual:** only a minority of minted stocks have an official Chainlink NAV
feed. Our first implementation refused the rest as `STALE_FEED` — which told
users a false story about weekend closure for tokens that had never had a
reference price at all.
**Fix:** `NO_REFERENCE_PRICE` became a refusal reason of its own, and
`GET /nav-feeds` (documented 25 Nov) is folded into the universe fetch as
additive enrichment that degrades rather than blocks.
**Suggestion:** the universe response would be easier to consume correctly if
feed availability were a field on the token rather than a separate endpoint —
the natural implementation of "price it if it has a price" gets this wrong.

### F5 · Error-contract `code` is a service code, not an HTTP status — S3

`{code, message}` where `code` is 3/5/14 for 400/404/503. Reasonable, and
easy to misread as an HTTP status on first integration. The JSON also omits
default-valued scalars, so an absent field means "zero or false", not "unknown"
— a distinction that matters when the field is a multiplier.

### F6 · The submission form still shows the pre-extension deadline — S2

The season was extended from 5 Dec to **12 Dec 2026, 23:59 UTC**; the FAQ and
the Official Rules both say 12 Dec. The application form's conditions still read
"Ends December 5, 2026, 11:59pm EST". Someone reading only the form either
submits a week early or concludes they have missed it entirely.

### F7 · Headline partner prizes are launch-gated, and the condition is only in the briefs — S2

The track advertises roughly $48,000 of partner prizes. Reading the partner
briefs in full shows that ~$45,000 of it pays for a coin launched on that
partner's own launchpad. A project that deliberately launches no token — as this
one does, because that is what makes it non-custodial — cannot reach any of it.

Not a complaint about the partners, whose briefs say so plainly. It is a note
that the condition lives one click past the number, and that a team choosing a
track from the headline figures will choose wrongly. We did, in November, and
only found it on 8 December, having planned a month of work around a number
that was conditional.

### F8 · B20 tokens venue-restrict transfers, and nothing says so — S1

**Expected:** a token that quotes is a token you can swap. QuoterV2 simulates
USDC→NVDAc and returns a price, so the route is good.
**Actual:** three independent routes — SwapRouter02, UniversalRouter and a
direct pool — all revert with **empty data** on the identical swap the quoter
had just simulated successfully.

**Why it took so long to read correctly.** An empty revert from one router
looks like a bad integration: wrong ABI, wrong path encoding, a stale
allowance. We re-derived the calldata, compared it byte-for-byte against
transactions that had worked, re-set the Permit2 allowance after its expiry
proved unusable, and tried a third venue. The same empty revert from three
venues, against a quoter that says yes, is not an integration bug — it is a
transfer hook rejecting a sender that is not on a whitelist.

**Resolution — o1 is on the whitelist.** The finding stands, but its
consequence is narrower than it first looked. o1 Exchange *is* a permitted
venue: the first real buy executed through it on 12 Dec, tx
[`0xf48ae3c9…`](https://basescan.org/tx/0xf48ae3c941aaed6aad8b90645908cee2ebac0b03e9ba1e31ef9340014f2c3b7e)
in block 69,526,868, 0.00677517 NVDAc received and receipt-verified into the
ledger. So the route builder's "o1 primary" design was the only executable one
available — luck rather than foresight, and worth saying plainly.

**Impact:** there is **one execution venue, not two.** The Aerodrome fallback is
unreachable by design, so the degraded path exists on paper only; if o1 is down
the gate refuses rather than routing elsewhere. That is the safe failure, but it
is a single point of execution and the documents say so rather than claiming
redundancy they do not have.

**Suggestion, and it is the most valuable one in this document.** The
tokenized-stocks API returns `paused_features` per token but nothing about
which venues may initiate a transfer, and the quoter will happily price a swap
that the token will refuse. Either the API should expose the permitted venues
alongside `paused_features`, or the revert should carry a reason string. As it
stands the first signal a builder gets is an empty revert on mainnet, after
spending gas, with every local check green — and the natural conclusion is that
their own code is wrong.

The probes that established it are listed in
[`../scripts/README.md`](../scripts/README.md).

---

### F9 · `uiAmount` is denominated in the quote token, and the default is not dollars — S1

**Expected:** `uiAmount` on a buy order means "this much of the thing I am
buying", or failing that, this many dollars.
**Actual:** it means **this much of `quoteTokenAddress`** — and when that field
is omitted the default is ETH, not USD. Our first hand-built order left it out
and asked for `uiAmount: 1`, which priced as **one ETH** of NVDAc, three to four
thousand dollars, rather than one share or one dollar. Re-quoted at `0.0006` ETH
it came to about two dollars, which is what we meant.

**Why it is dangerous rather than merely confusing.** The request is accepted,
the quote returns, and the unsigned transactions are well-formed. Nothing fails.
The only signal that the number means something other than what you assumed is
the magnitude of the result — and if the wallet holds enough, a signature spends
it.

**What it means for this codebase.** `src/core/route-builder.ts` sends
`quoteTokenAddress: USDC_BASE` explicitly, so its `uiAmount` genuinely is
dollars and the in-app path is correct by construction rather than by luck. The
gap is that the in-app path has not been exercised end to end against o1: the
buy on record was hand-built and ETH-quoted. A USDC-quoted order for a B20 token
may route differently, and until a club buy runs through the app we are claiming
the venue is proven, not the button. Both statements are on `/stack`.

**Suggestion.** Make the field self-describing (`uiAmountQuoteToken`), or return
the resolved both-sides amounts in the quote response so an integrator can assert
against the side they meant before signing. A denomination inferable only from a
second, optional field is a denomination that will be inferred wrong — and
defaulting that field to ETH makes the failure expensive.

### F10 · o1's suggested gas cap sat below the prevailing Base fee — S2

**Expected:** the gas fields on a returned transaction are usable as given.
**Actual:** the suggested `maxFeePerGas` came back at **0.011 gwei**, under the
current Base base-fee, so the transaction as handed over would not be included.
We raised it at signing time and it confirmed in the next block.

**Impact:** low, because the fix is one line — but it is a silent one. A
transaction that never lands looks identical to a transaction the user did not
send, and the natural first suspicion is the signature or the nonce.

**Suggestion.** Either quote the gas fields from a live fee read at response
time, or omit them and document that the caller must populate them. A stale
constant is worse than an absent field.

## Part 2 — Our own defects, found by reality

### D1 · The staleness gate skipped ~97% of tokens — S1

The freshness check was wrapped in `if (token.navUpdatedAt)`, so any token
without a timestamp skipped the gate entirely instead of failing it. Roughly 402
of 415 tokens were never checked. Found in review, not by tests — the tests all
used tokens that had timestamps.
**Lesson:** a guard written as a convenience became a bypass. The gate now takes
a missing value as a failing value.

### D2 · `paused === true` collapsed "unknown" into "safe" — S1

The pause read was a boolean, so `null` — meaning the RPC call failed — compared
unequal to `true` and the buy proceeded. Every transient RPC failure became an
implicit "not paused". Now tri-state, and `null` refuses as `PAUSE_UNKNOWN`.

### D3 · `factsHashOf` was not a hash — S2

It returned the string `facts:${ts}:${symbols}`. The tamper-evidence it
advertised was decorative: anyone could reconstruct or alter it. Replaced with
keccak256 over the canonical brief.

### D4 · `/api/buy-complete` recorded client-supplied amounts — S1

An endpoint that wrote whatever a caller claimed, with no authentication and no
chain verification: an open traction-forging API in a competition scored on
traction. Now the receipt is fetched, the sender must match the member, the
units come from the `Transfer` logs and the share-equivalent is recomputed
server-side.

### D5 · The Aerodrome ABI was wrong in the way a plausible guess is wrong — S2

We had parallel arrays. The real `IRouter.sol` takes
`Route{from,to,stable,factory}` structs. The fallback would have reverted the
first time it was needed — which is the worst possible time for a fallback to
fail. Fixed against the real interface — and then F8 showed the venue would have
refused it regardless, so this fallback is correct code that can never run. Both
facts are stated rather than the comfortable half.

### D6 · The recorded replay aged against the wall clock — S2

A replay captured on Sunday 22 Nov told a visitor on Wednesday 25 Nov that the
market was closed for the weekend and the price was 113 hours old. Both
statements were literally true of the capture and completely false of the
moment. Replays now render **as of `replayAt`**, pinned by a test.
**Lesson:** a fixture that renders against `Date.now()` is not a fixture; it is
a slowly rotting lie, and it was found by looking at the page on a weekday
rather than by any test.

### D7 · An unreadable market returned an opaque 500 — S2

Found on 11 Dec by running the suite in a network-restricted container, where
one test failed because it reached the live Coinbase API and so returned a
different status depending on where it ran.

Behind it were two real defects. `fetchUniverse()` threw a bare `Error` on every
failure path, so a market-data outage fell past the handled cases to a generic
500 — in a product whose entire claim is that it refuses in writing, the one
refusal that did not. And that 500 relayed the raw error message to the client,
putting internal text across the API edge. Now every failure raises
`MarketDataError`, the route answers `503 MARKET_DATA_UNAVAILABLE` with
plain-language copy alongside the other six refusals, and the message is logged
rather than returned.
**Lesson:** the test was not wrong about the product; it was wrong about
itself. A test whose result depends on the network passes for reasons it does
not state. The suite is now hermetic — 88 tests, upstream and chain reads
stubbed — so it proves the same thing on a judge's laptop as in CI.

### D8 · A fresh clone could not run the contract tests — S3

`contracts/lib/` is gitignored, nothing fetched `forge-std`, and the root
`.gitmodules` declared submodules at paths that did not exist. Anyone cloning
the repo and running `forge test` — which is exactly what the README invited —
got a failure that looked like our code being broken. Fixed with `make setup`
and a step in the run guide.
**Lesson:** "works on my machine" includes the parts of your machine you set up
weeks ago and forgot.

---

## What worked

- **`ox/erc8021`** does the fiddly part of Builder Codes correctly and
  `Attribution.fromData` made the assertion possible. Matching on decoded codes
  rather than raw bytes is the right API shape, since a wallet may append its
  own code alongside yours.
- **The tokenized-stocks API needs no key.** Being able to read the entire
  universe with a plain `GET` removed a whole class of setup friction and made
  the zero-key replay path possible.
- **Lint rules as architecture.** `no-restricted-imports` turned "the model must
  not be able to cause a transaction" from a promise into a build failure. It
  cost twenty minutes and it is the single most load-bearing thing in the repo.
- **`node:sqlite`.** A read model with zero dependencies.

---

## Known gaps — documented not hidden

- **One execution venue, not two.** The buy works through o1; the Aerodrome
  fallback is unreachable by design (F8), so the degraded path is a path on
  paper. If o1 is down the gate refuses rather than routing elsewhere.
- **Two clubs, two members, one buy.** The whole loop is proven on mainnet. It
  is not yet a crowd, and no document here says otherwise.
- The public build-in-public cadence was not kept; the in-repo dated log is
  real, but it is not an audience.
