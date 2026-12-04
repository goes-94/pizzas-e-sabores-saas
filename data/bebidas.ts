export interface Bebida {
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

export const BEBIDAS: Bebida[] = [
  {
    id: "coca-cola-2l",
    slug: "cocagarrafa",
    nome: "Coca-Cola 2Lts",
    preco: 14.9,
    imagem: "/img/Coca-Cola-Garrafa02.png",
    imagemAlt: "Coca-Cola Garrafa",
    descricao:
      "Refrescância clássica e sabor inconfundível, perfeita para acompanhar refeições rápidas e momentos de descontração.",
    ingredientes: [
      "Sabor original de cola",
      "Praticidade da garrafa 2Lts",
      "Ideal para consumo individual ou em família",
    ],
    detalhesHref: "/bebidas/cocagarrafa",
  },
  {
    id: "pepsi-2l",
    slug: "pepsigarrafa",
    nome: "Pepsi 2Lts",
    preco: 12.9,
    imagem: "/img/Pepsi-garrafa.webp",
    imagemAlt: "Pepsi Garrafa",
    descricao:
      "Refrescância marcante com sabor único de cola, perfeita para acompanhar pizzas, lanches e momentos em família.",
    ingredientes: [
      "Sabor autêntico de cola",
      "Garrafa prática de 2 litros",
      "Ideal para compartilhar",
    ],
    detalhesHref: "/bebidas/pepsigarrafa",
  },
  {
    id: "fanta-uva-2l",
    slug: "fantauvagarrafa",
    nome: "Fanta Uva 2Lts",
    preco: 12.9,
    imagem: "/img/Fanta-Uva-Garrafa.webp",
    imagemAlt: "Fanta Uva Garrafa",
    descricao:
      "Sabor marcante de uva com refrescância gaseificada, perfeita para acompanhar refeições e momentos descontraídos.",
    ingredientes: [
      "Sabor intenso de uva",
      "Garrafa prática para compartilhar",
      "Bebida leve e refrescante",
    ],
    detalhesHref: "/bebidas/fantauvagarrafa",
  },
  {
    id: "fanta-laranja-lata",
    slug: "fantalaranjalata",
    nome: "Fanta Laranja - Lata",
    preco: 5.9,
    imagem: "/img/Fanta-Laranja-Lata350ml.png",
    imagemAlt: "Fanta Laranja Lata",
    descricao:
      "Refrescância divertida e sabor cítrico adocicado, perfeita para acompanhar refeições e momentos descontraídos.",
    ingredientes: [
      "Sabor intenso de laranja",
      "Bebida gaseificada e refrescante",
      "Ideal para compartilhar com amigos",
    ],
    detalhesHref: "/bebidas/fantalaranjalata",
  },
  {
    id: "coca-cola-lata-350",
    slug: "cocalata350",
    nome: "Coca-Cola - 350ml",
    preco: 6.5,
    imagem: "/img/Coca-Cola-Lata-350ml-1497x1581.png",
    imagemAlt: "Coca-Cola Lata 350ml",
    descricao:
      "Refrescância clássica e sabor inconfundível, perfeita para acompanhar refeições rápidas e momentos de descontração.",
    ingredientes: [
      "Sabor original de cola",
      "Praticidade da lata 350ml",
      "Ideal para consumo individual",
    ],
    detalhesHref: "/bebidas/cocalata350",
  },
  {
    id: "pepsi-lata-350",
    slug: "pepsilata350",
    nome: "Pepsi Lata - 350ml",
    preco: 5.9,
    imagem: "/img/Pepsi-Lata350ml.webp",
    imagemAlt: "Pepsi Lata 350ml",
    descricao:
      "Refrescância marcante com sabor único de cola, perfeita para acompanhar pizzas, lanches e momentos em família.",
    ingredientes: [
      "Sabor autêntico de cola",
      "Praticidade da lata 350ml",
      "Ideal para compartilhar",
    ],
    detalhesHref: "/bebidas/pepsilata350",
  },
  {
    id: "suco-laranja-jarra",
    slug: "jarralaranja",
    nome: "Suco de Laranja - Jarra",
    preco: 19.9,
    imagem: "/img/jarrasucolaranja.webp",
    imagemAlt: "Jarra Suco de Laranja",
    descricao:
      "Opção saudável e refrescante, com sabor cítrico e adocicado, perfeita para acompanhar suas refeições.",
    ingredientes: [
      "Rico em vitamina C",
      "Laranjas frescas selecionadas",
      "Refrescância natural e leve",
    ],
    detalhesHref: "/bebidas/jarralaranja",
  },
  {
    id: "suco-laranja-350",
    slug: "copolaranja350",
    nome: "Suco de Laranja - 350ml",
    preco: 8.9,
    imagem: "/img/coposucolaranja350.webp",
    imagemAlt: "Copo de Laranja 350ml",
    descricao:
      "Opção saudável e refrescante, com sabor cítrico e adocicado, perfeita para acompanhar suas refeições.",
    ingredientes: [
      "Rico em vitamina C",
      "Laranjas frescas selecionadas",
      "Refrescância natural e leve",
    ],
    detalhesHref: "/bebidas/copolaranja350",
  },
  {
    id: "suco-abacaxi-jarra",
    slug: "jarraabacaxi",
    nome: "Suco de Abacaxi - Jarra",
    preco: 19.9,
    imagem: "/img/jarrasucoabacaxio5.jpg",
    imagemAlt: "Suco de Abacaxi",
    descricao:
      "Refrescância tropical com sabor doce e levemente ácido, rico em vitamina C e bromelina que auxiliam na digestão.",
    ingredientes: [
      "Sabor doce e levemente ácido",
      "Refrescância ideal para dias quentes",
      "Rico em vitamina C e bromelina",
    ],
    detalhesHref: "/bebidas/jarraabacaxi",
  },
  {
    id: "caipirinha",
    slug: "caipirinha",
    nome: "Caipirinha",
    preco: 18.9,
    imagem: "/img/caipirinha-png.png",
    imagemAlt: "Caipirinha copo",
    descricao:
      "Drink brasileiro autêntico, com limão fresco, cachaça e açúcar, trazendo equilíbrio entre acidez e doçura com refrescância única.",
    ingredientes: [
      "Limão fresco e cítrico",
      "Cachaça autêntica brasileira",
      "Refrescância perfeita para dias quentes",
    ],
    detalhesHref: "/bebidas/caipirinha",
  },
  {
    id: "mojito-drink",
    slug: "mojito",
    nome: "Mojito Drink",
    preco: 19.9,
    imagem: "/img/mojito.webp",
    imagemAlt: "Drink Mojito 300ml",
    descricao:
      "Clássico cubano preparado com rum, limão e hortelã fresca, trazendo leveza, aroma e refrescância ideal para dias quentes.",
    ingredientes: [
      "Hortelã fresca e aromática",
      "Limão cítrico e refrescante",
      "Rum branco leve e equilibrado",
    ],
    detalhesHref: "/bebidas/mojito",
  },
  {
    id: "vinho",
    slug: "vinho",
    nome: "Vinhos",
    preco: 39.9,
    imagem: "/img/vinho3.jpg",
    imagemAlt: "Vinhos",
    descricao:
      "Vinho suave e adocicado, com aroma frutado e corpo leve, perfeito para harmonizar refeições e celebrar momentos especiais.",
    ingredientes: [
      "Aroma frutado e adocicado",
      "Corpo leve e agradável",
      "Ideal para compartilhar em família",
    ],
    detalhesHref: "/bebidas/vinho",
  },
];