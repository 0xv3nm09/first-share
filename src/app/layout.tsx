import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "./wallet";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hissa — shareholder clubs",
  description:
    "Hissa (حصّہ) lets a group of people who have never been allowed to own US equities become shareholders together, one dollar at a time, on Base mainnet.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
