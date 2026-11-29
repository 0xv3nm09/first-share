"use client";

// Buy panel — eligibility gate → server-built unsigned transactions → wallet
// signs → receipt recorded. The server never sees a key; the transactions it
// returns already carry the Builder Code suffix (FR-08), so the wallet sends
// the data verbatim — no second suffix is added here.
import { useAccount, useSendTransaction } from "wagmi";
import { ConnectButton } from "./connect-button";
import { useState } from "react";
import styles from "../page.module.css";
import type { Address } from "viem";
import type { Lang } from "@/core/lang";

type IntentResponse = {
  kind: "o1" | "aerodrome";
  batchId?: string;
  transactionIds?: string[];
  transactions: Array<{ to: Address; data: `0x${string}`; value: string; gasLimit?: string; chainId?: number }>;
  permit2?: unknown;
};

type Props = {
  symbol: string | null;
  canBuy: boolean;
  blockedReason: string | null;
  registryConfigured: boolean;
  clubId: number;
  lang: Lang;
};

const UR = {
  affirmTitle: "خریداری سے پہلے تصدیق",
  affirmBody:
    "میں تصدیق کرتا/کرتی ہوں کہ میں امریکی شہری نہیں اور کسی ایسی ملک میں نہیں رہتا جہاں یہ مصنوعات دستیاب نہیں۔ میں سمجھتا/سمجھتی ہوں کہ یہ سرمایہ کاری کا خطرہ ہے اور اصل حصے میرے اپنے والیٹ میں آئیں گے۔",
  affirm: "میں تصدیق کرتا/کرتی ہوں",
  buy: "1 ڈالر کا حصہ خریدیں",
  sending: "لین دین ہو رہا ہے…",
  done: "مبارک ہو — حصہ آپ کے والیٹ میں ہے!",
  connectFirst: "پہلے والیٹ جوڑیں",
};

const EN = {
  affirmTitle: "One check before your first buy",
  affirmBody:
    "I affirm that I am not a US person and that I am not located in a jurisdiction where this product is unavailable. I understand this is an investment with risk, and that the shares will land in my own wallet.",
  affirm: "I affirm I am not a US person",
  buy: "Buy $1 of this stock",
  sending: "Signing…",
  done: "Done — the share is in your wallet!",
  connectFirst: "Connect your wallet first",
};

export function BuyPanel({ symbol, canBuy, blockedReason, registryConfigured, clubId, lang }: Props) {
  const { address, isConnected } = useAccount();
  const { sendTransactionAsync } = useSendTransaction();
  const [affirmed, setAffirmed] = useState(false);
  const [showAffirm, setShowAffirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const t = lang === "ur" ? UR : EN;

  async function buy() {
    if (!address) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/buy-intent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          symbol,
          usdCents: 100,
          signerAddress: address,
          affirmedEligibility: affirmed,
          clubId,
        }),
      });
      const json = (await res.json()) as IntentResponse & { error?: string; blockedReason?: string };
      if (!res.ok) {
        setError(json.blockedReason ?? json.error ?? "BUY_FAILED");
        return;
      }
      // send the server-prepared, already-attributed transactions in order
      for (const tx of json.transactions) {
        await sendTransactionAsync({
          to: tx.to,
          data: tx.data,
          value: BigInt(tx.value),
          chainId: tx.chainId ?? 8453,
        });
      }
      if (json.kind === "aerodrome") {
        // wallet broadcast directly; record the receipt for the club ledger
        await fetch("/api/buy-complete", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            mode: "receipt",
            clubId,
            member: address,
            symbol,
            usdCents: 100,
            txHash: "(wallet-broadcast)",
          }),
        });
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const disabled = !canBuy || !registryConfigured || busy || done;

  return (
    <div className={styles.buyPanel}>
      {showAffirm && !affirmed ? (
        <div>
          <p style={{ fontWeight: 700, margin: "0 0 var(--sp-2)" }}>{t.affirmTitle}</p>
          <p lang={lang} style={{ margin: 0, fontSize: "var(--fs-sm)" }}>
            {t.affirmBody}
          </p>
          <label style={{ display: "flex", gap: "var(--sp-2)", alignItems: "center", margin: "var(--sp-3) 0", minHeight: 48 }}>
            <input type="checkbox" checked={affirmed} onChange={(e) => setAffirmed(e.target.checked)} />
            <span lang={lang}>{t.affirm}</span>
          </label>
          <button
            className="btn btn--primary"
            disabled={!affirmed || busy || !symbol}
            onClick={() => {
              setShowAffirm(false);
              buy();
            }}
          >
            {busy ? t.sending : t.buy}
          </button>
        </div>
      ) : (
        <>
          {!isConnected ? (
            <>
              <ConnectButton lang={lang} />
              <span className={styles.muted} style={{ fontSize: "var(--fs-xs)" }} dir="ltr">{t.connectFirst}</span>
            </>
          ) : (
            <button
              className="btn btn--primary"
              disabled={disabled}
              aria-disabled={disabled}
              onClick={() => setShowAffirm(true)}
            >
              {done ? t.done : busy ? t.sending : t.buy}
            </button>
          )}
        </>
      )}
      {blockedReason === "NO_REFERENCE_PRICE" && (
        <span lang={lang} className="btn__reason">
          {lang === "ur"
            ? "کلب صرف وہی حصے خریدتا ہے جن کی سرکاری فیڈ ہو — اس کی فیڈ ابھی نہیں آئی۔"
            : "The club only buys stocks it can price from an official feed — this one has no feed yet."}
        </span>
      )}
      {blockedReason === "STALE_FEED" && (
        <span lang={lang} className="btn__reason">
          {lang === "ur"
            ? "امریکی مارکیٹ بند ہے — آخری قیمت جمعہ کی ہے۔ سومر کو دوبارہ کوشش کریں۔"
            : "The US market is closed — the last official price is from Friday. Try again Monday."}
        </span>
      )}
      {blockedReason === "PAUSED" && (
        <span lang={lang} className="btn__reason">
          {lang === "ur" ? "یہ حصہ عارضی طور پر روکا گیا ہے۔" : "This token is temporarily paused."}
        </span>
      )}
      {blockedReason === "PAUSE_UNKNOWN" && (
        <span lang={lang} className="btn__reason">
          {lang === "ur"
            ? "ہم ابھی پاز اسٹیٹ کی تصدیق نہیں کر سکے — خریداری روکی ہوئی ہے۔ شک میں رک جانا محفوظ ہے۔"
            : "We could not verify the pause state just now — the buy is held. Refusing in doubt is the safe direction."}
        </span>
      )}
      {blockedReason === "NO_LIQUIDITY" && (
        <span lang={lang} className="btn__reason">
          {lang === "ur" ? "ابھی اتنی خریداری کے لیے مارکیٹ تیار نہیں ہے۔" : "Not enough liquidity right now for this size."}
        </span>
      )}
      {error && <span lang={lang} className="btn__reason">{error}</span>}
      {!registryConfigured && (
        <span className="btn__reason" dir="ltr">Demo mode — execution unlocks when the registry and route are configured.</span>
      )}
    </div>
  );
}
