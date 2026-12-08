import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "./wallet";
import "./globals.css";

export const metadata: Metadata = {
  title: "First Share — buy real shares together",
  description:
    "A group buys real tokenized stocks together on Base. The club votes on what to buy; every member holds their own shares.",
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
