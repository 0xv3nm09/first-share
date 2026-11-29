// Create a club (UC-03 / FR-02) — the founder flow. English-first; the club's
// own lang is recorded on-chain and becomes the toggle's second option.
"use client";

import { useAccount } from "wagmi";
import { useWriteContract } from "wagmi";
import { Attribution } from "ox/erc8021";
import type { Address } from "viem";
import { CLUB_REGISTRY_ABI } from "@/core/registry";
import { SUPPORTED, NATIVE_NAME, type Lang } from "@/core/lang";
import { ConnectButton } from "@/app/_components/connect-button";
import { useState } from "react";
import styles from "../page.module.css";

export default function CreatePage() {
  const { isConnected } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [name, setName] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const code = process.env.NEXT_PUBLIC_BUILDER_CODE;
  const registry = process.env.NEXT_PUBLIC_REGISTRY_ADDRESS as Address | undefined;

  const nameOk = name.trim().length > 0 && name.trim().length <= 64;

  async function create() {
    if (!registry) return;
    if (!code) {
      setError("Builder Code missing — configure NEXT_PUBLIC_BUILDER_CODE before transacting");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await writeContractAsync({
        address: registry,
        abi: CLUB_REGISTRY_ABI,
        functionName: "createClub",
        args: [name.trim(), lang],
        dataSuffix: Attribution.toDataSuffix({ codes: [code] }) as never,
      } as never);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page} lang="en">
      <header className={styles.header}>
        <p className={styles.brand}>Hissa</p>
        <h1 className={styles.clubName}>Start a club</h1>
        <p className={styles.clubMeta}>
          A city, a language, a workplace, a university. The club holds no funds — members do.
        </p>
      </header>
      <section>
        <div className={styles.card + " " + styles.buyPanel}>
          {!isConnected ? (
            <>
              <ConnectButton lang="en" />
              <span className={styles.muted} style={{ fontSize: "var(--fs-xs)" }}>
                Connect with a passkey — no seed phrase.
              </span>
            </>
          ) : (
            <>
              <label style={{ display: "flex", flexDirection: "column", gap: "var(--sp-1)", width: "100%" }}>
                <span style={{ fontWeight: 500 }}>Club name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your club's name"
                  maxLength={64}
                  style={{ minHeight: 48, borderRadius: "var(--r-md)", border: "1px solid var(--border)", padding: "0 var(--sp-3)", fontSize: "var(--fs-md)" }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "var(--sp-1)", width: "100%" }}>
                <span style={{ fontWeight: 500 }}>The club&apos;s language</span>
                <div role="group" aria-label="Language" className={styles.langToggle}>
                  {SUPPORTED.map((l) => (
                    <button
                      key={l}
                      lang={l}
                      aria-pressed={lang === l}
                      className={lang === l ? styles.langBtnActive : styles.langBtn}
                      onClick={() => setLang(l)}
                    >
                      {NATIVE_NAME[l]}
                    </button>
                  ))}
                </div>
              </label>
              <button
                className="btn btn--primary"
                disabled={busy || !nameOk}
                aria-disabled={!nameOk}
                onClick={create}
              >
                {busy ? "…" : "Create club — 1 transaction"}
              </button>
              {done && (
                <span className={styles.muted} style={{ fontSize: "var(--fs-sm)" }}>
                  Club created — it appears on the leaderboard once the indexer picks up the event.
                </span>
              )}
              {!registry && (
                <span className="btn__reason">
                  Demo mode — REGISTRY_ADDRESS is not set. Deploy ClubRegistry, then this becomes a real onchain club.
                </span>
              )}
              {error && <span className="btn__reason">{error}</span>}
            </>
          )}
        </div>
      </section>
      <footer className={styles.footer}>
        The creator becomes member #1. Every club transaction carries our Builder Code (ERC-8021).
      </footer>
    </main>
  );
}
