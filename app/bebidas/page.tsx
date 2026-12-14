"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Store } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { Bebida } from "@/data/bebidas";
import { useCart } from "@/components/CartProvider";
import { db } from "../lib/firebase";
import { EMPRESA_PADRAO } from "../lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "../lib/lojaAtiva";
import {
  MapaPersonalizacoes,
  ouvirPersonalizacoesEmpresa,
  resolverBebidasParaEmpresa,
} from "../lib/produtosFirestore";

interface ConfigLojaBebidas {
  nomeLoja: string;
  slogan: string;
  email: string;
  telefone: string;
  whatsapp: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
}

interface ConfigVisualBebidas {
  fundoUrl: string;
  corHeaderTexto: string;
  corHeaderDestaque: string;
  corHeroTexto: string;
  corFooterTitulo: string;
  corFooterTexto: string;
  corFooterDestaque: string;
}

const FUNDO_BOKEH_PADRAO = "/img/fundo-bokeh-claro.jpg";

const CONFIG_PADRAO: ConfigLojaBebidas = {
  nomeLoja: "Pizzas & Sabores",
  slogan: "Qualidade que a sua família merece",
  email: "pizzas&sabores.com.br",
  telefone: "(41) Click-Whats",
  whatsapp: "5541997029155",
  facebookUrl: "#",
  instagramUrl: "https://www.instagram.com/_tech.lion/",
  youtubeUrl: "#",
};

const VISUAL_PADRAO: ConfigVisualBebidas = {
  fundoUrl: FUNDO_BOKEH_PADRAO,
  corHeaderTexto: "#b22222",
  corHeaderDestaque: "#ffd75e",
  corHeroTexto: "#b22222",
  corFooterTitulo: "#600909",
  corFooterTexto: "#000000",
  corFooterDestaque: "#ffd75e",
};

function anexarQueryEmpresa(href: string, empresaId: string): string {
  const empresaLimpa = empresaId.trim();
  if (!empresaLimpa || empresaLimpa === EMPRESA_PADRAO) {
    return href;
  }

  const separador = href.includes("?") ? "&" : "?";
  return `${href}${separador}empresa=${encodeURIComponent(empresaLimpa)}`;
}

function textoLimpo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

export default function BebidasPage() {
  const { adicionarItem, totalItens } = useCart();
  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [configLoja, setConfigLoja] = useState<ConfigLojaBebidas>(CONFIG_PADRAO);
  const [configVisual, setConfigVisual] =
    useState<ConfigVisualBebidas>(VISUAL_PADRAO);
  const [mapaPersonalizacoes, setMapaPersonalizacoes] =
    useState<MapaPersonalizacoes>({});
  const [adicionadoId, setAdicionadoId] = useState<string | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const empresaResolvida = resolverEmpresaDoCliente() || EMPRESA_PADRAO;
    setEmpresaAtiva(empresaResolvida);

    if (empresaResolvida === EMPRESA_PADRAO) {
      setConfigLoja(CONFIG_PADRAO);
      setConfigVisual(VISUAL_PADRAO);
      setMapaPersonalizacoes({});
      return;
    }

    let ativo = true;
    setConfigLoja(CONFIG_PADRAO);
    setConfigVisual(VISUAL_PADRAO);

    const unsubscribeProdutos = ouvirPersonalizacoesEmpresa(
      empresaResolvida,
      (novoMapa) => {
        if (ativo) {
          setMapaPersonalizacoes(novoMapa);
        }
      },
      () => {
        if (ativo) {
          setMapaPersonalizacoes({});
        }
      }
    );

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
          "Erro ao carregar configurações da empresa em Bebidas:",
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
      unsubscribeProdutos();
    };
  }, []);

  const bebidasExibidas = resolverBebidasParaEmpresa(
    empresaAtiva,
    mapaPersonalizacoes
  );

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  const whatsappHref = `https://wa.me/${configLoja.whatsapp}`;

  const linkMenuClass =
    "font-semibold no-underline transition-opacity duration-300 hover:opacity-80";

  function handleAdicionar(bebida: Bebida) {
    adicionarItem({ nome: bebida.nome, preco: bebida.preco });
    setAdicionadoId(bebida.id);

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = window.setTimeout(() => {
      setAdicionadoId((atual) => (atual === bebida.id ? null : atual));
    }, 1500);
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
                href={`/mapa${queryEmpresa}`}
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderTexto }}
              >
                Mapa
              </Link>
            </li>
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
                href={`/carrinho${queryEmpresa}`}
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderTexto }}
              >
                Carrinho{totalItens > 0 ? ` (${totalItens})` : ""}
              </Link>
            </li>
            <li>
              <Link
                href={anexarQueryEmpresa("/login", empresaAtiva)}
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderDestaque }}
              >
                Painel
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

      <section className="px-6 pb-20 pt-20 text-center md:px-10 md:pt-[140px]">
        <div className="mx-auto max-w-[1200px]">
          <h1
            className="mb-4 font-display text-4xl uppercase tracking-[3px] md:text-5xl"
            style={{ color: configVisual.corHeroTexto }}
          >
            BEBIDAS DA CASA
          </h1>

          {empresaAtiva && empresaAtiva !== EMPRESA_PADRAO && (
            <div className="mb-10 flex justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#d4af37] bg-[#fff8e1] px-4 py-1.5 text-xs font-bold text-[#7c1d1d]">
                <Store className="h-4 w-4 text-[#b22222]" />
                Unidade: {empresaAtiva}
              </span>
            </div>
          )}

          {(!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) && (
            <div className="mb-12" />
          )}

          <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] justify-center gap-12">
            {bebidasExibidas.map((bebida) => {
              const foiAdicionado = adicionadoId === bebida.id;

              return (
                <article
                  key={bebida.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-t-[50px] rounded-b-[25px] bg-white shadow-[inset_0_0_0_4px_#d4af37,0_6px_15px_rgba(0,0,0,0.2)] transition-all duration-400 hover:-translate-y-3 hover:shadow-[inset_0_0_0_4px_#d4af37,0_18px_40px_rgba(0,0,0,0.2)]"
                >
                  <div>
                    <img
                      src={bebida.imagem}
                      alt={bebida.imagemAlt}
                      className="h-[240px] w-full rounded-[40px] border-b-[6px] border-[#d4af37] object-cover transition-transform duration-400 group-hover:scale-105"
                    />

                    <h2 className="mt-5 mb-2.5 px-4 font-display text-[2rem] uppercase tracking-[2px] text-[#b22222]">
                      {bebida.nome}
                    </h2>

                    <p className="mb-2 px-5 text-lg font-bold text-[#d4af37]">
                      R$ {bebida.preco.toFixed(2)}
                    </p>

                    <p className="mb-4 px-5 text-base text-[#555555]">
                      {bebida.descricao}
                    </p>

                    <ul className="mb-6 list-none px-[25px] text-left">
                      {bebida.ingredientes.map((item) => (
                        <li
                          key={item}
                          className="mb-2 flex items-center text-[0.95rem] text-[#444444]"
                        >
                          <span className="mr-2 text-[#d4af37]">✅</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-col gap-2.5 px-[25px] pb-[25px]">
                    <button
                      type="button"
                      onClick={() => handleAdicionar(bebida)}
                      className="w-full cursor-pointer rounded-[40px] border-[3px] border-[#d4af37] bg-[#c1272d] px-4 py-3 font-bold tracking-[1px] text-white shadow-[0_6px_15px_rgba(0,0,0,0.2)] transition-all duration-300 hover:scale-[1.02] hover:bg-gradient-to-r hover:from-[#8b1a1a] hover:to-[#c9a233]"
                    >
                      {foiAdicionado
                        ? "Adicionado ao Carrinho ✓"
                        : "Adicionar ao Carrinho"}
                    </button>

                    <Link
                      href={anexarQueryEmpresa(bebida.detalhesHref, empresaAtiva)}
                      className="block rounded-[40px] border-2 border-[#d4af37] bg-white px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-[#b22222] no-underline transition-colors hover:bg-[#fff8e1]"
                    >
                      Ver Detalhes
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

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
            <p className="mb-2 text-[0.95rem]">
              &copy; Tech-Lion. Todos os direitos reservados.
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