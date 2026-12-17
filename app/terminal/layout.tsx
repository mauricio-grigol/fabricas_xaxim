import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Rafitec Terminal - Apontamento Industrial",
  description: "Terminal industrial para registro rápido de produção e resíduos",
  manifest: "/manifest-terminal.json",
  icons: {
    icon: "/pwa-terminal-icon.svg",
    apple: "/pwa-terminal-icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Rafitec Terminal",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0284c7",
  colorScheme: "light",
};

export default function TerminalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
