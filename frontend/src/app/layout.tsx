import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "./providers";
import { AppShell } from "@/components/layout/app-shell";
import "./globals.css";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const arabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--font-arabic", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Plano", template: "%s · Plano" },
  description: "Plan projects, track tasks on a board and keep the team on schedule.",
};

// Applies the saved theme and language before first paint, so neither dark mode nor the
// right-to-left layout flashes. Same rules as the store in src/store/ui.ts.
const bootScript = `try{var s=JSON.parse(localStorage.getItem('plano-ui')||'{}').state||{},d=document.documentElement;if(s.theme==='dark')d.classList.add('dark');var l=s.lang||((navigator.language||'').toLowerCase().indexOf('ar')===0?'ar':'en');d.lang=l;d.dir=l==='ar'?'rtl':'ltr'}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${sans.variable} ${arabic.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
