export interface Pizza {
  id: string;
  slug: string;
  nome: string;
  preco: number;
  imagem: string;
  imagemAlt: string;
  descricao: string;
  ingredientes: string[];
  detalhesHref: string;
}

export const PIZZAS: Pizza[] = [
  {
    id: "margherita",
    slug: "margherita",
    nome: "Pizza Margherita",
    preco: 49.9,
    imagem: "/img/MARGHERITA.webp",
    imagemAlt: "Pizza Margherita",
    descricao:
      "Molho de tomate, mussarela, manjericão e azeite de oliva. Uma combinação simples, mas cheia de sabor, típica da culinária italiana.",
    ingredientes: ["Molho de Tomate", "Mussarela", "Manjericão"],
    detalhesHref: "/pizzas/margherita",
  },
  {
    id: "calabresa",
    slug: "calabresa",
    nome: "Pizza Calabresa",
    preco: 49.9,
    imagem: "/img/CALABRESA.webp",
    imagemAlt: "Pizza Calabresa",
    descricao:
      "Uma das favoritas do Brasil. A calabresa picante se destaca junto com o toque crocante da cebola.",
    ingredientes: ["Calabresa", "Cebola", "Azeitona & Orégano"],
    detalhesHref: "/pizzas/calabresa",
  },
  {
    id: "portuguesa",
    slug: "portuguesa",
    nome: "Pizza Portuguesa",
    preco: 54.9,
    imagem: "/img/PORTUGUESA.webp",
    imagemAlt: "Pizza Portuguesa",
    descricao:
      "Tradicional e repleta de ingredientes que oferecem uma explosão de sabores.",
    ingredientes: ["Molho de tomate", "Mussarela", "Presunto"],
    detalhesHref: "/pizzas/portuguesa",
  },
  {
    id: "quatro-queijos",
    slug: "4queijos",
    nome: "Pizza Quatro Queijos",
    preco: 56.9,
    imagem: "/img/4 QUEIJOS.webp",
    imagemAlt: "Pizza Quatro Queijos",
    descricao:
      "Ideal para quem ama queijos, combina quatro tipos diferentes para um sabor irresistível.",
    ingredientes: ["Mussarela", "Gorgonzola", "Provolone e Parmesão"],
    detalhesHref: "/pizzas/4queijos",
  },
  {
    id: "pepperoni",
    slug: "pepperoni",
    nome: "Pizza Pepperoni",
    preco: 57.9,
    imagem: "/img/PEPPERONI.webp",
    imagemAlt: "Pizza Pepperoni",
    descricao:
      "Tradicional nos Estados Unidos, é simples, mas muito saborosa graças ao toque levemente picante do pepperoni.",
    ingredientes: ["Molho de tomate", "Mussarela", "Fatias de Pepperoni"],
    detalhesHref: "/pizzas/pepperoni",
  },
  {
    id: "frango-catupiry",
    slug: "frangocatupiry",
    nome: "Frango com Catupiry",
    preco: 52.9,
    imagem: "/img/FRANGO COM CATUPIRY.webp",
    imagemAlt: "Pizza Frango com Catupiry",
    descricao:
      "Combinação brasileira que une a cremosidade do catupiry com o sabor suave do frango.",
    ingredientes: ["Frango desfiado", "Molho de tomate", "Catupiry e Milho"],
    detalhesHref: "/pizzas/frangocatupiry",
  },
  {
    id: "napolitana",
    slug: "napolitana",
    nome: "Pizza Napolitana",
    preco: 53.9,
    imagem: "/img/NAPOLITANA.webp",
    imagemAlt: "Pizza Napolitana",
    descricao:
      "Tem origem na Itália e é conhecida pela sua simplicidade e autenticidade.",
    ingredientes: ["Molho de tomate", "Mussarela de Búfala", "Anchovas e Orégano"],
    detalhesHref: "/pizzas/napolitana",
  },
  {
    id: "vegetariana",
    slug: "vegetariana",
    nome: "Pizza Vegetariana",
    preco: 51.9,
    imagem: "/img/VEGETARIANA.webp",
    imagemAlt: "Pizza Vegetariana",
    descricao:
      "Perfeita para quem procura opções saudáveis, cheia de vegetais frescos e nutritivos.",
    ingredientes: ["Brócolis", "Abobrinha", "Berinjela"],
    detalhesHref: "/pizzas/vegetariana",
  },
  {
    id: "atum",
    slug: "atum",
    nome: "Pizza de Atum",
    preco: 52.9,
    imagem: "/img/ATUM.webp",
    imagemAlt: "Pizza de Atum",
    descricao:
      "Combinação perfeita de peixe com o toque adocicado da cebola.",
    ingredientes: ["Molho de Tomate", "Atum", "Cebola"],
    detalhesHref: "/pizzas/atum",
  },
  {
    id: "romana",
    slug: "romana",
    nome: "Pizza Romana",
    preco: 53.9,
    imagem: "/img/ROMANA.webp",
    imagemAlt: "Pizza Romana",
    descricao:
      "Para quem gosta de um sabor mais intenso, o aliche é o grande destaque.",
    ingredientes: ["Molho de tomate", "Aliche", "Azeitona e Orégano"],
    detalhesHref: "/pizzas/romana",
  },
  {
    id: "frango-requeijao",
    slug: "frangorequeijao",
    nome: "Pizza Frango com Requeijão",
    preco: 52.9,
    imagem: "/img/FRANGO COM REQUEIJÃO.webp",
    imagemAlt: "Pizza Frango com Requeijão",
    descricao:
      "Uma opção cremosa e deliciosa, especialmente popular no Brasil.",
    ingredientes: ["Frango desfiado", "Requeijão", "Mussarela e Milho"],
    detalhesHref: "/pizzas/frangorequeijao",
  },
  {
    id: "caprese",
    slug: "caprese",
    nome: "Pizza Caprese",
    preco: 55.9,
    imagem: "/img/CAPRESE.png",
    imagemAlt: "Pizza Caprese",
    descricao:
      "Inspirada na tradicional salada italiana, traz um sabor fresco e suave.",
    ingredientes: ["Tomates frescos", "Mussarela de Búfala", "Manjericão e Azeite"],
    detalhesHref: "/pizzas/caprese",
  },
];