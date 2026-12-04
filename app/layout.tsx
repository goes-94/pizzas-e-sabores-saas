import type { Metadata } from "next";
import { League_Gothic, Poppins } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-poppins",
});

const leagueGothic = League_Gothic({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-league-gothic",
});

export const metadata: Metadata = {
  title: "Pizzas & Sabores | Cardápio da Casa",
  description:
    "Qualidade que a sua família merece. Pizzas artesanais, bebidas, carrinho e pedidos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${poppins.variable} ${leagueGothic.variable} scroll-smooth`}
    >
      <body className="overflow-x-hidden font-sans text-[#2c2c2c] antialiased">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}