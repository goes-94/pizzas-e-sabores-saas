import { EMPRESA_PADRAO } from "./pedidosFirestore";

const CHAVE_LOJA_LINK = "empresaLinkAtiva";

export function normalizarEmpresaSlug(valor?: string | null): string {
  const limpa = (valor || "").trim();
  return limpa.length > 0 ? limpa : EMPRESA_PADRAO;
}

/**
 * Lê o parâmetro ?empresa= da URL atual (se existir), salva em chave isolada
 * do localStorage e retorna o empresaId resolvido para o pedido do cliente.
 */
export function resolverEmpresaDoCliente(searchParamsEmpresa?: string | null): string {
  if (typeof window === "undefined") {
    return normalizarEmpresaSlug(searchParamsEmpresa);
  }

  const daUrl =
    searchParamsEmpresa?.trim() ||
    new URLSearchParams(window.location.search).get("empresa")?.trim() ||
    "";

  if (daUrl) {
    window.localStorage.setItem(CHAVE_LOJA_LINK, daUrl);
    return daUrl;
  }

  const salva = window.localStorage.getItem(CHAVE_LOJA_LINK)?.trim() || "";
  if (salva) {
    return salva;
  }

  return EMPRESA_PADRAO;
}

export function gerarLinkCompraEmpresa(
  empresaId: string,
  caminho: "/" | "/carrinho" = "/carrinho"
): string {
  const empresaLimpa = normalizarEmpresaSlug(empresaId);
  const query = `?empresa=${encodeURIComponent(empresaLimpa)}`;

  if (typeof window === "undefined") {
    return `${caminho}${query}`;
  }

  return `${window.location.origin}${caminho}${query}`;
}