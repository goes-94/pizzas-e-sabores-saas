"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import { useCart } from "@/components/CartProvider";
import { db } from "@/app/lib/firebase";
import { EMPRESA_PADRAO } from "@/app/lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "@/app/lib/lojaAtiva";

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

function textoLimpo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

export default function QuatroQueijosPage() {
  const { adicionarItem, totalItens } = useCart();
  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [configLoja, setConfigLoja] = useState<ConfigLojaProduto>(CONFIG_PADRAO);
  const [adicionado, setAdicionado] = useState(false);

  useEffect(() => {
    const empresaResolvida = resolverEmpresaDoCliente() || EMPRESA_PADRAO;
    setEmpresaAtiva(empresaResolvida);

    if (empresaResolvida === EMPRESA_PADRAO) {
      setConfigLoja(CONFIG_PADRAO);
      return;
    }

    let ativo = true;
    setConfigLoja(CONFIG_PADRAO);

    async function carregarConfigEmpresa() {
      try {
        const snap = await getDoc(doc(db, "empresas", empresaResolvida));
        if (!ativo) return;

        if (!snap.exists()) {
          setConfigLoja(CONFIG_PADRAO);
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const rodape = (data.footer || data.rodape || {}) as Record<
          string,
          unknown
        >;

        const whatsappExtraido = textoLimpo(
          rodape.whatsapp || data.whatsapp
        ).replace(/\D/g, "");

        const telefoneExtraido = textoLimpo(rodape.telefone || data.telefone);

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
      } catch (err) {
        console.error(
          "Erro ao carregar configurações da empresa na Pizza Quatro Queijos:",
          err
        );
        if (ativo) {
          setConfigLoja(CONFIG_PADRAO);
        }
      }
    }

    carregarConfigEmpresa();

    return () => {
      ativo = false;
    };
  }, []);

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  const mensagemWhatsApp = encodeURIComponent(
    `Olá! Gostaria de fazer o pedido de uma pizza Quatro Queijos na ${configLoja.nomeLoja}!`
  );
  const whatsappFlutuanteHref = `https://wa.me/${configLoja.whatsapp}`;
  const whatsappPedidoHref = `https://wa.me/${configLoja.whatsapp}?text=${mensagemWhatsApp}`;

  function handleAdicionarCarrinho() {
    adicionarItem({ nome: "Pizza Quatro Queijos", preco: 49 });
    setAdicionado(true);
    window.setTimeout(() => setAdicionado(false), 1500);
  }

  const especificacoes = [
    {
      titulo: "Intensidade de Sabores",
      descricao:
        "Combinação de quatro queijos únicos, cada um com sabor próprio.",
    },
    {
      titulo: "Base Crocante e Firme",
      descricao:
        "Massa crocante e firme, assada em forno de alta temperatura.",
    },
    {
      titulo: "Gratinado Dourado",
      descricao: "Queijos gratinados com camada dourada irresistível.",
    },
    {
      titulo: "Fatias Macias e Equilibradas",
      descricao: "Fatias que deslizam macias, mantendo sabor e textura.",
    },
    {
      titulo: "Ingredientes Frescos e Selecionados",
      descricao: "Ingredientes frescos e selecionados, preparados com cuidado.",
    },
    {
      titulo: "Para Todos os Paladares",
      descricao: "Ideal para todos os paladares, do suave ao intenso.",
    },
    {
      titulo: "Generosa e Compartilhável",
      descricao:
        "Generosa no tamanho, perfeita para compartilhar ou saborear sozinho.",
    },
  ];

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed font-sans leading-relaxed text-[#2c2c2c]"
      style={{ backgroundImage: "url('/img/fundo-bokeh-claro.jpg')" }}
    >
      {/* Header */}
      <header className="flex flex-col items-center justify-between gap-4 px-6 py-5 md:flex-row md:px-10">
        <h2 className="font-display text-4xl uppercase tracking-[2px] leading-none text-[#b22222] md:text-[3.5rem]">
          {configLoja.nomeLoja}
        </h2>

        <nav>
          <ul className="menu m-0 flex list-none flex-wrap items-center justify-center gap-6 p-0 md:gap-[30px]">
            <li>
              <Link
                href={`/${queryEmpresa}`}
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Home
              </Link>
            </li>
            <li>
              <Link
                href={`/bebidas${queryEmpresa}`}
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Bebidas
              </Link>
            </li>
            <li>
              <Link
                href={`/carrinho${queryEmpresa}`}
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Carrinho{totalItens > 0 ? ` (${totalItens})` : ""}
              </Link>
            </li>
            <li>
              <Link
                href="/login"
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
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
          src="/img/icone-whatsapp.png"
          alt="WhatsApp"
          className="h-auto w-[55px] rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.25)] transition-transform duration-300 group-hover:scale-110"
        />
      </a>

      {/* Seção principal de detalhes */}
      <section className="product-details-section mx-auto max-w-[1200px] px-5 py-6">
        <div className="product-details-container container">
          <p className="breadcrumb mb-6 text-sm font-semibold uppercase tracking-wider text-[#555]">
            <Link
              href={`/${queryEmpresa}`}
              className="text-[#b22222] no-underline hover:underline"
            >
              Home
            </Link>{" "}
            / Quatro Queijos
          </p>

          <div className="product-content-wrapper flex flex-col items-center gap-10 rounded-[35px] bg-white/95 p-6 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)] md:flex-row md:items-start md:p-9">
            {/* Imagem principal */}
            <div className="image-gallery w-full flex-1 text-center md:min-w-[340px]">
              <img
                src="/img/4 QUEIJOS.webp"
                alt="QUATRO QUEIJOS - Imagem Principal"
                className="main-product-image mx-auto h-auto w-full max-w-[440px] rounded-[30px] border-4 border-[#d4af37] object-cover shadow-[0_8px_20px_rgba(0,0,0,0.2)]"
              />
            </div>

            {/* Bloco de detalhes */}
            <div className="details-block w-full flex-1 md:min-w-[400px]">
              <h1 className="product-title mb-3 font-display text-4xl uppercase tracking-wide text-[#b22222] md:text-[2.8rem]">
                Pizza Quatro Queijos
              </h1>

              <p className="product-short-description mb-5 text-[1.05rem] text-[#444444]">
                A pizza quatro queijos é estruturada como uma obra-prima: firme na
                base, rica no acabamento, equilibrada nos sabores e preparada com
                higiene impecável.
              </p>

              <div className="price-and-action mb-7 flex flex-col items-start gap-3.5 sm:flex-row sm:flex-wrap sm:items-center">
                <span className="price text-[1.8rem] font-bold text-[#d4af37]">
                  R$49,00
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
                  data-item="Pizza Quatro Queijos"
                  data-nome="Pizza Quatro Queijos"
                  data-preco="49,00"
                  className="btn-carrinho cursor-pointer rounded-[30px] border-2 border-[#d4af37] bg-[#c1272d] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-all duration-300 hover:bg-[#8b1a1a] sm:text-sm"
                >
                  {adicionado ? "Adicionado ✓" : "Adicionar ao Carrinho"}
                </button>
              </div>

              <h2 className="specs-title mt-5 mb-2.5 font-display text-2xl uppercase text-[#b22222]">
                Especificações Técnicas
              </h2>
              <ul className="specs-list mb-6 list-none space-y-2 p-0">
                {especificacoes.map((spec) => (
                  <li
                    key={spec.titulo}
                    className="text-sm text-[#333333] sm:text-base"
                  >
                    <strong>{spec.titulo}:</strong> {spec.descricao}
                  </li>
                ))}
              </ul>

              <h2 className="description-title mt-5 mb-2.5 font-display text-2xl uppercase text-[#b22222]">
                Sabor Profundo
              </h2>
              <p className="full-description mb-6 text-sm text-[#444444] sm:text-base">
                Pizza Quatro Queijos, imagine a massa fininha e dourada, levemente
                crocante nas bordas e macia no centro, servindo de base para uma
                mistura irresistível de queijos derretidos. O molho de tomate traz
                acidez e frescor, equilibrando o sabor intenso dos queijos. O
                mussarela garante aquele fio elástico e cremoso; o parmesão
                adiciona um toque salgado e encorpado; o gorgonzola entra com sua
                personalidade marcante e aroma inconfundível; e o provolone fecha o
                conjunto com notas defumadas e um leve toque picante.
              </p>

              <a
                href={whatsappPedidoHref}
                target="_blank"
                rel="noreferrer"
                className="btn-whatsapp mt-20 inline-flex items-center gap-2 rounded-[30px] border-2 border-[#d4af37] bg-[#fff8e1] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#b22222] no-underline transition-colors hover:bg-[#ffefc2] sm:text-sm"
              >
                <i className="icon-whatsapp not-italic">📱</i> Fale Conosco e
                Personalize seu Pedido
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="main-footer mt-[60px] px-5 py-10 text-black">
        <div className="container footer-grid mx-auto flex w-full max-w-[1200px] flex-col flex-wrap items-center justify-between gap-10 text-center md:flex-row md:items-start md:text-left">
          <div className="footer-column company-info min-w-[250px] flex-1">
            <h3 className="footer-logo mb-3.5 text-lg font-bold uppercase text-[#600909]">
              {configLoja.nomeLoja}
            </h3>
            <p className="company-slogan mb-2 text-[0.95rem] text-black">
              {configLoja.slogan}
            </p>
          </div>

          <div className="footer-column contact-info min-w-[250px] flex-1">
            <h4 className="column-title mb-3.5 text-base font-bold text-[#600909]">
              FALE CONOSCO
            </h4>
            <ul className="m-0 list-none space-y-2 p-0">
              <li className="text-[0.95rem] text-black">
                <i className="icon-email mr-1.5 not-italic">📧</i> Email:{" "}
                <a
                  href={`mailto:${configLoja.email}`}
                  className="text-[#5f2020] no-underline transition-colors hover:text-[#ff0000]"
                >
                  {configLoja.email}
                </a>
              </li>
              <li className="text-[0.95rem] text-black">
                <i className="icon-phone mr-1.5 not-italic">📞</i> Telefone:{" "}
                <a
                  href={`tel:+${configLoja.whatsapp}`}
                  className="text-[#5f2020] no-underline transition-colors hover:text-[#ff0000]"
                >
                  {configLoja.telefone}
                </a>
              </li>
              <li className="text-[0.95rem] text-black">
                <i className="icon-whatsapp mr-1.5 not-italic">📱</i> WhatsApp:{" "}
                <a
                  href={whatsappFlutuanteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#5f2020] no-underline transition-colors hover:text-[#ff0000]"
                >
                  {configLoja.telefone}
                </a>
              </li>
            </ul>
          </div>

          <div className="footer-column social-media min-w-[250px] flex-1">
            <h4 className="column-title mb-3.5 text-base font-bold text-[#600909]">
              SIGA-NOS
            </h4>
            <div className="social-icons flex justify-center gap-[15px] md:justify-start">
              <a
                href={configLoja.facebookUrl}
                target="_blank"
                rel="noreferrer"
                className="social-icon font-bold text-[#631d1d] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                <i className="icon-facebook not-italic">FB</i>
              </a>
              <a
                href={configLoja.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="social-icon font-bold text-[#631d1d] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                <i className="icon-instagram not-italic">IG</i>
              </a>
              <a
                href={configLoja.youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="social-icon font-bold text-[#631d1d] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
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