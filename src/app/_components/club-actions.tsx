"use client";

// Club actions — join / propose / vote. Every write passes wagmi's per-call
// dataSuffix (the createConfig-level suffix is NOT applied to connector-client
// transactions — wagmi issue #5248 — so it is passed on every single call; FR-08).
import { useAccount, useWriteContract } from "wagmi";
import { Attribution } from "ox/erc8021";
import type { Address } from "viem";
import { CLUB_REGISTRY_ABI } from "@/core/registry";
import { useState } from "react";

export function builderCodePublic(): string | undefined {
  return process.env.NEXT_PUBLIC_BUILDER_CODE;
}

type Props = {
  registryAddress: Address | null;
  clubId: number;
  isMember: boolean;
  lang: string;
};

export function ClubActions({ registryAddress, clubId, isMember, lang }: Props) {
  const { isConnected } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState(isMember);
  const code = builderCodePublic();

  const ur = lang === "ur";

  async function write(functionName: "join" | "vote" | "propose", args: readonly unknown[]) {
    if (!registryAddress) return;
    if (!code) {
      setError("Builder Code missing — configure NEXT_PUBLIC_BUILDER_CODE before transacting");
      return;
    }
    setBusy(functionName);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  if (!isConnected) {
    return (
      <div className="buyPanel">
        <button className="btn btn--secondary" disabled aria-disabled>
          {ur ? "پہلے والیٹ جوڑیں" : "Connect your wallet to act"}
        </button>
      </div>
    );
  }

  if (!registryAddress) {
    return (
      <div className="buyPanel">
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

  return (
    <div className="buyPanel">
      {!joined ? (
        <button className="btn btn--primary" disabled={busy != null} onClick={() => write("join", [BigInt(clubId)])}>
          {busy === "join" ? "…" : ur ? "کلب میں شامل ہوں" : `Join club #${clubId}`}
        </button>
      ) : (
        <span className="muted">{ur ? "آپ اس کلب کے رکن ہیں" : "You are a member"}</span>
      )}
      {error && <span className="btn__reason">{error}</span>}
    </div>
  );
}
