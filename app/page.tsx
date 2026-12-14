"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Store } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "./lib/firebase";
import { EMPRESA_PADRAO } from "./lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "./lib/lojaAtiva";
import {
  MapaPersonalizacoes,
  ouvirPersonalizacoesEmpresa,
  resolverPizzasParaEmpresa,
} from "./lib/produtosFirestore";

interface ConfigLojaVitrine {
  nomeLoja: string;
  slogan: string;
  email: string;
  telefone: string;
  whatsapp: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
}

interface ConfigVisualVitrine {
  fundoUrl: string;
  corHeaderTexto: string;
  corHeaderDestaque: string;
  corHeroTexto: string;
  corFooterTitulo: string;
  corFooterTexto: string;
  corFooterDestaque: string;
}

interface ConfigMapaVitrine {
  regiaoTitulo: string;
  endereco: string;
  mapaUrl: string;
  imagemRegiao: string;
}

const FUNDO_BOKEH_PADRAO = "/img/fundo-bokeh-claro.jpg";

const CONFIG_PADRAO: ConfigLojaVitrine = {
  nomeLoja: "Pizzas & Sabores",
  slogan: "Qualidade que a sua família merece",
  email: "pizzas&sabores.com.br",
  telefone: "(41) Click-Whats",
  whatsapp: "5541997029155",
  facebookUrl: "#",
  instagramUrl: "https://www.instagram.com/_tech.lion/",
  youtubeUrl: "#",
};

const VISUAL_PADRAO: ConfigVisualVitrine = {
  fundoUrl: FUNDO_BOKEH_PADRAO,
  corHeaderTexto: "#b22222",
  corHeaderDestaque: "#ffd75e",
  corHeroTexto: "#b22222",
  corFooterTitulo: "#600909",
  corFooterTexto: "#000000",
  corFooterDestaque: "#ffd75e",
};

const MAPA_PADRAO: ConfigMapaVitrine = {
  regiaoTitulo: "",
  endereco: "",
  mapaUrl: "",
  imagemRegiao: "/img/mapa-regiao-padrao.jpg",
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

function montarGoogleMapsHref(params: {
  mapaUrl: string;
  endereco: string;
  regiaoTitulo: string;
  nomeLoja: string;
}): string {
  if (/^https?:\/\//i.test(params.mapaUrl)) {
    return params.mapaUrl;
  }

  const termoBusca = [params.nomeLoja, params.endereco, params.regiaoTitulo]
    .map((item) => item.trim())
    .filter(Boolean)
    .join(" - ");

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    termoBusca || params.nomeLoja
  )}`;
}

export default function HomePage() {
  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [configLoja, setConfigLoja] = useState<ConfigLojaVitrine>(CONFIG_PADRAO);
  const [configMapa, setConfigMapa] = useState<ConfigMapaVitrine>(MAPA_PADRAO);
  const [configVisual, setConfigVisual] =
    useState<ConfigVisualVitrine>(VISUAL_PADRAO);
  const [mapaPersonalizacoes, setMapaPersonalizacoes] =
    useState<MapaPersonalizacoes>({});

  useEffect(() => {
    const empresaResolvida = resolverEmpresaDoCliente() || EMPRESA_PADRAO;
    setEmpresaAtiva(empresaResolvida);

    if (empresaResolvida === EMPRESA_PADRAO) {
      setConfigLoja(CONFIG_PADRAO);
      setConfigMapa(MAPA_PADRAO);
      setConfigVisual(VISUAL_PADRAO);
      setMapaPersonalizacoes({});
      return;
    }

    let ativo = true;
    // Reseta para o padrão antes de buscar os dados específicos da loja
    setConfigLoja(CONFIG_PADRAO);
    setConfigMapa(MAPA_PADRAO);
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
          setConfigMapa(MAPA_PADRAO);
          setConfigVisual(VISUAL_PADRAO);
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const rodape = (data.footer || data.rodape || {}) as Record<
          string,
          unknown
        >;
        const mapaObj = (data.mapa || {}) as Record<string, unknown>;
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

        setConfigMapa({
          regiaoTitulo: textoLimpo(
            mapaObj.regiaoTitulo || data.regiaoTitulo || data.bairro
          ),
          endereco: textoLimpo(mapaObj.endereco || data.endereco),
          mapaUrl: textoLimpo(
            mapaObj.mapaUrl || data.mapaUrl || data.linkMapa
          ),
          imagemRegiao:
            textoLimpo(
              mapaObj.imagemRegiao || data.imagemRegiao || data.imagemMapa
            ) || MAPA_PADRAO.imagemRegiao,
        });
      } catch (err) {
        console.error("Erro ao carregar configurações da empresa:", err);
        if (ativo) {
          setConfigLoja(CONFIG_PADRAO);
          setConfigMapa(MAPA_PADRAO);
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

  const pizzasExibidas = resolverPizzasParaEmpresa(
    empresaAtiva,
    mapaPersonalizacoes
  );

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  const whatsappHref = `https://wa.me/${configLoja.whatsapp}`;

  const googleMapsHref = montarGoogleMapsHref({
    mapaUrl: configMapa.mapaUrl,
    endereco: configMapa.endereco,
    regiaoTitulo: configMapa.regiaoTitulo,
    nomeLoja: configLoja.nomeLoja,
  });

  const descricaoLocal =
    configMapa.endereco ||
    configMapa.regiaoTitulo ||
    `Unidade ${configLoja.nomeLoja}`;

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
              <a
                href="#guia-mapa"
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderTexto }}
              >
                Mapa
              </a>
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
                Carrinho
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

      {/* Botão flutuante WhatsApp */}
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
          className="h-auto w-[55px] rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.25)] transition-transform duration-300 group-hover:scale-120"
        />
      </a>

      {/* Vitrine (Hero / Cardápio) */}
      <section className="px-6 pb-16 pt-16 text-center md:px-10 md:pt-[120px]">
        <div className="mx-auto max-w-[1200px]">
          <h1
            className="mb-4 font-display text-4xl uppercase tracking-[3px] md:text-5xl"
            style={{ color: configVisual.corHeroTexto }}
          >
            CARDÁPIO DA CASA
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
            {pizzasExibidas.map((pizza) => (
              <article
                key={pizza.id}
                className="group flex flex-col justify-between overflow-hidden rounded-t-[50px] rounded-b-[25px] bg-white shadow-[inset_0_0_0_4px_#d4af37,0_6px_15px_rgba(0,0,0,0.2)] transition-all duration-400 hover:-translate-y-3 hover:shadow-[inset_0_0_0_4px_#d4af37,0_18px_40px_rgba(0,0,0,0.2)]"
              >
                <div>
                  <img
                    src={pizza.imagem}
                    alt={pizza.imagemAlt}
                    className="h-[240px] w-full rounded-[40px] border-b-[6px] border-[#d4af37] object-cover transition-transform duration-400 group-hover:scale-105"
                  />

                  <h2 className="mt-5 mb-2.5 px-4 font-display text-[2rem] uppercase tracking-[2px] text-[#b22222]">
                    {pizza.nome}
                  </h2>

                  <p className="mb-4 px-5 text-base text-[#555555]">
                    {pizza.descricao}
                  </p>

                  <ul className="mb-6 list-none px-[25px] text-left">
                    {pizza.ingredientes.map((item) => (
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

                <div className="px-[25px] pb-[25px]">
                  <Link
                    href={anexarQueryEmpresa(pizza.detalhesHref, empresaAtiva)}
                    className="block rounded-[40px] border-[3px] border-[#d4af37] bg-[#c1272d] px-4 py-3.5 font-bold tracking-[1px] text-white no-underline shadow-[0_6px_15px_rgba(0,0,0,0.2)] transition-all duration-300 hover:scale-[1.03] hover:bg-gradient-to-left hover:from-[#8b1a1a] hover:to-[#c9a233]"
                  >
                    Ver Detalhes
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Guia do Mapa — Figura Central da Região com Link Direto para o Google Maps */}
      <section
        id="guia-mapa"
        aria-labelledby="titulo-guia-mapa"
        className="mx-auto max-w-[1200px] px-6 py-12 text-center md:px-10"
      >
        <h2
          id="titulo-guia-mapa"
          className="mb-2 font-display text-4xl uppercase tracking-[2px] md:text-[2.8rem]"
          style={{ color: configVisual.corHeroTexto }}
        >
          ONDE ESTAMOS — {configLoja.nomeLoja}
        </h2>

        {configMapa.regiaoTitulo && (
          <p
            className="mb-5 text-sm font-bold uppercase tracking-wider"
            style={{ color: configVisual.corHeroTexto }}
          >
            Região: {configMapa.regiaoTitulo}
          </p>
        )}

        <a
          href={googleMapsHref}
          target="_blank"
          rel="noreferrer"
          aria-label={`Abrir localização de ${configLoja.nomeLoja} (${descricaoLocal}) no Google Maps`}
          className="group mx-auto block max-w-[760px] overflow-hidden rounded-[35px] border-4 border-[#d4af37] bg-white/95 p-3.5 shadow-[0_10px_25px_rgba(0,0,0,0.18)] transition-all duration-300 hover:-translate-y-1.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#d4af37]"
        >
          <div className="relative h-[260px] w-full overflow-hidden rounded-[26px] sm:h-[320px]">
            <img
              src={configMapa.imagemRegiao || MAPA_PADRAO.imagemRegiao}
              alt={`Imagem da região da unidade ${configLoja.nomeLoja} — ${descricaoLocal}`}
              className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center px-4 pb-5 text-center text-white">
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#d4af37] bg-[#c1272d] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-md transition-colors group-hover:bg-[#8b1a1a] sm:text-sm">
                <MapPin className="h-4 w-4 text-[#ffd75e]" />
                Abrir Localização no Google Maps
              </span>

              <p className="mt-2.5 max-w-[600px] break-words text-sm font-semibold text-[#fff8e1] drop-shadow sm:text-base">
                {descricaoLocal}
              </p>
            </div>
          </div>
        </a>
      </section>

      {/* Footer */}
      <footer
        className="mt-[40px] px-5 py-10"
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