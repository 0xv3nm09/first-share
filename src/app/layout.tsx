import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "./wallet";
import { SiteHeader } from "./_components/site-header";
import "./globals.css";


const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://first-share.vercel.app";
const TITLE = "First Share — buy real shares together";
const DESCRIPTION =
  "A group buys real tokenized stocks together on Base. The club votes on what to buy; every member holds their own shares.";

// Without openGraph/twitter here, the link unfurls bare — no image, no
// description — which is exactly what happens when the project is posted or
// shared. opengraph-image.png next to this file is picked up by the file
// convention and used for both cards; metadataBase makes that relative path
// resolve to an absolute URL, which unfurlers require.
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "First Share",
    url: SITE,
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <SiteHeader />
          {children}
        </Providers>
      </body>
    </html>
  );
}
