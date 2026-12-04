"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { resolverEmpresaDoCliente } from "@/app/lib/lojaAtiva";
import {
  EMPRESA_PADRAO,
  salvarPedido as salvarPedidoFirestore,
  StatusPedido,
  TipoPagamento,
} from "@/app/lib/pedidosFirestore";

export type { StatusPedido, TipoPagamento };

export interface CartItem {
  nome: string;
  preco: number;
  quantidade: number;
}

export interface Pedido {
  id?: string;
  nome: string;
  email: string;
  numero: string;
  endereco: string;
  pedido: string;
  valor: number;
  status: StatusPedido;
  pagamento: TipoPagamento;
  empresaId?: string;
  criadoEm?: string;
  ocultadoNoPainel?: boolean;
}

export interface DadosClientePedido {
  nome: string;
  email: string;
  numero: string;
  endereco: string;
  empresaId?: string;
}

interface CartContextValue {
  carrinho: CartItem[];
  totalItens: number;
  totalValor: number;
  adicionarItem: (item: { nome: string; preco: number }) => void;
  diminuirQuantidade: (index: number) => void;
  aumentarQuantidade: (index: number) => void;
  removerItem: (index: number) => void;
  limparCarrinho: () => void;
  finalizarPedido: (
    tipoPagamento: TipoPagamento,
    dadosCliente: DadosClientePedido
  ) => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

const STORAGE_CARRINHO_KEY = "carrinho";
const WHATSAPP_NUMERO_PEDIDOS = "5541997029155";

function lerCarrinhoStorage(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_CARRINHO_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [carrinho, setCarrinho] = useState<CartItem[]>([]);
  const [hidratado, setHidratado] = useState(false);

  useEffect(() => {
    setCarrinho(lerCarrinhoStorage());
    setHidratado(true);
  }, []);

  useEffect(() => {
    if (!hidratado || typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_CARRINHO_KEY, JSON.stringify(carrinho));
  }, [carrinho, hidratado]);

  const adicionarItem = useCallback(
    ({ nome, preco }: { nome: string; preco: number }) => {
      setCarrinho((prev) => {
        const index = prev.findIndex((item) => item.nome === nome);
        if (index > -1) {
          const atualizado = [...prev];
          atualizado[index] = {
            ...atualizado[index],
            quantidade: atualizado[index].quantidade + 1,
          };
          return atualizado;
        }
        return [...prev, { nome, preco, quantidade: 1 }];
      });
    },
    []
  );

  const diminuirQuantidade = useCallback((index: number) => {
    setCarrinho((prev) => {
      const item = prev[index];
      if (!item) return prev;
      if (item.quantidade > 1) {
        const atualizado = [...prev];
        atualizado[index] = { ...item, quantidade: item.quantidade - 1 };
        return atualizado;
      }
      return prev.filter((_, idx) => idx !== index);
    });
  }, []);

  const aumentarQuantidade = useCallback((index: number) => {
    setCarrinho((prev) => {
      const item = prev[index];
      if (!item) return prev;
      const atualizado = [...prev];
      atualizado[index] = { ...item, quantidade: item.quantidade + 1 };
      return atualizado;
    });
  }, []);

  const removerItem = useCallback((index: number) => {
    setCarrinho((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const limparCarrinho = useCallback(() => {
    setCarrinho([]);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_CARRINHO_KEY);
    }
  }, []);

  const totalItens = useMemo(
    () => carrinho.reduce((acc, item) => acc + item.quantidade, 0),
    [carrinho]
  );

  const totalValor = useMemo(
    () => carrinho.reduce((acc, item) => acc + item.preco * item.quantidade, 0),
    [carrinho]
  );

  const finalizarPedido = useCallback(
    async (
      tipoPagamento: TipoPagamento,
      dadosCliente: DadosClientePedido
    ) => {
      if (carrinho.length === 0) return;

      const nome = dadosCliente.nome.trim();
      const email = dadosCliente.email.trim();
      const numero = dadosCliente.numero.trim();
      const endereco = dadosCliente.endereco.trim();
      const empresaDestino =
        resolverEmpresaDoCliente(dadosCliente.empresaId) || EMPRESA_PADRAO;

      const pedidoTexto = carrinho
        .map(
          (item) =>
            `${item.nome} (x${item.quantidade}) - R$${(
              item.preco * item.quantidade
            ).toFixed(2)}`
        )
        .join("\n");

      const total = carrinho.reduce(
        (acc, item) => acc + item.preco * item.quantidade,
        0
      );

      if (typeof window !== "undefined") {
        const resultado = await salvarPedidoFirestore(
          {
            nome,
            email,
            numero,
            endereco,
            pedido: pedidoTexto,
            valor: total,
            status: "Pendente",
            pagamento: tipoPagamento,
            empresaId: empresaDestino,
          },
          empresaDestino
        );

        if (resultado.salvoNoFirestore) {
          console.log(
            "[Pedido] Gravado no Firestore com ID:",
            resultado.id,
            "| Empresa:",
            empresaDestino
          );
        } else {
          console.warn(
            "[Pedido] Gravado apenas localmente (fallback). ID:",
            resultado.id,
            "| Empresa:",
            empresaDestino
          );
        }

        try {
          window.localStorage.setItem("valorPagamento", String(total));
        } catch (err) {
          console.error("Erro ao salvar valorPagamento no localStorage:", err);
        }

        const mensagem = `Olá! Gostaria de finalizar meu pedido (unidade: ${empresaDestino} | pagamento: ${tipoPagamento}):\n\n${pedidoTexto}\n\nTotal: R$${total.toFixed(
          2
        )}\n\nDados do cliente:\nNome: ${nome}\nTelefone: ${numero}\nEmail: ${email}\nEndereço: ${endereco}`;

        const urlWhatsApp = `https://wa.me/${WHATSAPP_NUMERO_PEDIDOS}?text=${encodeURIComponent(
          mensagem
        )}`;

        try {
          window.open(urlWhatsApp, "_blank", "noopener,noreferrer");
        } catch (err) {
          console.error("Erro ao abrir WhatsApp:", err);
        }
      }

      limparCarrinho();

      if (typeof window !== "undefined") {
        const baseDestino =
          tipoPagamento === "Pix" ? "/pagamento-pix" : "/confirmacao";
        const queryEmpresa =
          empresaDestino && empresaDestino !== EMPRESA_PADRAO
            ? `?empresa=${encodeURIComponent(empresaDestino)}`
            : "";
        window.location.assign(`${baseDestino}${queryEmpresa}`);
      }
    },
    [carrinho, limparCarrinho]
  );

  const value = useMemo(
    () => ({
      carrinho,
      totalItens,
      totalValor,
      adicionarItem,
      diminuirQuantidade,
      aumentarQuantidade,
      removerItem,
      limparCarrinho,
      finalizarPedido,
    }),
    [
      carrinho,
      totalItens,
      totalValor,
      adicionarItem,
      diminuirQuantidade,
      aumentarQuantidade,
      removerItem,
      limparCarrinho,
      finalizarPedido,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart deve ser usado dentro de <CartProvider>");
  }
  return ctx;
}