import ProdutoDetalhesView from "@/components/ProdutoDetalhesView";

export default function MargheritaPage() {
  return (
    <ProdutoDetalhesView
      produto={{
        id: "margherita",
        slug: "margherita",
        nome: "Pizza Margherita",
        preco: 49.0,
        imagem: "/img/MARGHERITA.webp",
        imagemAlt: "Pizza Margherita - Imagem Principal",
        descricaoCurta:
          "A pizza Margherita é um clássico italiano, simples e elegante, que combina molho de tomate fresco, mussarela derretida e folhas de manjericão aromáticas.",
        descricaoCompleta:
          "A Pizza Margherita é a essência da culinária italiana. A massa artesanal assada em forno de alta temperatura serve de base para o molho de tomate fresco e encorpado. A mussarela derretida traz cremosidade, enquanto o manjericão fresco adiciona aroma e sabor únicos. Cada fatia é uma combinação perfeita de simplicidade e autenticidade, tornando essa pizza uma das mais amadas em todo o mundo.",
        especificacoes: [
          "Molho de Tomate Fresco: Preparado com tomates selecionados e temperos naturais.",
          "Mussarela: Cremosa e derretida, trazendo suavidade ao sabor.",
          "Manjericão Fresco: Folhas aromáticas que completam o prato.",
          "Massa Artesanal: Crocante por fora e macia por dentro.",
          "Equilíbrio de Sabores: Combinação leve e refrescante, ideal para qualquer ocasião.",
          "Clássico Italiano: Uma das pizzas mais tradicionais e apreciadas no mundo.",
        ],
        categoriaLabel: "Cardápio",
        categoriaHref: "/",
      }}
    />
  );
}