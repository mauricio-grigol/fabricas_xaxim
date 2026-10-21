import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terminal F1 - Apontamento de Resíduos",
  description: "Terminal industrial para registro rápido de resíduos por bobina",
  manifest: "/manifest-terminal.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Terminal F1",
  },
};

export default function TerminalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <head>
        <link rel="manifest" href="/manifest-terminal.json" />
        <meta name="theme-color" content="#0284c7" />
        <link rel="icon" href="/pwa-terminal-icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/pwa-terminal-icon.svg" />
      </head>
      {children}
    </>
  );
}
