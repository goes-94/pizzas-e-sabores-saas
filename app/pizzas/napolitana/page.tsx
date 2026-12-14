"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import { useCart } from "@/components/CartProvider";
import { db } from "@/app/lib/firebase";
import { EMPRESA_PADRAO } from "@/app/lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "@/app/lib/lojaAtiva";
import {
  EspecificacaoDetalheProduto,
  MapaPersonalizacoes,
  ouvirPersonalizacoesEmpresa,
  resolverPizzaPorSlug,
} from "@/app/lib/produtosFirestore";

interface ConfigLojaProduto {
  nomeLoja: string;
  slogan: string;
  email: string;
  telefone: string;
  whatsapp: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
}

interface ConfigVisualProduto {
  fundoUrl: string;
  corHeaderTexto: string;
  corHeaderDestaque: string;
  corHeroTexto: string;
  corFooterTitulo: string;
  corFooterTexto: string;
  corFooterDestaque: string;
}

const FUNDO_BOKEH_PADRAO = "/img/fundo-bokeh-claro.jpg";

const CONFIG_PADRAO: ConfigLojaProduto = {
  nomeLoja: "Pizzas & Sabores",
  slogan: "Qualidade que a sua família merece",
  email: "pizzas&sabores.com.br",
  telefone: "(41) Click-Whats",
  whatsapp: "5541997029155",
  facebookUrl: "#",
  instagramUrl: "https://www.instagram.com/_tech.lion/",
  youtubeUrl: "#",
};

const VISUAL_PADRAO: ConfigVisualProduto = {
  fundoUrl: FUNDO_BOKEH_PADRAO,
  corHeaderTexto: "#b22222",
  corHeaderDestaque: "#ffd75e",
  corHeroTexto: "#b22222",
  corFooterTitulo: "#600909",
  corFooterTexto: "#000000",
  corFooterDestaque: "#ffd75e",
};

const SLUG_PIZZA = "napolitana";

const ESPECIFICACOES_PADRAO: EspecificacaoDetalheProduto[] = [
  {
    titulo: "Massa Napolitana",
    descricao:
      "Leve, macia e com borda alta, assada em forno de alta temperatura.",
  },
  {
    titulo: "Molho de Tomate",
    descricao: "Preparado com tomates frescos e temperos naturais.",
  },
  {
    titulo: "Mussarela",
    descricao: "Cremosa e derretida, trazendo suavidade ao sabor.",
  },
  {
    titulo: "Orégano",
    descricao: "Toque aromático que realça os sabores.",
  },
  {
    titulo: "Autenticidade Italiana",
    descricao: "Receita tradicional que conquistou o mundo.",
  },
  {
    titulo: "Ideal para Compartilhar",
    descricao:
      "Generosa no tamanho, perfeita para dividir com amigos e família.",
  },
];

const DADOS_PADRAO_PIZZA = {
  nome: "PIZZA NAPOLITANA",
  preco: 49,
  imagem: "/img/NAPOLITANA.webp",
  imagemAlt: "Pizza Napolitana - Imagem Principal",
  descricao:
    "A pizza napolitana é um clássico da tradição italiana, com massa leve e borda alta, coberta por molho de tomate fresco, mussarela e um toque de orégano.",
  tituloDescricaoLonga: "Sabor Tradicional Italiano",
  descricaoLonga:
    "A Pizza Napolitana é considerada a mãe de todas as pizzas. Sua massa leve e borda alta é assada em forno de alta temperatura, garantindo crocância e maciez ao mesmo tempo. O molho de tomate fresco traz acidez equilibrada, enquanto a mussarela derretida adiciona cremosidade. Finalizada com orégano aromático, cada fatia é uma verdadeira viagem ao coração de Nápoles, oferecendo sabor autêntico e tradição em cada mordida.",
  especificacoesDetalhadas: ESPECIFICACOES_PADRAO,
};

function textoLimpo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

export default function NapolitanaPage() {
  const { adicionarItem, totalItens } = useCart();
  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [configLoja, setConfigLoja] = useState<ConfigLojaProduto>(CONFIG_PADRAO);
  const [configVisual, setConfigVisual] =
    useState<ConfigVisualProduto>(VISUAL_PADRAO);
  const [mapaPersonalizacoes, setMapaPersonalizacoes] =
    useState<MapaPersonalizacoes>({});
  const [adicionado, setAdicionado] = useState(false);
  const [currentYear, setCurrentYear] = useState<number>(2026);

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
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
          "Erro ao carregar configurações da empresa na Pizza Napolitana:",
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

  const pizzaResolvida = resolverPizzaPorSlug(
    SLUG_PIZZA,
    empresaAtiva,
    mapaPersonalizacoes
  );

  const nomePizza = pizzaResolvida?.nome || DADOS_PADRAO_PIZZA.nome;
  const precoPizza = Number(pizzaResolvida?.preco ?? DADOS_PADRAO_PIZZA.preco);
  const imagemPizza = pizzaResolvida?.imagem || DADOS_PADRAO_PIZZA.imagem;
  const imagemAltPizza =
    pizzaResolvida?.imagemAlt || `${nomePizza} - Imagem Principal`;
  const descricaoPizza =
    pizzaResolvida?.descricao || DADOS_PADRAO_PIZZA.descricao;

  const tituloSecaoLonga =
    textoLimpo(pizzaResolvida?.tituloDescricaoLonga) ||
    DADOS_PADRAO_PIZZA.tituloDescricaoLonga;

  const textoDescricaoLonga =
    textoLimpo(pizzaResolvida?.descricaoLonga) ||
    DADOS_PADRAO_PIZZA.descricaoLonga;

  const especificacoes =
    pizzaResolvida?.especificacoesDetalhadas &&
    pizzaResolvida.especificacoesDetalhadas.length > 0
      ? pizzaResolvida.especificacoesDetalhadas
      : DADOS_PADRAO_PIZZA.especificacoesDetalhadas;

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  const mensagemWhatsApp = encodeURIComponent(
    `Olá, gostaria de uma pizza ${nomePizza} na ${configLoja.nomeLoja}`
  );
  const whatsappFlutuanteHref = `https://wa.me/${configLoja.whatsapp}`;
  const whatsappPedidoHref = `https://wa.me/${configLoja.whatsapp}?text=${mensagemWhatsApp}`;

  const linkMenuClass =
    "font-semibold no-underline transition-opacity duration-300 hover:opacity-80";

  function handleAdicionarCarrinho() {
    adicionarItem({ nome: nomePizza, preco: precoPizza });
    setAdicionado(true);
    window.setTimeout(() => setAdicionado(false), 1500);
  }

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
          <ul className="menu m-0 flex list-none flex-wrap items-center justify-center gap-6 p-0 md:gap-[30px]">
            <li>
              <Link
                href={`/${queryEmpresa}`}
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderTexto }}
              >
                Home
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
        href={whatsappFlutuanteHref}
        target="_blank"
        rel="noreferrer"
        aria-label="Falar no WhatsApp"
        id="whatsapp-button"
        className="group fixed bottom-5 right-5 z-[9999]"
      >
        <img
          src="/img/icone-whatsapp.webp"
          alt="WhatsApp"
          className="h-auto w-[55px] rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.25)] transition-transform duration-300 group-hover:scale-110"
        />
      </a>

      {/* Seção principal de detalhes */}
      <section className="product-details-section mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
        <div className="product-details-container min-w-0">
          <p className="breadcrumb mb-6 text-sm font-semibold uppercase tracking-wider text-[#555]">
            <Link
              href={`/${queryEmpresa}`}
              className="text-[#b22222] no-underline hover:underline"
            >
              Home
            </Link>{" "}
            / {nomePizza}
          </p>

          <div className="product-content-wrapper flex min-w-0 flex-col items-center gap-8 overflow-hidden rounded-[35px] bg-white/95 p-6 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)] md:flex-row md:items-start md:gap-10 md:p-9">
            {/* Imagem principal */}
            <div className="image-gallery w-full min-w-0 text-center md:w-[380px] md:shrink-0">
              <img
                src={imagemPizza}
                alt={imagemAltPizza}
                className="main-product-image mx-auto h-auto w-full max-w-[380px] rounded-[30px] border-4 border-[#d4af37] object-cover shadow-[0_8px_20px_rgba(0,0,0,0.2)]"
              />
            </div>

            {/* Bloco de detalhes */}
            <div className="details-block w-full min-w-0 flex-1 break-words">
              <h1
                className="product-title mb-3 break-words font-display text-4xl uppercase tracking-wide md:text-[2.8rem]"
                style={{ color: configVisual.corHeroTexto }}
              >
                {nomePizza}
              </h1>

              <p className="product-short-description mb-6 break-words text-[1.05rem] text-[#444444]">
                {descricaoPizza}
              </p>

              <div className="price-and-action mb-7 flex flex-col items-start gap-3">
                <span className="price text-[1.8rem] font-bold text-[#d4af37]">
                  R${precoPizza.toFixed(2).replace(".", ",")}
                </span>

                <a
                  href={whatsappPedidoHref}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-whatsapp rounded-[30px] border-[3px] border-[#dba33b] bg-[#25d366] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white no-underline transition-all duration-300 hover:bg-[#1ebe5d] sm:text-sm"
                >
                  Solicitar via WhatsApp
                </a>

                <button
                  type="button"
                  onClick={handleAdicionarCarrinho}
                  data-nome={nomePizza}
                  data-preco={precoPizza.toFixed(2).replace(".", ",")}
                  className="btn-carrinho cursor-pointer rounded-[30px] border-2 border-[#d4af37] bg-[#c1272d] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-all duration-300 hover:bg-[#8b1a1a] sm:text-sm"
                >
                  {adicionado ? "Adicionado ✓" : "Adicionar ao Carrinho"}
                </button>
              </div>

              <h2
                className="specs-title mt-5 mb-2.5 font-display text-2xl uppercase"
                style={{ color: configVisual.corHeroTexto }}
              >
                Especificações Técnicas
              </h2>
              <ul className="specs-list mb-6 list-none space-y-2 break-words p-0">
                {especificacoes.map((spec) => (
                  <li
                    key={`${spec.titulo}-${spec.descricao}`}
                    className="break-words text-sm text-[#333333] sm:text-base"
                  >
                    <strong>{spec.titulo}:</strong> {spec.descricao}
                  </li>
                ))}
              </ul>

              <h2
                className="description-title mt-5 mb-2.5 break-words font-display text-2xl uppercase"
                style={{ color: configVisual.corHeroTexto }}
              >
                {tituloSecaoLonga}
              </h2>
              <p className="full-description mb-6 break-words text-sm text-[#444444] sm:text-base">
                {textoDescricaoLonga}
              </p>

              <a
                href={whatsappPedidoHref}
                target="_blank"
                rel="noreferrer"
                className="btn-whatsapp mt-8 inline-flex max-w-full items-center gap-2 rounded-[30px] border-2 border-[#d4af37] bg-[#fff8e1] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#b22222] no-underline transition-colors hover:bg-[#ffefc2] sm:text-sm"
              >
                <i className="icon-whatsapp not-italic">📱</i> Fale Conosco e
                Personalize seu Pedido
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        className="main-footer mt-[60px] px-5 py-10"
        style={{ color: configVisual.corFooterTexto }}
      >
        <div className="container footer-grid mx-auto flex w-full max-w-[1200px] flex-col flex-wrap items-center justify-between gap-10 text-center md:flex-row md:items-start md:text-left">
          <div className="footer-column company-info min-w-[250px] flex-1">
            <h3
              className="footer-logo mb-3.5 text-lg font-bold uppercase"
              style={{ color: configVisual.corFooterTitulo }}
            >
              {configLoja.nomeLoja}
            </h3>
            <p className="company-slogan mb-2 text-[0.95rem]">
              {configLoja.slogan}
            </p>
            <p className="copyright-info mb-2 text-[0.95rem]">
              &copy; <span id="current-year">{currentYear}</span>{" "}
              {configLoja.nomeLoja}. Todos os direitos reservados.
            </p>
          </div>

          <div className="footer-column contact-info min-w-[250px] flex-1">
            <h4
              className="column-title mb-3.5 text-base font-bold"
              style={{ color: configVisual.corFooterTitulo }}
            >
              FALE CONOSCO
            </h4>
            <ul className="m-0 list-none space-y-2 p-0">
              <li className="text-[0.95rem]">
                <i className="icon-email mr-1.5 not-italic">📧</i> Email:{" "}
                <a
                  href={`mailto:${configLoja.email}`}
                  className="no-underline transition-opacity hover:opacity-80"
                  style={{ color: configVisual.corFooterDestaque }}
                >
                  {configLoja.email}
                </a>
              </li>
              <li className="text-[0.95rem]">
                <i className="icon-phone mr-1.5 not-italic">📞</i> Telefone:{" "}
                <a
                  href={`tel:+${configLoja.whatsapp}`}
                  className="no-underline transition-opacity hover:opacity-80"
                  style={{ color: configVisual.corFooterDestaque }}
                >
                  {configLoja.telefone}
                </a>
              </li>
              <li className="text-[0.95rem]">
                <i className="icon-whatsapp mr-1.5 not-italic">📱</i> WhatsApp:{" "}
                <a
                  href={whatsappFlutuanteHref}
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

          <div className="footer-column social-media min-w-[250px] flex-1">
            <h4
              className="column-title mb-3.5 text-base font-bold"
              style={{ color: configVisual.corFooterTitulo }}
            >
              SIGA-NOS
            </h4>
            <div className="social-icons flex justify-center gap-[15px] md:justify-start">
              <a
                href={configLoja.facebookUrl}
                target="_blank"
                rel="noreferrer"
                className="social-icon font-bold no-underline transition-opacity duration-300 hover:opacity-80"
                style={{ color: configVisual.corFooterTexto }}
              >
                <i className="icon-facebook not-italic">FB</i>
              </a>
              <a
                href={configLoja.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="social-icon font-bold no-underline transition-opacity duration-300 hover:opacity-80"
                style={{ color: configVisual.corFooterTexto }}
              >
                <i className="icon-instagram not-italic">IG</i>
              </a>
              <a
                href={configLoja.youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="social-icon font-bold no-underline transition-opacity duration-300 hover:opacity-80"
                style={{ color: configVisual.corFooterTexto }}
              >
                <i className="icon-youtube not-italic">YT</i>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}