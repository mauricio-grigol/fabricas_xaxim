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
        <meta name="color-scheme" content="light" />
        <link rel="manifest" href="/manifest-terminal.json" />
        <meta name="theme-color" content="#0284c7" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
        <link rel="icon" href="/pwa-terminal-icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/pwa-terminal-icon.svg" />
      </head>
      {children}
    </>
  );
}
