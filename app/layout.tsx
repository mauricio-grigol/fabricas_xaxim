import "./globals.css";
import { Outfit, Inter } from "next/font/google";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata = {
  title: "Gestão de Resíduos F1 | Monitoramento em Tempo Real",
  description:
    "Sistema de lançamento e controle operacional de resíduos de tecelagem, corte e emenda por máquina.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ResíduoBag F1",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${outfit.variable} ${inter.variable}`}
      style={{ colorScheme: "light" }}
    >
      <head>
        <meta name="color-scheme" content="light" />
        <meta name="theme-color" content="#0891b2" />
        <link rel="icon" href="/pwa-icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/pwa-icon.svg" />
      </head>
      <body className="antialiased min-h-screen custom-scrollbar bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
