import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from "firebase/firestore";
import { BEBIDAS, Bebida } from "@/data/bebidas";
import { PIZZAS, Pizza } from "@/data/pizzas";
import { db } from "./firebase";
import { EMPRESA_PADRAO } from "./pedidosFirestore";

export type CategoriaProduto = "pizza" | "bebida";

export interface EspecificacaoDetalheProduto {
  titulo: string;
  descricao: string;
}

export interface PersonalizacaoProduto {
  empresaId: string;
  categoria: CategoriaProduto;
  slug: string;
  nome?: string;
  preco?: number;
  imagem?: string;
  imagemAlt?: string;
  descricao?: string;
  ingredientes?: string[];
  oculto?: boolean;
  tituloDescricaoLonga?: string;
  descricaoLonga?: string;
  especificacoesDetalhadas?: EspecificacaoDetalheProduto[];
}

export type ProdutoResolvido<T extends Pizza | Bebida> = T & {
  oculto?: boolean;
  tituloDescricaoLonga?: string;
  descricaoLonga?: string;
  especificacoesDetalhadas?: EspecificacaoDetalheProduto[];
};

export type MapaPersonalizacoes = Record<string, PersonalizacaoProduto>;

const COLECAO_PRODUTOS_EMPRESA = "produtos_empresa";

function normalizarSlug(slug: string): string {
  return slug
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]/g, "");
}

function normalizarCategoria(valor: unknown): CategoriaProduto | null {
  if (typeof valor !== "string") return null;
  const limpa = valor.trim().toLowerCase();
  if (limpa === "pizza" || limpa === "pizzas") return "pizza";
  if (limpa === "bebida" || limpa === "bebidas") return "bebida";
  return null;
}

function parsearNumeroSeguro(valor: unknown): number | undefined {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return valor;
  }
  if (typeof valor === "string") {
    const normalizado = valor.trim().replace(",", ".");
    if (!normalizado) return undefined;
    const numero = Number(normalizado);
    if (Number.isFinite(numero)) return numero;
  }
  return undefined;
}

export function chavePersonalizacao(
  categoria: CategoriaProduto,
  slug: string
): string {
  return `${categoria}:${normalizarSlug(slug)}`;
}

export function montarIdDocumentoProduto(
  empresaId: string,
  categoria: CategoriaProduto,
  slug: string
): string {
  const empresaLimpa = empresaId.trim();
  const slugLimpo = normalizarSlug(slug);
  return `${empresaLimpa}__${categoria}__${slugLimpo}`;
}

export function sanitizarUrlImagem(
  url: string | undefined,
  fallback: string
): string {
  const limpa = typeof url === "string" ? url.trim() : "";
  if (!limpa) return fallback;

  if (
    limpa.startsWith("/") ||
    limpa.startsWith("https://") ||
    limpa.startsWith("http://") ||
    limpa.startsWith("data:image/jpeg;base64,") ||
    limpa.startsWith("data:image/png;base64,") ||
    limpa.startsWith("data:image/webp;base64,") ||
    limpa.startsWith("data:image/gif;base64,")
  ) {
    return limpa;
  }

  return fallback;
}

function sanitizarEspecificacoes(
  specs: unknown
): EspecificacaoDetalheProduto[] | undefined {
  if (!Array.isArray(specs)) return undefined;

  const limpas = specs
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const obj = item as Record<string, unknown>;
      const titulo =
        typeof obj.titulo === "string" ? obj.titulo.trim() : "";
      const descricao =
        typeof obj.descricao === "string" ? obj.descricao.trim() : "";
      if (!titulo && !descricao) return null;
      return {
        titulo: titulo || "Detalhe",
        descricao,
      };
    })
    .filter((item): item is EspecificacaoDetalheProduto => item !== null);

  return limpas.length > 0 ? limpas : undefined;
}

function aplicarOverrideEmProduto<T extends Pizza | Bebida>(
  produtoBase: T,
  override?: PersonalizacaoProduto
): ProdutoResolvido<T> {
  if (!override) {
    return { ...produtoBase } as ProdutoResolvido<T>;
  }

  const nomeResolvido =
    typeof override.nome === "string" && override.nome.trim()
      ? override.nome.trim()
      : produtoBase.nome;

  const precoResolvido =
    typeof override.preco === "number" &&
    Number.isFinite(override.preco) &&
    override.preco >= 0
      ? override.preco
      : produtoBase.preco;

  const imagemResolvida = sanitizarUrlImagem(
    override.imagem,
    produtoBase.imagem
  );

  const imagemAltResolvida =
    typeof override.imagemAlt === "string" && override.imagemAlt.trim()
      ? override.imagemAlt.trim()
      : nomeResolvido;

  const descricaoResolvida =
    typeof override.descricao === "string" && override.descricao.trim()
      ? override.descricao.trim()
      : produtoBase.descricao;

  const ingredientesResolvidos =
    Array.isArray(override.ingredientes) && override.ingredientes.length > 0
      ? override.ingredientes.map((item) => String(item).trim()).filter(Boolean)
      : produtoBase.ingredientes;

  const tituloDescricaoLonga =
    typeof override.tituloDescricaoLonga === "string" &&
    override.tituloDescricaoLonga.trim()
      ? override.tituloDescricaoLonga.trim()
      : undefined;

  const descricaoLonga =
    typeof override.descricaoLonga === "string" &&
    override.descricaoLonga.trim()
      ? override.descricaoLonga.trim()
      : undefined;

  const especificacoesDetalhadas = sanitizarEspecificacoes(
    override.especificacoesDetalhadas
  );

  return {
    ...produtoBase,
    nome: nomeResolvido,
    preco: precoResolvido,
    imagem: imagemResolvida,
    imagemAlt: imagemAltResolvida,
    descricao: descricaoResolvida,
    ingredientes: ingredientesResolvidos,
    oculto: Boolean(override.oculto),
    tituloDescricaoLonga,
    descricaoLonga,
    especificacoesDetalhadas,
  } as ProdutoResolvido<T>;
}

function buscarOverrideNoMapa(
  mapa: MapaPersonalizacoes,
  categoria: CategoriaProduto,
  slug: string
): PersonalizacaoProduto | undefined {
  const slugLimpo = normalizarSlug(slug);
  if (!slugLimpo) return undefined;

  const chaveExata = chavePersonalizacao(categoria, slugLimpo);
  if (mapa[chaveExata]) {
    return mapa[chaveExata];
  }

  // Fallback caso o documento tenha sido salvo com slug ligeiramente diferente (ex.: hífens ou prefixos)
  const correspondenciaParcial = Object.values(mapa).find(
    (item) =>
      item.categoria === categoria &&
      (normalizarSlug(item.slug) === slugLimpo ||
        normalizarSlug(item.slug).includes(slugLimpo) ||
        slugLimpo.includes(normalizarSlug(item.slug)))
  );

  return correspondenciaParcial;
}

export function ouvirPersonalizacoesEmpresa(
  empresaId: string,
  onChange: (mapa: MapaPersonalizacoes) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const empresaLimpa = empresaId?.trim();
  if (!empresaLimpa || empresaLimpa === EMPRESA_PADRAO) {
    onChange({});
    return () => {};
  }

  const colRef = collection(db, COLECAO_PRODUTOS_EMPRESA);

  return onSnapshot(
    colRef,
    (snapshot) => {
      const novoMapa: MapaPersonalizacoes = {};

      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const docEmpresa =
          typeof data.empresaId === "string" ? data.empresaId.trim() : "";

        if (docEmpresa !== empresaLimpa) {
          return;
        }

        const categoria = normalizarCategoria(data.categoria);
        const slugRaw = typeof data.slug === "string" ? data.slug.trim() : "";
        if (!categoria || !slugRaw) {
          return;
        }

        const slugLimpo = normalizarSlug(slugRaw);
        const ingredientes = Array.isArray(data.ingredientes)
          ? data.ingredientes
              .map((item) => String(item).trim())
              .filter(Boolean)
          : undefined;

        const personalizacao: PersonalizacaoProduto = {
          empresaId: docEmpresa,
          categoria,
          slug: slugLimpo,
          nome: typeof data.nome === "string" ? data.nome : undefined,
          preco: parsearNumeroSeguro(data.preco),
          imagem: typeof data.imagem === "string" ? data.imagem : undefined,
          imagemAlt:
            typeof data.imagemAlt === "string" ? data.imagemAlt : undefined,
          descricao:
            typeof data.descricao === "string" ? data.descricao : undefined,
          ingredientes,
          oculto: Boolean(data.oculto),
          tituloDescricaoLonga:
            typeof data.tituloDescricaoLonga === "string"
              ? data.tituloDescricaoLonga
              : undefined,
          descricaoLonga:
            typeof data.descricaoLonga === "string"
              ? data.descricaoLonga
              : undefined,
          especificacoesDetalhadas: sanitizarEspecificacoes(
            data.especificacoesDetalhadas
          ),
        };

        novoMapa[chavePersonalizacao(categoria, slugLimpo)] = personalizacao;
      });

      onChange(novoMapa);
    },
    (error) => {
      console.error(
        "[produtosFirestore] Erro ao ouvir personalizações da empresa:",
        error
      );
      if (onError) {
        onError(error);
      } else {
        onChange({});
      }
    }
  );
}

export function resolverPizzasParaEmpresa(
  empresaId: string,
  mapa: MapaPersonalizacoes,
  incluirOcultos = false
): Array<ProdutoResolvido<Pizza>> {
  const empresaLimpa = empresaId?.trim() || EMPRESA_PADRAO;
  const temEmpresaAtiva = Boolean(
    empresaLimpa && empresaLimpa !== EMPRESA_PADRAO
  );

  return PIZZAS.map((pizza) => {
    const override = temEmpresaAtiva
      ? buscarOverrideNoMapa(mapa, "pizza", pizza.slug)
      : undefined;
    return aplicarOverrideEmProduto(pizza, override);
  }).filter((pizza) => (incluirOcultos ? true : !pizza.oculto));
}

export function resolverBebidasParaEmpresa(
  empresaId: string,
  mapa: MapaPersonalizacoes,
  incluirOcultos = false
): Array<ProdutoResolvido<Bebida>> {
  const empresaLimpa = empresaId?.trim() || EMPRESA_PADRAO;
  const temEmpresaAtiva = Boolean(
    empresaLimpa && empresaLimpa !== EMPRESA_PADRAO
  );

  return BEBIDAS.map((bebida) => {
    const override = temEmpresaAtiva
      ? buscarOverrideNoMapa(mapa, "bebida", bebida.slug)
      : undefined;
    return aplicarOverrideEmProduto(bebida, override);
  }).filter((bebida) => (incluirOcultos ? true : !bebida.oculto));
}

export function resolverPizzaPorSlug(
  slug: string,
  empresaId: string,
  mapa: MapaPersonalizacoes
): ProdutoResolvido<Pizza> | undefined {
  const slugLimpo = normalizarSlug(slug);
  const pizzaBase = PIZZAS.find(
    (item) => normalizarSlug(item.slug) === slugLimpo
  );
  if (!pizzaBase) return undefined;

  const empresaLimpa = empresaId?.trim() || EMPRESA_PADRAO;
  const override =
    empresaLimpa && empresaLimpa !== EMPRESA_PADRAO
      ? buscarOverrideNoMapa(mapa, "pizza", pizzaBase.slug)
      : undefined;

  return aplicarOverrideEmProduto(pizzaBase, override);
}

export function resolverBebidaPorSlug(
  slug: string,
  empresaId: string,
  mapa: MapaPersonalizacoes
): ProdutoResolvido<Bebida> | undefined {
  const slugLimpo = normalizarSlug(slug);
  const bebidaBase = BEBIDAS.find(
    (item) => normalizarSlug(item.slug) === slugLimpo
  );
  if (!bebidaBase) return undefined;

  const empresaLimpa = empresaId?.trim() || EMPRESA_PADRAO;
  const override =
    empresaLimpa && empresaLimpa !== EMPRESA_PADRAO
      ? buscarOverrideNoMapa(mapa, "bebida", bebidaBase.slug)
      : undefined;

  return aplicarOverrideEmProduto(bebidaBase, override);
}

export function resolverProdutoPorSlug(
  slug: string,
  empresaId: string,
  mapa: MapaPersonalizacoes,
  categoriaPreferencial?: CategoriaProduto
): ProdutoResolvido<Pizza | Bebida> | undefined {
  if (categoriaPreferencial === "bebida") {
    return (
      resolverBebidaPorSlug(slug, empresaId, mapa) ||
      resolverPizzaPorSlug(slug, empresaId, mapa)
    );
  }
  if (categoriaPreferencial === "pizza") {
    return (
      resolverPizzaPorSlug(slug, empresaId, mapa) ||
      resolverBebidaPorSlug(slug, empresaId, mapa)
    );
  }
  return (
    resolverBebidaPorSlug(slug, empresaId, mapa) ||
    resolverPizzaPorSlug(slug, empresaId, mapa)
  );
}

export async function salvarPersonalizacaoProduto(
  dados: PersonalizacaoProduto
): Promise<void> {
  const empresaLimpa = dados.empresaId?.trim();
  if (!empresaLimpa || empresaLimpa === EMPRESA_PADRAO) {
    throw new Error("Selecione uma unidade válida para salvar o produto.");
  }

  const categoriaNormalizada = normalizarCategoria(dados.categoria);
  if (!categoriaNormalizada) {
    throw new Error("Categoria do produto inválida.");
  }

  const slugLimpo = normalizarSlug(dados.slug);
  if (!slugLimpo) {
    throw new Error("Identificador (slug) do produto inválido.");
  }

  const docId = montarIdDocumentoProduto(
    empresaLimpa,
    categoriaNormalizada,
    slugLimpo
  );
  const docRef = doc(db, COLECAO_PRODUTOS_EMPRESA, docId);

  const especificacoesLimpas = sanitizarEspecificacoes(
    dados.especificacoesDetalhadas
  );

  const precoLimpo = parsearNumeroSeguro(dados.preco);

  const payload: Record<string, unknown> = {
    empresaId: empresaLimpa,
    categoria: categoriaNormalizada,
    slug: slugLimpo,
    nome: (dados.nome || "").trim(),
    preco: precoLimpo !== undefined && precoLimpo >= 0 ? precoLimpo : 0,
    imagem: (dados.imagem || "").trim(),
    imagemAlt: (dados.imagemAlt || dados.nome || "").trim(),
    descricao: (dados.descricao || "").trim(),
    ingredientes: Array.isArray(dados.ingredientes)
      ? dados.ingredientes.map((item) => item.trim()).filter(Boolean)
      : [],
    oculto: Boolean(dados.oculto),
    tituloDescricaoLonga: (dados.tituloDescricaoLonga || "").trim(),
    descricaoLonga: (dados.descricaoLonga || "").trim(),
    especificacoesDetalhadas: especificacoesLimpas || [],
    atualizadoEm: serverTimestamp(),
  };

  await setDoc(docRef, payload, { merge: true });
}

export async function restaurarProdutoPadrao(
  empresaId: string,
  categoria: CategoriaProduto,
  slug: string
): Promise<void> {
  const empresaLimpa = empresaId?.trim();
  if (!empresaLimpa || empresaLimpa === EMPRESA_PADRAO) {
    throw new Error("Selecione uma unidade válida para restaurar o produto.");
  }

  const categoriaNormalizada = normalizarCategoria(categoria);
  if (!categoriaNormalizada) {
    throw new Error("Categoria do produto inválida.");
  }

  const slugLimpo = normalizarSlug(slug);
  const docId = montarIdDocumentoProduto(
    empresaLimpa,
    categoriaNormalizada,
    slugLimpo
  );
  const docRef = doc(db, COLECAO_PRODUTOS_EMPRESA, docId);

  await deleteDoc(docRef);
}