import type { Metadata } from "next";
import { Cairo, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { Providers } from "./providers";
import { AppShell } from "@/components/layout/app-shell";
import "./globals.css";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });
const arabic = Cairo({ subsets: ["arabic", "latin"], variable: "--font-arabic", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Plano — Project dashboard", template: "%s · Plano" },
  description: "Plan projects, track tasks on a board and keep the team on schedule.",
};

// Applies the saved theme and language before first paint so dark mode and right-to-left don't flash.
const themeScript = `try{var t=JSON.parse(localStorage.getItem('plano-ui')||'{}').state,h=document.documentElement;if(t&&t.theme==='dark')h.classList.add('dark');if(t&&t.locale==='ar'){h.lang='ar';h.dir='rtl'}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${arabic.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
