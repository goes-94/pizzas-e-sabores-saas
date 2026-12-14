import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Unsubscribe,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";

export type StatusPedido = "Pendente" | "Entregue" | "Cancelado";
export type TipoPagamento = "Pix" | "Entrega";

export interface NovoPedido {
  nome: string;
  email: string;
  numero?: string;
  endereco: string;
  pedido: string;
  valor: number;
  status: StatusPedido;
  pagamento: TipoPagamento;
  empresaId: string;
  ocultadoNoPainel?: boolean;
}

export interface Pedido extends NovoPedido {
  id: string;
  criadoEm?: unknown;
}

export interface OuvirPedidosOpcoes {
  empresaId: string;
  onError?: (erro: unknown) => void;
}

const COLECAO_PEDIDOS = "pedidos";
export const EMPRESA_PADRAO =
  process.env.NEXT_PUBLIC_EMPRESA_ID?.trim() || "pizzas-e-sabores";

function textoLimpo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function normalizarEmpresaId(empresaId?: string): string {
  const limpa = textoLimpo(empresaId);
  return limpa.length > 0 ? limpa : EMPRESA_PADRAO;
}

function chaveStorageEmpresa(empresaId?: string): string {
  return `pedidos_${normalizarEmpresaId(empresaId)}`;
}

function normalizarStatus(status: unknown): StatusPedido {
  const s = textoLimpo(status).toLowerCase();
  if (s === "entregue" || s === "concluido" || s === "concluído") {
    return "Entregue";
  }
  if (s === "cancelado") {
    return "Cancelado";
  }
  return "Pendente";
}

function normalizarPagamento(pagamento: unknown): TipoPagamento {
  return textoLimpo(pagamento).toLowerCase() === "entrega" ? "Entrega" : "Pix";
}

export function parseValorPedido(valor: unknown, total?: unknown, precoTotal?: unknown): number {
  const candidato =
    valor !== undefined && valor !== null && valor !== ""
      ? valor
      : total !== undefined && total !== null && total !== ""
        ? total
        : precoTotal;

  if (typeof candidato === "number") {
    return Number.isFinite(candidato) ? candidato : 0;
  }

  if (typeof candidato === "string") {
    const limpo = candidato
      .replace(/R\$/gi, "")
      .replace(/\s+/g, "")
      .replace(/\.(?=\d{3}(?:,|$))/g, "")
      .replace(",", ".");
    const num = Number(limpo);
    return Number.isFinite(num) ? num : 0;
  }

  return 0;
}

function extrairEmpresaDocumento(dados: Record<string, unknown>): string {
  return textoLimpo(
    dados.empresaId || dados.empresa_id || dados.empresa || dados.lojaId || dados.loja_id
  );
}

function mapearPedido(id: string, dados: Record<string, unknown>): Pedido {
  const empresaRaw = extrairEmpresaDocumento(dados);
  return {
    id,
    empresaId: empresaRaw || EMPRESA_PADRAO,
    nome: String(dados.nome ?? ""),
    email: String(dados.email ?? ""),
    numero: String(dados.numero ?? dados.telefone ?? dados.whatsapp ?? ""),
    endereco: String(dados.endereco ?? ""),
    pedido: String(dados.pedido ?? dados.resumo ?? dados.itensTexto ?? ""),
    valor: parseValorPedido(dados.valor, dados.total, dados.precoTotal),
    status: normalizarStatus(dados.status),
    pagamento: normalizarPagamento(dados.pagamento ?? dados.formaPagamento),
    ocultadoNoPainel: Boolean(dados.ocultadoNoPainel),
    criadoEm: dados.criadoEm,
  };
}

function extrairMillis(criadoEm: unknown): number {
  if (!criadoEm) return 0;
  if (typeof criadoEm === "number") return criadoEm;
  if (criadoEm instanceof Date) return criadoEm.getTime();
  if (typeof criadoEm === "object" && criadoEm !== null) {
    const obj = criadoEm as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === "function") return obj.toMillis();
    if (typeof obj.seconds === "number") return obj.seconds * 1000;
  }
  return 0;
}

export function lerPedidosLocalStorage(empresaId?: string): Pedido[] {
  if (typeof window === "undefined") return [];
  const empresaAlvo = normalizarEmpresaId(empresaId);
  const chave = chaveStorageEmpresa(empresaAlvo);

  try {
    const raw = JSON.parse(window.localStorage.getItem(chave) || "[]");
    if (!Array.isArray(raw)) return [];

    return raw
      .map((item, idx) =>
        mapearPedido(
          typeof item?.id === "string" && item.id ? item.id : `local-${idx}`,
          (item && typeof item === "object" ? item : {}) as Record<string, unknown>
        )
      )
      .filter((p) => p.empresaId === empresaAlvo);
  } catch {
    return [];
  }
}

export function salvarPedidosLocalStorage(
  pedidos: Pedido[],
  empresaId?: string
): void {
  if (typeof window === "undefined") return;
  const empresaAlvo = normalizarEmpresaId(empresaId);
  const chave = chaveStorageEmpresa(empresaAlvo);

  try {
    const apenasDaEmpresa = pedidos.filter((p) => p.empresaId === empresaAlvo);
    window.localStorage.setItem(chave, JSON.stringify(apenasDaEmpresa));
  } catch (err) {
    console.error("[Storage] Erro ao salvar pedidos localmente:", err);
  }
}

function pertenceAEmpresa(
  pedidoEmpresaId: string | undefined,
  empresaFiltro: string
): boolean {
  const limpaPedido = textoLimpo(pedidoEmpresaId);
  const limpaFiltro = textoLimpo(empresaFiltro);
  if (!limpaFiltro) return true;
  if (!limpaPedido) return limpaFiltro === EMPRESA_PADRAO;
  return limpaPedido === limpaFiltro;
}

export async function salvarPedido(
  novoPedido: NovoPedido,
  empresaIdInformado?: string
): Promise<{ id: string; salvoNoFirestore: boolean; erro?: unknown }> {
  const empresaIdFinal = normalizarEmpresaId(
    empresaIdInformado || novoPedido.empresaId
  );

  const payload: NovoPedido = {
    nome: novoPedido.nome.trim(),
    email: novoPedido.email.trim(),
    numero: novoPedido.numero?.trim(),
    endereco: novoPedido.endereco.trim(),
    pedido: novoPedido.pedido,
    valor: parseValorPedido(novoPedido.valor),
    status: normalizarStatus(novoPedido.status),
    pagamento: normalizarPagamento(novoPedido.pagamento),
    empresaId: empresaIdFinal,
    ocultadoNoPainel: Boolean(novoPedido.ocultadoNoPainel ?? false),
  };

  const atual = lerPedidosLocalStorage(empresaIdFinal);

  try {
    const docRef = await addDoc(collection(db, COLECAO_PEDIDOS), {
      ...payload,
      criadoEm: serverTimestamp(),
      atualizadoEm: serverTimestamp(),
    });

    const pedidoComId: Pedido = { ...payload, id: docRef.id, criadoEm: Date.now() };
    const semDuplicata = atual.filter((item) => item.id !== docRef.id);
    salvarPedidosLocalStorage([pedidoComId, ...semDuplicata], empresaIdFinal);

    return { id: docRef.id, salvoNoFirestore: true };
  } catch (erro) {
    const fallbackId = `local-${Date.now()}`;
    const pedidoLocal: Pedido = { ...payload, id: fallbackId, criadoEm: Date.now() };
    salvarPedidosLocalStorage([pedidoLocal, ...atual], empresaIdFinal);
    console.error(
      "[Firestore] Falha ao gravar pedido na coleção 'pedidos':",
      erro
    );
    return { id: fallbackId, salvoNoFirestore: false, erro };
  }
}

export function ouvirPedidos(
  callback: (pedidos: Pedido[]) => void,
  onErrorOrOpcoes?: ((erro: unknown) => void) | OuvirPedidosOpcoes,
  empresaIdFiltro?: string
): Unsubscribe {
  const opcoes: OuvirPedidosOpcoes =
    typeof onErrorOrOpcoes === "function"
      ? {
          empresaId: normalizarEmpresaId(empresaIdFiltro),
          onError: onErrorOrOpcoes,
        }
      : {
          empresaId: normalizarEmpresaId(
            onErrorOrOpcoes?.empresaId || empresaIdFiltro
          ),
          onError: onErrorOrOpcoes?.onError,
        };

  const filtroEmpresa = opcoes.empresaId;

  const iniciais = lerPedidosLocalStorage(filtroEmpresa).filter(
    (p) => !p.ocultadoNoPainel && pertenceAEmpresa(p.empresaId, filtroEmpresa)
  );
  callback(iniciais);

  let encerrado = false;
  let unsubAtivo: Unsubscribe = () => {};

  const montarListaVisivel = (
    docs: Array<{ id: string; data: () => Record<string, unknown> }>
  ): Pedido[] => {
    const pedidosDaEmpresaFirestore: Pedido[] = [];

    docs.forEach((documento) => {
      const dados = documento.data() || {};
      const empresaRaw = extrairEmpresaDocumento(dados);

      if (!pertenceAEmpresa(empresaRaw, filtroEmpresa)) {
        return;
      }

      pedidosDaEmpresaFirestore.push(mapearPedido(documento.id, dados));
    });

    pedidosDaEmpresaFirestore.sort(
      (a, b) => extrairMillis(b.criadoEm) - extrairMillis(a.criadoEm)
    );

    const idsRemotos = new Set(pedidosDaEmpresaFirestore.map((p) => p.id));
    const pendentesLocais = lerPedidosLocalStorage(filtroEmpresa).filter(
      (p) => p.id.startsWith("local-") && !idsRemotos.has(p.id)
    );
    const combinados = [...pendentesLocais, ...pedidosDaEmpresaFirestore];

    salvarPedidosLocalStorage(combinados, filtroEmpresa);

    return combinados.filter((p) => !p.ocultadoNoPainel);
  };

  const assinarFallbackSemOrdenacao = () => {
    if (encerrado) return;
    try {
      const consultaSimples = query(
        collection(db, COLECAO_PEDIDOS),
        where("empresaId", "==", filtroEmpresa)
      );

      unsubAtivo = onSnapshot(
        consultaSimples,
        (snapshot) => {
          if (encerrado) return;
          callback(montarListaVisivel(snapshot.docs));
        },
        (erro) => {
          if (encerrado) return;
          console.error("[Firestore] Erro no fallback onSnapshot:", erro);
          opcoes.onError?.(erro);
        }
      );
    } catch (erro) {
      if (!encerrado) {
        console.error("[Firestore] Erro ao iniciar fallback:", erro);
        opcoes.onError?.(erro);
      }
    }
  };

  try {
    const consulta = query(
      collection(db, COLECAO_PEDIDOS),
      orderBy("criadoEm", "desc")
    );

    unsubAtivo = onSnapshot(
      consulta,
      (snapshot) => {
        if (encerrado) return;
        callback(montarListaVisivel(snapshot.docs));
      },
      (erro) => {
        if (encerrado) return;
        console.warn(
          "[Firestore] Erro no listener ordenado, tentando fallback por empresaId:",
          erro
        );
        assinarFallbackSemOrdenacao();
      }
    );
  } catch (erro) {
    console.warn("[Firestore] Erro ao iniciar listener ordenado, usando fallback:", erro);
    assinarFallbackSemOrdenacao();
  }

  return () => {
    encerrado = true;
    unsubAtivo();
  };
}

export async function atualizarStatusPedido(
  id: string,
  novoStatus: StatusPedido,
  empresaId?: string
): Promise<void> {
  const empresaAlvo = normalizarEmpresaId(empresaId);
  const statusNormalizado = normalizarStatus(novoStatus);

  const atual = lerPedidosLocalStorage(empresaAlvo).map((p) =>
    p.id === id ? { ...p, status: statusNormalizado } : p
  );
  salvarPedidosLocalStorage(atual, empresaAlvo);

  if (!id.startsWith("local-")) {
    await updateDoc(doc(db, COLECAO_PEDIDOS, id), {
      status: statusNormalizado,
      atualizadoEm: serverTimestamp(),
    });
  }
}

export async function ocultarPedido(
  id: string,
  empresaId?: string
): Promise<void> {
  const empresaAlvo = normalizarEmpresaId(empresaId);
  const atual = lerPedidosLocalStorage(empresaAlvo).map((p) =>
    p.id === id ? { ...p, ocultadoNoPainel: true } : p
  );
  salvarPedidosLocalStorage(atual, empresaAlvo);

  if (!id.startsWith("local-")) {
    await updateDoc(doc(db, COLECAO_PEDIDOS, id), {
      ocultadoNoPainel: true,
      atualizadoEm: serverTimestamp(),
    });
  }
}

export async function excluirPedido(
  id: string,
  empresaId?: string
): Promise<void> {
  const empresaAlvo = normalizarEmpresaId(empresaId);
  const atual = lerPedidosLocalStorage(empresaAlvo).filter((p) => p.id !== id);
  salvarPedidosLocalStorage(atual, empresaAlvo);

  if (!id.startsWith("local-")) {
    await deleteDoc(doc(db, COLECAO_PEDIDOS, id));
  }
}