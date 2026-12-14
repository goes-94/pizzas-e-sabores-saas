"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { useCart, Pedido } from "@/components/CartProvider";
import { db } from "@/app/lib/firebase";
import { EMPRESA_PADRAO } from "@/app/lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "@/app/lib/lojaAtiva";

interface ConfigLojaConfirmacao {
  nomeLoja: string;
  slogan: string;
  email: string;
  telefone: string;
  whatsapp: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
}

interface ConfigVisualConfirmacao {
  fundoUrl: string;
  corHeaderTexto: string;
  corHeaderDestaque: string;
  corHeroTexto: string;
  corFooterTitulo: string;
  corFooterTexto: string;
  corFooterDestaque: string;
}

const STORAGE_PEDIDOS_KEY = "pedidos";
const FUNDO_BOKEH_PADRAO = "/img/fundo-bokeh-claro.jpg";

const CONFIG_PADRAO: ConfigLojaConfirmacao = {
  nomeLoja: "Pizzas & Sabores",
  slogan: "Qualidade que a sua família merece",
  email: "pizzas&sabores.com.br",
  telefone: "(41) Click-Whats",
  whatsapp: "5541997029155",
  facebookUrl: "#",
  instagramUrl: "https://www.instagram.com/_tech.lion/",
  youtubeUrl: "#",
};

const VISUAL_PADRAO: ConfigVisualConfirmacao = {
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

export default function ConfirmacaoPage() {
  const { totalItens } = useCart();

  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [configLoja, setConfigLoja] =
    useState<ConfigLojaConfirmacao>(CONFIG_PADRAO);
  const [configVisual, setConfigVisual] =
    useState<ConfigVisualConfirmacao>(VISUAL_PADRAO);

  const [ultimoPedido, setUltimoPedido] = useState<Pedido | null>(null);
  const [valorPagamento, setValorPagamento] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const rawPedidos = window.localStorage.getItem(STORAGE_PEDIDOS_KEY);
      if (rawPedidos) {
        const lista = JSON.parse(rawPedidos) as Pedido[];
        if (Array.isArray(lista) && lista.length > 0) {
          setUltimoPedido(lista[lista.length - 1]);
        }
      }
    } catch {
      // ignora erro de leitura do localStorage
    }

    const rawValor = window.localStorage.getItem("valorPagamento");
    if (rawValor) {
      const parsed = Number(rawValor);
      if (!Number.isNaN(parsed) && parsed > 0) {
        setValorPagamento(parsed);
      }
    }
  }, []);

  useEffect(() => {
    const empresaResolvida = resolverEmpresaDoCliente() || EMPRESA_PADRAO;
    setEmpresaAtiva(empresaResolvida);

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
          "Erro ao carregar configurações da empresa na Confirmação:",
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

  const valorExibido =
    typeof ultimoPedido?.valor === "number"
      ? ultimoPedido.valor
      : valorPagamento;

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  const whatsappHref = `https://wa.me/${configLoja.whatsapp}`;
  const linkMenuClass =
    "font-semibold no-underline transition-opacity duration-300 hover:opacity-80";

  return (
    <div
      className="min-h-screen overflow-x-hidden bg-cover bg-center bg-fixed font-sans leading-relaxed text-[#2c2c2c]"
      style={{ backgroundImage: `url('${configVisual.fundoUrl}')` }}
    >
      {/* Header */}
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
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderTexto }}
              >
                Carrinho{totalItens > 0 ? ` (${totalItens})` : ""}
              </Link>
            </li>
            <li>
              <Link
                href="/login"
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderDestaque }}
              >
                Painel
              </Link>
            </li>
          </ul>
        </nav>
      </header>

      {/* Botão flutuante WhatsApp */}
      <a
        href={whatsappHref}
        target="_blank"
        rel="noreferrer"
        aria-label="Falar no WhatsApp"
        className="group fixed bottom-5 right-5 z-[9999]"
      >
        <img
          src="/img/Ícone WhatsApp.png"
          alt="WhatsApp"
          className="h-auto w-[55px] rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.25)] transition-transform duration-300 group-hover:scale-110"
        />
      </a>

      {/* Conteúdo Principal */}
      <main className="mx-auto max-w-[680px] px-5 py-10">
        <div className="rounded-[35px] bg-white p-7 text-center shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)] sm:p-9">
          <CheckCircle2 className="mx-auto mb-3 h-16 w-16 text-[#1e8e3e]" />

          <h1
            className="mb-2 font-display text-4xl uppercase tracking-[3px] sm:text-5xl"
            style={{ color: configVisual.corHeroTexto }}
          >
            Pedido Confirmado!
          </h1>
          <p className="mb-6 text-sm text-[#555555]">
            Recebemos os detalhes do seu pedido e ele já entrou na fila de
            preparo. Se precisar complementar alguma informação, fale com a
            gente pelo WhatsApp.
          </p>

          {(ultimoPedido || valorExibido !== null) && (
            <div className="mb-6 rounded-[22px] border-2 border-[#d4af37] bg-[#fff8e1] p-5 text-left text-sm">
              {ultimoPedido?.nome && (
                <p className="mb-1.5">
                  <strong>Cliente:</strong> {ultimoPedido.nome}
                </p>
              )}
              {ultimoPedido?.pagamento && (
                <p className="mb-1.5">
                  <strong>Forma de pagamento:</strong> {ultimoPedido.pagamento}
                </p>
              )}
              {ultimoPedido?.endereco && (
                <p className="mb-1.5">
                  <strong>Endereço:</strong> {ultimoPedido.endereco}
                </p>
              )}
              {ultimoPedido?.pedido && (
                <div className="mt-3 rounded-[14px] border border-[#e5d39b] bg-white p-3 text-xs">
                  <strong
                    className="mb-1 block"
                    style={{ color: configVisual.corHeroTexto }}
                  >
                    Resumo do pedido:
                  </strong>
                  <pre className="whitespace-pre-wrap font-sans text-[#2c2c2c]">
                    {ultimoPedido.pedido}
                  </pre>
                </div>
              )}
              {valorExibido !== null && (
                <p
                  className="mt-3 text-base font-bold"
                  style={{ color: configVisual.corHeroTexto }}
                >
                  Total: R$ {valorExibido.toFixed(2)}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href={`/${queryEmpresa}`}
              className="rounded-[35px] border-[3px] border-[#d4af37] bg-[#c1272d] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white no-underline shadow-[0_6px_15px_rgba(0,0,0,0.2)] transition-all hover:scale-[1.01] hover:bg-gradient-to-r hover:from-[#8b1a1a] hover:to-[#c9a233] sm:text-sm"
            >
              Voltar ao Cardápio
            </Link>

            <Link
              href={`/bebidas${queryEmpresa}`}
              className="rounded-[35px] border-[3px] border-[#d4af37] bg-white px-6 py-3 text-xs font-bold uppercase tracking-wider no-underline transition-all hover:bg-[#fff8e1] sm:text-sm"
              style={{ color: configVisual.corHeroTexto }}
            >
              Ver Bebidas
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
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
            <p className="mb-2 text-[0.95rem]">{configLoja.slogan}</p>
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