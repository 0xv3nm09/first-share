"use client";

// Wallet providers — wagmi 3 + Base Account passkey connector (no seed phrases,
// which matters for first-time users; workbook §9). QueryClient for wagmi hooks.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { base } from "viem/chains";
import { createConfig, WagmiProvider, http } from "wagmi";
import { baseAccount, injected } from "wagmi/connectors";
import type { ReactNode } from "react";

const config = createConfig({
  chains: [base],
  connectors: [
    baseAccount({ appName: "First Share" }),
    injected({ shimDisconnect: true }),
  ],
  transports: {
    [base.id]: http(process.env.NEXT_PUBLIC_RPC_URL ?? "https://mainnet.base.org"),
  },
});

const queryClient = new QueryClient();

export function Providers({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}
