import type { ReactNode } from "react";

/**
 * Root layout passes children through; html/body live under [locale].
 * Required so next-intl can set <html lang={locale}>.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
