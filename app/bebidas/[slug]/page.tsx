import { notFound } from "next/navigation";
import { BEBIDAS } from "@/data/bebidas";
import ProdutoDetalhesView from "@/components/ProdutoDetalhesView";
import { CartProvider } from "@/components/CartProvider";

interface BebidaDetalhePageProps {
  params: Promise<{ slug: string }>;
}

export default async function BebidaDetalhePage({
  params,
}: BebidaDetalhePageProps) {
  const { slug } = await params;
  const bebida = BEBIDAS.find((item) => item.slug === slug);

  if (!bebida) {
    notFound();
  }

  return (
    <ProdutoDetalhesView
      produto={{
        id: bebida.id,
        slug: bebida.slug,
        nome: bebida.nome,
        preco: bebida.preco,
        imagem: bebida.imagem,
        imagemAlt: bebida.imagemAlt,
        descricaoCurta: bebida.descricao,
        descricaoCompleta: `${bebida.descricao} Perfeito para acompanhar suas pizzas e refeições com qualidade Pizzas & Sabores.`,
        especificacoes: bebida.ingredientes,
        categoriaLabel: "Bebidas",
        categoriaHref: "/bebidas",
      }}
    />
  );
}