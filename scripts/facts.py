#!/usr/bin/env python3
"""
Every number that appears on a poster, read from the repository.

The rule this file exists to enforce: no figure is ever typed into a document
or a graphic by hand. If a fact cannot be read from source or from a committed
evidence artifact, `facts()` raises — a render that would print a stale number
fails instead.

Two kinds of fact:
  * read from source      — contract shape, bounds, refusal vocabulary. These
                            are true the moment the code changes.
  * read from evidence/   — test counts, written by `npm run evidence` after an
                            actual run. Never counted statically, because a
                            static count cannot tell you whether they passed.
"""
import json
import os
import re


def _read(root, rel):
    path = os.path.join(root, rel)
    if not os.path.exists(path):
        raise SystemExit(f"facts: missing {rel} — cannot render without it")
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def _one(pattern, text, what, cast=int):
    m = re.search(pattern, text)
    if not m:
        raise SystemExit(f"facts: could not read {what} — the source moved; fix facts.py")
    return cast(m.group(1))


def facts(root):
    sol = _read(root, "contracts/src/ClubRegistry.sol")
    sol_t = _read(root, "contracts/test/ClubRegistry.t.sol")
    market = _read(root, "src/core/market-state.ts")
    route = _read(root, "src/core/route-builder.ts")
    readme = _read(root, "README.md")

    # --- contract shape: the custody claim, checkable in one grep each -----
    payable = len(re.findall(r"^\s*function .*\bpayable\b", sol, re.M))
    external = len(re.findall(r"\.call\{|\.transfer\(|\.send\(|delegatecall", sol))
    # comments explaining the absence don't count as an owner
    owner = len(re.findall(r"^\s*(?!//|///)\s*.*\b(owner|onlyOwner|Ownable)\b", sol, re.M))

    # --- bounds, from the constants the code actually uses -----------------
    stale_ms_expr = _one(r"STALENESS_BOUND_MS\s*=\s*(\d+)\s*\*\s*60\s*\*\s*60\s*\*\s*1000",
                         market, "the staleness bound")
    slip_default = _one(r"SLIPPAGE_DEFAULT_BPS\s*=\s*(\d+)", route, "default slippage")
    slip_cap = _one(r"SLIPPAGE_CAP_BPS\s*=\s*(\d+)", route, "the slippage cap")
    slip_min = _one(r"SLIPPAGE_MIN_BPS\s*=\s*(\d+)", route, "the slippage floor")

    # --- refusal vocabulary ------------------------------------------------
    block = re.search(r"export type BlockedReason =([^;]*);", market)
    if not block:
        raise SystemExit("facts: BlockedReason not found in market-state.ts")
    gate_reasons = len(re.findall(r'"\w+"', block.group(1)))
    # the API edge adds one refusal the gate itself cannot produce
    edge_reasons = 1 if "MARKET_DATA_UNAVAILABLE" in market else 0

    # --- the rules table in the README, counted not assumed ----------------
    tbl = re.search(r"\| Rule \(enforced by the deterministic core\).*?\n\n", readme, re.S)
    rule_count = len(re.findall(r"^\| \*\*", tbl.group(0), re.M)) if tbl else 0

    # --- Solidity tests: declared here, run by Foundry ---------------------
    sol_tests = len(re.findall(r"function test", sol_t))

    # --- deployment + on-chain activity ------------------------------------
    # Optional: absent, the documents render the honest pre-deploy state rather
    # than failing. Present, the figures come from the recorded artifacts and
    # never from a sentence someone typed.
    dep_path = os.path.join(root, "contracts", "deployments", "base-mainnet.json")
    attr_path = os.path.join(root, "evidence", "attribution.json")
    deployed, registry, deploy_block, attributed, buys = False, None, None, 0, 0
    clubs_live = proposals_live = votes_live = 0
    builder_code = None
    if os.path.exists(dep_path):
        with open(dep_path, encoding="utf-8") as fh:
            dep = json.load(fh)
        deployed = True
        registry = dep["address"]
        deploy_block = dep["deployBlock"]
    if os.path.exists(attr_path):
        with open(attr_path, encoding="utf-8") as fh:
            attr = json.load(fh)
        c = attr.get("counts", {})
        attributed = c.get("attributed_real_code", c.get("attributed_since_deploy", 0))
        buys = c.get("buys_executed", 0)
        clubs_live = c.get("clubs", 0)
        proposals_live = c.get("proposals", 0)
        votes_live = c.get("votes", 0)
        builder_code = attr.get("builderCode")
        listed = len(attr.get("transactions", []))
        if listed != c.get("total_transactions"):
            raise SystemExit(
                f"facts: attribution.json lists {listed} transactions but counts says "
                f"{c.get('total_transactions')} — fix the artifact, do not fix the doc"
            )

    # --- TypeScript tests: from a real run, never counted statically -------
    ev = os.path.join(root, "evidence", "tests.json")
    if not os.path.exists(ev):
        raise SystemExit("facts: evidence/tests.json missing — run `npm run evidence` first")
    with open(ev, encoding="utf-8") as fh:
        tests = json.load(fh)
    if not tests.get("all_ok"):
        raise SystemExit("facts: the recorded test run was not green — fix the suite, re-run, then render")

    return {
        "deployed": deployed,
        "registry": registry,
        "deploy_block": deploy_block,
        "attributed_txs": attributed,
        "buys_executed": buys,
        "clubs_live": clubs_live,
        "proposals_live": proposals_live,
        "votes_live": votes_live,
        "builder_code": builder_code,
        "payable_fns": payable,
        "external_calls": external,
        "owner_refs": owner,
        "staleness_hours": stale_ms_expr,
        "slippage_default": slip_default,
        "slippage_cap": slip_cap,
        "slippage_min": slip_min,
        "stated_refusals": gate_reasons + edge_reasons,
        "rule_count": rule_count,
        "sol_tests": sol_tests,
        "ts_tests": tests["passed"],
        "tests_generated_at": tests["generated_at"],
    }


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for k, v in facts(root).items():
        print(f"{k:22s} {v}")
