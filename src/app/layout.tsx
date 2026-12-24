import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StealthProvider } from "@/state/stealth-context";
import { AuthProvider } from "@/state/auth-context";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "KalatPH — Modern 18+ Filipino Community",
  description:
    "Privacy-first, mobile-native 18+ Filipino community. Zero pop-up ads, zero 'ty ts/wards' spam, 1-tap Stealth Mode, and consent-first discussions.",
  other: {
    // RTA parental-control label (planning/v2.0/05-database-and-security-blueprint.md)
    RATING: "RTA-5042-1996-1400-1577-RTA",
  },
  openGraph: {
    // Strictly SFW neutral OpenGraph metadata so shared links never leak explicit context
    title: "KalatPH — 18+ Filipino Community",
    description: "Modern, discreet, spam-free Filipino community platform.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0d0f14",
  width: "device-width",
  initialScale: 1,
};

/**
 * Blocking pre-paint script to enforce Stealth Mode and 18+ Age Gate state
 * before first frame (zero visual hydration flash on public transit / shared screens).
 */
const PRE_PAINT_INIT_SCRIPT = `
try {
  if (localStorage.getItem('kalat_stealth') === '1') {
    document.documentElement.dataset.stealth = 'true';
    document.title = 'Notes — Workspace';
  }
  if (localStorage.getItem('kalat_age_ok') === '1') {
    document.documentElement.dataset.ageOk = 'true';
  }
} catch (_) {}
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)]">
        <StealthProvider>
          <AuthProvider>
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </StealthProvider>
      </body>
    </html>
  );
}
