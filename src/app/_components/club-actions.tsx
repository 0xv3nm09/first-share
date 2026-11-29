"use client";

// Club actions — join / propose / vote (UC-03, UC-04). Every write passes
// wagmi's per-call dataSuffix (the createConfig-level suffix is NOT applied to
// connector-client transactions — wagmi issue #5248 — so it is passed on every
// single call; FR-08).
//
// Propose discipline (workbook §5): the proposal's briefHash must be the hash
// of the committee brief that existed at proposal time — so Propose is enabled
// only when a brief exists, and it commits to that brief's briefHash.
import { useAccount, useWriteContract } from "wagmi";
import { Attribution } from "ox/erc8021";
import type { Address } from "viem";
import { CLUB_REGISTRY_ABI } from "@/core/registry";
import { useState } from "react";
import { ConnectButton } from "./connect-button";
import styles from "../page.module.css";

export function builderCodePublic(): string | undefined {
  return process.env.NEXT_PUBLIC_BUILDER_CODE;
}

type Props = {
  registryAddress: Address | null;
  clubId: number;
  isMember: boolean;
  lang: string;
  /** the EN canonical brief's commitment — required to propose (workbook §5) */
  briefHash?: string | null;
  /** token the brief is for — proposed together with its hash */
  briefSymbol?: string | null;
  briefToken?: Address | null;
  /** open proposals the member can vote on */
  openProposals: Array<{ id: string; symbol: string; votes: number }>;
};

export function ClubActions({
  registryAddress,
  clubId,
  isMember,
  lang,
  briefHash,
  briefSymbol,
  briefToken,
  openProposals,
}: Props) {
  const { isConnected } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState(isMember);
  const [voted, setVoted] = useState<Record<string, boolean>>({});
  const code = builderCodePublic();

  const ur = lang === "ur";

  async function write(label: string, functionName: "join" | "vote" | "propose", args: readonly unknown[]) {
    if (!registryAddress) return;
    if (!code) {
      setError("Builder Code missing — configure NEXT_PUBLIC_BUILDER_CODE before transacting");
      return;
    }
    setBusy(label);
    setError(null);
    try {
      await writeContractAsync({
        address: registryAddress,
        abi: CLUB_REGISTRY_ABI,
        functionName,
        args: args as never,
        // per-call suffix — the config-level one does not reach connector clients
        dataSuffix: Attribution.toDataSuffix({ codes: [code] }) as never,
      } as never);
      if (functionName === "join") setJoined(true);
      if (functionName === "vote") setVoted((v) => ({ ...v, [label]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  if (!isConnected) {
    return (
      <div className={styles.buyPanel}>
        <ConnectButton lang={ur ? "ur" : "en"} />
        <span className={styles.muted} style={{ fontSize: "var(--fs-xs)", unicodeBidi: "plaintext" }}>
          {ur
            ? "جوڑنے کے بعد شامل ہوں، ووٹ دیں، خریداری کریں — ہر عمل ایک attributed لین دین ہے۔"
            : "Connect to join, vote, and buy — every action is one attributed transaction."}
        </span>
      </div>
    );
  }

  if (!registryAddress) {
    return (
      <div className={styles.buyPanel}>
        <button className="btn btn--secondary" disabled aria-disabled>
          {ur ? "کلب رجسٹری ابھی تعینات نہیں ہوئی" : "Registry not deployed yet"}
        </button>
        <span className="btn__reason">
          {ur
            ? "ڈیمو موڈ: رجسٹری Base پر تعینات ہونے کے بعد جوڑنا اور ووٹ دینا حقیقی لین دین بن جائے گا۔"
            : "Demo mode: once ClubRegistry is deployed on Base, these become real attributed transactions."}
        </span>
      </div>
    );
  }

  const canPropose = Boolean(briefHash && briefToken && joined);

  return (
    <div className={styles.buyPanel}>
      {!joined ? (
        <button className="btn btn--primary" disabled={busy != null} onClick={() => write("join", "join", [BigInt(clubId)])}>
          {busy === "join" ? "…" : ur ? "کلب میں شامل ہوں" : `Join club #${clubId}`}
        </button>
      ) : (
        <span className={styles.muted}>{ur ? "آپ اس کلب کے رکن ہیں" : "You are a member"}</span>
      )}

      {joined && openProposals.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-2)", marginTop: "var(--sp-3)" }}>
          {openProposals.map((p) => (
            <div key={p.id} className={styles.proposal}>
              <span>
                <span className={styles.symbol}>{p.symbol}</span> <span className={styles.muted}>· {p.votes} votes</span>
              </span>
              <button
                className="btn btn--secondary"
                disabled={busy != null || voted[p.id]}
                onClick={() => write(p.id, "vote", [BigInt(p.id)])}
              >
                {voted[p.id] ? (ur ? "ووٹ دے دیا" : "Voted") : ur ? "ووٹ دیں" : "Vote"}
              </button>
            </div>
          ))}
        </div>
      )}

      {joined && (
        <button
          className="btn btn--secondary"
          style={{ marginTop: "var(--sp-2)" }}
          disabled={busy != null || !canPropose}
          onClick={() =>
            write("propose", "propose", [BigInt(clubId), briefToken!, briefHash!.startsWith("0x") ? briefHash : `0x${briefHash}`])
          }
        >
          {busy === "propose"
            ? "…"
            : ur
              ? `${briefSymbol ?? ""} تجویز کریں`
              : `Propose ${briefSymbol ?? "next buy"} for the club`}
        </button>
      )}
      {joined && !canPropose && (
        <span className={styles.muted} style={{ fontSize: "var(--fs-xs)", unicodeBidi: "plaintext" }}>
          {ur
            ? "تجویز دینے کے لیے پہلے کمیٹی کا مختصر جائزہ درکار ہے — وہی متن جس کا ہیش چین پر لگے گا۔"
            : "Proposing needs the committee brief first — the proposal commits to its hash on-chain."}
        </span>
      )}

      {error && <span className="btn__reason">{error}</span>}
    </div>
  );
}
