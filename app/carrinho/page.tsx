"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ShoppingBag, Store, Trash2 } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import {
  CartItem,
  TipoPagamento,
  useCart,
} from "@/components/CartProvider";
import { db } from "../lib/firebase";
import { EMPRESA_PADRAO } from "../lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "../lib/lojaAtiva";

interface ConfigLojaCarrinho {
  nomeLoja: string;
  slogan: string;
  email: string;
  telefone: string;
  whatsapp: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
}

interface ConfigVisualCarrinho {
  fundoUrl: string;
  corHeaderTexto: string;
  corHeaderDestaque: string;
  corHeroTexto: string;
  corFooterTitulo: string;
  corFooterTexto: string;
  corFooterDestaque: string;
}

const FUNDO_BOKEH_PADRAO = "/img/fundo-bokeh-claro.jpg";

const CONFIG_PADRAO: ConfigLojaCarrinho = {
  nomeLoja: "Pizzas & Sabores",
  slogan: "Qualidade que a sua família merece",
  email: "pizzas&sabores.com.br",
  telefone: "(41) Click-Whats",
  whatsapp: "5541997029155",
  facebookUrl: "#",
  instagramUrl: "https://www.instagram.com/_tech.lion/",
  youtubeUrl: "#",
};

const VISUAL_PADRAO: ConfigVisualCarrinho = {
  fundoUrl: FUNDO_BOKEH_PADRAO,
  corHeaderTexto: "#b22222",
  corHeaderDestaque: "#ffd75e",
  corHeroTexto: "#b22222",
  corFooterTitulo: "#600909",
  corFooterTexto: "#000000",
  corFooterDestaque: "#ffd75e",
};

function textoLimpo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

export default function CarrinhoPage() {
  const {
    carrinho,
    totalItens,
    totalValor,
    removerItem,
    finalizarPedido,
  } = useCart();

  const [empresaDestino, setEmpresaDestino] = useState<string>(EMPRESA_PADRAO);
  const [configLoja, setConfigLoja] = useState<ConfigLojaCarrinho>(CONFIG_PADRAO);
  const [configVisual, setConfigVisual] =
    useState<ConfigVisualCarrinho>(VISUAL_PADRAO);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [numero, setNumero] = useState("");
  const [endereco, setEndereco] = useState("");
  const [pagamento, setPagamento] = useState<TipoPagamento>("Pix");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const empresaResolvida = resolverEmpresaDoCliente() || EMPRESA_PADRAO;
    setEmpresaDestino(empresaResolvida);

    if (empresaResolvida === EMPRESA_PADRAO) {
      setConfigLoja(CONFIG_PADRAO);
      setConfigVisual(VISUAL_PADRAO);
      return;
    }

    let ativo = true;
    setConfigLoja(CONFIG_PADRAO);
    setConfigVisual(VISUAL_PADRAO);

    async function carregarConfigEmpresa() {
      try {
        const snap = await getDoc(doc(db, "empresas", empresaResolvida));
        if (!ativo) return;

        if (!snap.exists()) {
          setConfigLoja(CONFIG_PADRAO);
          setConfigVisual(VISUAL_PADRAO);
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const rodape = (data.footer || data.rodape || {}) as Record<
          string,
          unknown
        >;
        const visualObj = (data.visual || {}) as Record<string, unknown>;

        const whatsappExtraido = textoLimpo(
          rodape.whatsapp || data.whatsapp
        ).replace(/\D/g, "");

        const telefoneExtraido = textoLimpo(rodape.telefone || data.telefone);
        const fundoSalvo = textoLimpo(visualObj.fundoUrl || data.fundoUrl);

        setConfigLoja({
          nomeLoja:
            textoLimpo(data.nomeFantasia || data.nome || data.titulo) ||
            CONFIG_PADRAO.nomeLoja,
          slogan:
            textoLimpo(rodape.slogan || data.slogan) || CONFIG_PADRAO.slogan,
          email:
            textoLimpo(rodape.email || data.email) || CONFIG_PADRAO.email,
          telefone:
            telefoneExtraido || whatsappExtraido || CONFIG_PADRAO.telefone,
          whatsapp: whatsappExtraido || CONFIG_PADRAO.whatsapp,
          facebookUrl:
            textoLimpo(rodape.facebookUrl || data.facebookUrl) ||
            CONFIG_PADRAO.facebookUrl,
          instagramUrl:
            textoLimpo(rodape.instagramUrl || data.instagramUrl) ||
            CONFIG_PADRAO.instagramUrl,
          youtubeUrl:
            textoLimpo(rodape.youtubeUrl || data.youtubeUrl) ||
            CONFIG_PADRAO.youtubeUrl,
        });

        setConfigVisual({
          fundoUrl: fundoSalvo || FUNDO_BOKEH_PADRAO,
          corHeaderTexto:
            textoLimpo(visualObj.corHeaderTexto) || VISUAL_PADRAO.corHeaderTexto,
          corHeaderDestaque:
            textoLimpo(visualObj.corHeaderDestaque) ||
            VISUAL_PADRAO.corHeaderDestaque,
          corHeroTexto:
            textoLimpo(visualObj.corHeroTexto) || VISUAL_PADRAO.corHeroTexto,
          corFooterTitulo:
            textoLimpo(visualObj.corFooterTitulo) || VISUAL_PADRAO.corFooterTitulo,
          corFooterTexto:
            textoLimpo(visualObj.corFooterTexto) || VISUAL_PADRAO.corFooterTexto,
          corFooterDestaque:
            textoLimpo(visualObj.corFooterDestaque) ||
            VISUAL_PADRAO.corFooterDestaque,
        });
      } catch (err) {
        console.error(
          "Erro ao carregar configurações da empresa no Carrinho:",
          err
        );
        if (ativo) {
          setConfigLoja(CONFIG_PADRAO);
          setConfigVisual(VISUAL_PADRAO);
        }
      }
    }

    carregarConfigEmpresa();

    return () => {
      ativo = false;
    };
  }, []);

  const resumoItensTexto = useMemo(
    () =>
      carrinho
        .map(
          (item: CartItem) =>
            `${item.quantidade}x ${item.nome} - R$ ${(
              item.preco * item.quantidade
            ).toFixed(2)}`
        )
        .join("\n"),
    [carrinho]
  );

  const queryEmpresa =
    empresaDestino && empresaDestino !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaDestino)}`
      : "";

  const whatsappHref = `https://wa.me/${configLoja.whatsapp}`;

  const linkMenuClass =
    "font-semibold no-underline transition-opacity duration-300 hover:opacity-80";

  async function handleFinalizarPedido(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;

    if (carrinho.length === 0) {
      setErro("Seu carrinho está vazio. Adicione itens antes de finalizar.");
      return;
    }

    if (!nome.trim() || !numero.trim() || !endereco.trim()) {
      setErro("Preencha nome, telefone/WhatsApp e endereço de entrega.");
      return;
    }

    setErro(null);
    setEnviando(true);

    try {
      const empresaFinal = resolverEmpresaDoCliente(empresaDestino);

      await finalizarPedido(pagamento, {
        nome: nome.trim(),
        email: email.trim(),
        numero: numero.trim(),
        endereco: endereco.trim(),
        empresaId: empresaFinal,
      });
    } catch (err) {
      console.error("[Carrinho] Erro ao finalizar pedido:", err);
      setErro("Não foi possível registrar seu pedido. Tente novamente.");
      setEnviando(false);
    }
  }

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed font-sans leading-relaxed text-[#2c2c2c]"
      style={{ backgroundImage: `url('${configVisual.fundoUrl}')` }}
    >
      <header className="flex flex-col items-center justify-between gap-4 px-6 py-5 md:flex-row md:px-10">
        <h2
          className="font-display text-4xl uppercase tracking-[2px] leading-none md:text-[3.5rem]"
          style={{ color: configVisual.corHeaderTexto }}
        >
          {configLoja.nomeLoja}
        </h2>

        <nav>
          <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-6 p-0 md:gap-[30px]">
            <li>
              <Link
                href={`/${queryEmpresa}`}
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderTexto }}
              >
                Cardápio
              </Link>
            </li>
            <li>
              <Link
                href={`/bebidas${queryEmpresa}`}
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderTexto }}
              >
                Bebidas
              </Link>
            </li>
            <li>
              <Link
                href={`/carrinho${queryEmpresa}`}
                className="font-semibold underline underline-offset-4"
                style={{ color: configVisual.corHeaderDestaque }}
              >
                Carrinho{totalItens > 0 ? ` (${totalItens})` : ""}
              </Link>
            </li>
          </ul>
        </nav>
      </header>

      <a
        href={whatsappHref}
        target="_blank"
        rel="noreferrer"
        aria-label="Falar no WhatsApp"
        className="group fixed bottom-5 right-5 z-[9999]"
      >
        <img
          src="/img/icone-whatsapp.webp"
          alt="WhatsApp"
          className="h-auto w-[55px] rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.25)] transition-transform duration-300 group-hover:scale-110"
        />
      </a>

      <main className="mx-auto max-w-[1000px] px-5 py-10">
        <div className="mb-8 flex flex-col items-center justify-between gap-3 md:flex-row">
          <h1
            className="font-display text-4xl uppercase tracking-[3px] md:text-5xl"
            style={{ color: configVisual.corHeroTexto }}
          >
            SEU CARRINHO
          </h1>

          <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#d4af37] bg-[#fff8e1] px-4 py-1.5 text-xs font-bold text-[#7c1d1d]">
            <Store className="h-4 w-4 text-[#b22222]" />
            Unidade: {configLoja.nomeLoja}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <section className="rounded-[35px] bg-white p-6 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)]">
            <h2 className="mb-4 font-display text-2xl uppercase text-[#b22222]">
              Itens Selecionados
            </h2>

            {carrinho.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-[#555555]">
                  Nenhum item no carrinho ainda.
                </p>
                <Link
                  href={`/${queryEmpresa}`}
                  className="mt-4 inline-block rounded-[25px] border-2 border-[#d4af37] bg-[#c1272d] px-5 py-2.5 text-xs font-bold uppercase text-white no-underline hover:bg-[#8b1a1a]"
                >
                  Ver Cardápio
                </Link>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-[#f0e6c8]">
                  {carrinho.map((item: CartItem, index: number) => (
                    <li
                      key={`${item.nome}-${index}`}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        <p className="font-bold text-[#2c2c2c]">
                          {item.quantidade}x {item.nome}
                        </p>
                        <p className="text-xs text-[#666666]">
                          R$ {(item.preco * item.quantidade).toFixed(2)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removerItem(index)}
                        aria-label={`Remover ${item.nome}`}
                        className="cursor-pointer rounded-full p-2 text-[#b22222] transition-colors hover:bg-[#ffeaea]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>

                {resumoItensTexto && (
                  <p className="mt-3 hidden">{resumoItensTexto}</p>
                )}

                <div className="mt-5 flex items-center justify-between border-t-2 border-[#d4af37] pt-4">
                  <span className="text-sm font-bold uppercase text-[#555555]">
                    Total do Pedido
                  </span>
                  <span className="font-display text-3xl text-[#b22222]">
                    R$ {Number(totalValor || 0).toFixed(2)}
                  </span>
                </div>
              </>
            )}
          </section>

          <section className="rounded-[35px] bg-white p-6 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)]">
            <h2 className="mb-4 font-display text-2xl uppercase text-[#b22222]">
              Dados para Entrega
            </h2>

            <form onSubmit={handleFinalizarPedido} className="space-y-4">
              <div>
                <label
                  htmlFor="pedido-nome"
                  className="mb-1 block text-xs font-bold uppercase text-[#2c2c2c]"
                >
                  Seu Nome *
                </label>
                <input
                  id="pedido-nome"
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Nome completo"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-[#fffdf8] px-4 py-2.5 text-sm outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label
                  htmlFor="pedido-telefone"
                  className="mb-1 block text-xs font-bold uppercase text-[#2c2c2c]"
                >
                  WhatsApp / Telefone *
                </label>
                <input
                  id="pedido-telefone"
                  type="tel"
                  required
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                  placeholder="(41) 99999-9999"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-[#fffdf8] px-4 py-2.5 text-sm outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label
                  htmlFor="pedido-email"
                  className="mb-1 block text-xs font-bold uppercase text-[#2c2c2c]"
                >
                  E-mail (opcional)
                </label>
                <input
                  id="pedido-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cliente@email.com"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-[#fffdf8] px-4 py-2.5 text-sm outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label
                  htmlFor="pedido-endereco"
                  className="mb-1 block text-xs font-bold uppercase text-[#2c2c2c]"
                >
                  Endereço Completo *
                </label>
                <textarea
                  id="pedido-endereco"
                  required
                  rows={2}
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="Rua, número, bairro e ponto de referência"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-[#fffdf8] px-4 py-2.5 text-sm outline-none focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label
                  htmlFor="pedido-pagamento"
                  className="mb-1 block text-xs font-bold uppercase text-[#2c2c2c]"
                >
                  Forma de Pagamento
                </label>
                <select
                  id="pedido-pagamento"
                  value={pagamento}
                  onChange={(e) =>
                    setPagamento(e.target.value as TipoPagamento)
                  }
                  className="w-full cursor-pointer rounded-[15px] border-2 border-[#e5d39b] bg-[#fffdf8] px-4 py-2.5 text-sm font-semibold outline-none focus:border-[#d4af37]"
                >
                  <option value="Pix">Pix</option>
                  <option value="Entrega">Pagar na Entrega</option>
                </select>
              </div>

              {erro && (
                <p className="rounded-[12px] border border-[#c1272d] bg-[#ffeaea] px-3.5 py-2.5 text-xs font-semibold text-[#9e1b1f]">
                  {erro}
                </p>
              )}

              <button
                type="submit"
                disabled={enviando || carrinho.length === 0}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[35px] border-[3px] border-[#d4af37] bg-[#c1272d] px-5 py-3.5 text-sm font-bold uppercase tracking-wider text-white shadow-[0_6px_15px_rgba(0,0,0,0.2)] transition-all hover:scale-[1.01] hover:bg-[#8b1a1a] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ShoppingBag className="h-4 w-4" />
                {enviando ? "Enviando Pedido..." : "Finalizar Pedido"}
              </button>
            </form>
          </section>
        </div>
      </main>

      <footer
        className="mt-[60px] px-5 py-10"
        style={{ color: configVisual.corFooterTexto }}
      >
        <div className="mx-auto flex w-full max-w-[1200px] flex-col flex-wrap items-center justify-between gap-10 text-center md:flex-row md:items-start md:text-left">
          <div className="min-w-[250px] flex-1">
            <h3
              className="mb-3.5 text-lg font-bold uppercase"
              style={{ color: configVisual.corFooterTitulo }}
            >
              {configLoja.nomeLoja}
            </h3>
            <p className="mb-2 text-[0.95rem]">
              {configLoja.slogan}
            </p>
          </div>

          <div className="min-w-[250px] flex-1">
            <h4
              className="mb-3.5 text-base font-bold"
              style={{ color: configVisual.corFooterTitulo }}
            >
              FALE CONOSCO
            </h4>
            <ul className="m-0 list-none space-y-2 p-0">
              <li className="text-[0.95rem]">
                <span className="mr-1.5">📧</span>
                Email:{" "}
                <a
                  href={`mailto:${configLoja.email}`}
                  className="no-underline transition-opacity hover:opacity-80"
                  style={{ color: configVisual.corFooterDestaque }}
                >
                  {configLoja.email}
                </a>
              </li>
              <li className="text-[0.95rem]">
                <span className="mr-1.5">📞</span>
                Telefone:{" "}
                <a
                  href={`tel:+${configLoja.whatsapp}`}
                  className="no-underline transition-opacity hover:opacity-80"
                  style={{ color: configVisual.corFooterDestaque }}
                >
                  {configLoja.telefone}
                </a>
              </li>
              <li className="text-[0.95rem]">
                <span className="mr-1.5">📱</span>
                WhatsApp:{" "}
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="no-underline transition-opacity hover:opacity-80"
                  style={{ color: configVisual.corFooterDestaque }}
                >
                  {configLoja.telefone}
                </a>
              </li>
            </ul>
          </div>

          <div className="min-w-[250px] flex-1">
            <h4
              className="mb-3.5 text-base font-bold"
              style={{ color: configVisual.corFooterTitulo }}
            >
              SIGA-NOS
            </h4>
            <div className="flex justify-center gap-[15px] md:justify-start">
              <a
                href={configLoja.facebookUrl}
                target="_blank"
                rel="noreferrer"
                className="font-bold no-underline transition-opacity duration-300 hover:opacity-80"
                style={{ color: configVisual.corFooterTexto }}
              >
                FB
              </a>
              <a
                href={configLoja.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="font-bold no-underline transition-opacity duration-300 hover:opacity-80"
                style={{ color: configVisual.corFooterTexto }}
              >
                IG
              </a>
              <a
                href={configLoja.youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="font-bold no-underline transition-opacity duration-300 hover:opacity-80"
                style={{ color: configVisual.corFooterTexto }}
              >
                YT
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}