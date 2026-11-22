"use client";

// Connect — Base Account passkey first, injected fallback (workbook §9: no
// seed phrases for first-time users). Uses the connectors already registered
// in the wagmi config — never creates new connector instances at render time.
import { useConnect, useAccount } from "wagmi";
import { useState } from "react";
import type { Lang } from "@/core/lang";

export function ConnectButton({ lang, className }: { lang: Lang; className?: string }) {
  const { isConnected, address } = useAccount();
  const { connect, connectors } = useConnect();
  const [busy, setBusy] = useState(false);
  const ur = lang === "ur";

  if (isConnected) {
    return (
      <span className={className} style={{ fontSize: "var(--fs-xs)", color: "var(--text-muted)" }}>
        {ur ? "والیٹ جڑا ہوا" : "Wallet connected"} · {address?.slice(0, 6)}…{address?.slice(-4)}
      </span>
    );
  }

  return (
    <button
      className={className || "btn btn--secondary"}
      disabled={busy || connectors.length === 0}
      onClick={() => {
        setBusy(true);
        try {
          connect({ connector: connectors[0]! });
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "…" : ur ? "والیٹ جوڑیں" : "Connect wallet"}
    </button>
  );
}
