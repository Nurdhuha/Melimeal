import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Melimeal — Terapi Gizi Medis Diabetes Berbasis Bukti",
  description:
    "Platform perencanaan diet diabetes klinis berbasis PERKENI 2021/2024, TKPI/DBMP Kemenkes RI, dan optimasi Beban Glikemik.",
};

const themeBootScript = `
(function() {
  try {
    var saved = localStorage.getItem('melimeal-theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-screen font-sans antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--ink)]">
        {children}
      </body>
    </html>
  );
}
