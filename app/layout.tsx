import React, { Suspense } from "react";
import type { Metadata } from "next";
import { League_Gothic, Poppins } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";

const leagueGothic = League_Gothic({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-league-gothic",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "Pizzas & Sabores",
  description: "Plataforma de delivery e gestão multi-tenant para pizzarias.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${leagueGothic.variable} ${poppins.variable}`}
    >
      <body>
        <Suspense fallback={null}>
          <CartProvider>{children}</CartProvider>
        </Suspense>
      </body>
    </html>
  );
}