"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useCart } from "./CartProvider";

export interface ProdutoDetalhe {
  id: string;
  slug: string;
  nome: string;
  preco: number;
  imagem: string;
  imagemAlt: string;
  descricaoCurta: string;
  descricaoCompleta: string;
  especificacoes: string[];
  categoriaLabel: string;
  categoriaHref: string;
}

interface ProdutoDetalhesViewProps {
  produto: ProdutoDetalhe;
}

function formatarEspecificacao(spec: string): {
  rotulo: string | null;
  texto: string;
} {
  const separadorIndex = spec.indexOf(":");
  if (separadorIndex > 0 && separadorIndex < 40) {
    return {
      rotulo: spec.slice(0, separadorIndex).trim(),
      texto: spec.slice(separadorIndex + 1).trim(),
    };
  }
  return { rotulo: null, texto: spec };
}

export default function ProdutoDetalhesView({
  produto,
}: ProdutoDetalhesViewProps) {
  const { adicionarItem, totalItens } = useCart();
  const [adicionado, setAdicionado] = useState(false);
  // const [currentYear, setCurrentYear] = useState<number>(2026);
  const timeoutRef = useRef<number | null>(null);

  // useEffect(() => {
  //   setCurrentYear(new Date().getFullYear());
  // }, []);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  function handleAddCarrinho() {
    adicionarItem({ nome: produto.nome, preco: produto.preco });
    setAdicionado(true);

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = window.setTimeout(() => {
      setAdicionado(false);
    }, 1500);
  }

  const textoPedidoWhatsApp = `Olá! Gostaria de fazer o pedido de: ${produto.nome} (R$ ${produto.preco.toFixed(2)})`;
  const linkWhatsAppDireto = `https://wa.me/5541997029155?text=${encodeURIComponent(
    textoPedidoWhatsApp
  )}`;
  const linkWhatsAppPersonalizar = `https://wa.me/5541997029155?text=${encodeURIComponent(
    `Olá! Gostaria de falar com vocês e personalizar meu pedido de ${produto.nome}.`
  )}`;

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed font-sans leading-relaxed text-[#2c2c2c]"
      style={{ backgroundImage: "url('/img/fundo-bokeh-claro.jpg')" }}
    >
      {/* Header */}
      <header className="flex flex-col items-center justify-between gap-4 px-6 py-5 md:flex-row md:px-10">
        <h2 className="font-display text-4xl uppercase tracking-[2px] leading-none text-[#b22222] md:text-[3.5rem]">
          Pizzas &amp; Sabores
        </h2>

        <nav>
          <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-6 p-0 md:gap-[30px]">
            <li>
              <Link
                href="/"
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Cardápio
              </Link>
            </li>
            <li>
              <Link
                href="/bebidas"
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Bebidas
              </Link>
            </li>
            <li>
              <Link
                href="/carrinho"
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
        href="https://wa.me/5541997029155"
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

      {/* Conteúdo de Detalhes */}
      <main className="mx-auto max-w-[1200px] px-5 py-5">
        <nav aria-label="Breadcrumb" className="my-5 text-sm">
          <Link href="/" className="text-[#b22222] no-underline hover:underline">
            Início
          </Link>
          <span className="mx-2 text-[#666]">/</span>
          <Link
            href={produto.categoriaHref}
            className="text-[#b22222] no-underline hover:underline"
          >
            {produto.categoriaLabel}
          </Link>
          <span className="mx-2 text-[#666]">/</span>
          <span className="font-semibold text-[#2c2c2c]">{produto.nome}</span>
        </nav>

        <div className="flex flex-col items-center gap-10 rounded-[35px] bg-white/95 p-6 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)] md:flex-row md:items-start md:p-9">
          {/* Imagem do produto */}
          <div className="w-full flex-1 text-center md:min-w-[340px]">
            <img
              key={produto.imagem}
              src={produto.imagem}
              alt={produto.imagemAlt}
              className="mx-auto h-auto w-full max-w-[440px] rounded-[30px] border-4 border-[#d4af37] bg-[#fffdf7] object-contain shadow-[0_8px_20px_rgba(0,0,0,0.2)]"
            />
          </div>

          {/* Informações e ações */}
          <div className="w-full flex-1 md:min-w-[400px]">
            <h1 className="mb-3 font-display text-4xl uppercase tracking-wide text-[#b22222] md:text-[2.8rem]">
              {produto.nome}
            </h1>

            <p className="mb-5 text-[1.05rem] text-[#444444]">
              {produto.descricaoCurta}
            </p>

            <div className="mb-7 flex flex-col items-start gap-3.5 sm:flex-row sm:flex-wrap sm:items-center">
              <span className="text-[1.8rem] font-bold text-[#d4af37]">
                R$ {produto.preco.toFixed(2)}
              </span>

              <button
                type="button"
                onClick={handleAddCarrinho}
                className="cursor-pointer rounded-[30px] border-2 border-[#d4af37] bg-[#c1272d] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-all duration-300 hover:bg-[#8b1a1a] sm:text-sm"
              >
                {adicionado ? "Adicionado ✓" : "Adicionar ao Carrinho"}
              </button>

              <a
                href={linkWhatsAppDireto}
                target="_blank"
                rel="noreferrer"
                className="rounded-[30px] border-[3px] border-[#dba33b] bg-[#25d366] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white no-underline transition-all duration-300 hover:bg-[#1ebe5d] sm:text-sm"
              >
                Solicitar via WhatsApp
              </a>
            </div>

            <h2 className="mt-5 mb-2.5 font-display text-2xl uppercase text-[#b22222]">
              Especificações e Destaques
            </h2>
            <ul className="mb-6 list-none space-y-2 p-0">
              {produto.especificacoes.map((spec, index) => {
                const { rotulo, texto } = formatarEspecificacao(spec);
                return (
                  <li
                    key={`${spec}-${index}`}
                    className="text-sm text-[#333333] sm:text-base"
                  >
                    <span className="mr-2 text-[#d4af37]">✅</span>
                    {rotulo ? (
                      <>
                        <strong>{rotulo}:</strong> {texto}
                      </>
                    ) : (
                      texto
                    )}
                  </li>
                );
              })}
            </ul>

            <h2 className="mt-5 mb-2.5 font-display text-2xl uppercase text-[#b22222]">
              Sobre o Produto
            </h2>
            <p className="mb-6 text-sm text-[#444444] sm:text-base">
              {produto.descricaoCompleta}
            </p>

            <a
              href={linkWhatsAppPersonalizar}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-[30px] border-2 border-[#d4af37] bg-[#fff8e1] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#b22222] no-underline transition-colors hover:bg-[#ffefc2] sm:text-sm"
            >
              <span>📱</span>
              Fale Conosco e Personalize seu Pedido
            </a>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-[60px] px-5 py-10 text-black">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col flex-wrap items-center justify-between gap-10 text-center md:flex-row md:items-start md:text-left">
          <div className="min-w-[250px] flex-1">
            <h3 className="mb-3.5 text-lg font-bold text-[#600909]">
              PIZZAS &amp; SABORES
            </h3>
            <p className="mb-2 text-[0.95rem] text-black">
              Qualidade que a sua família merece
            </p>
            {/* <p className="mb-2 text-[0.95rem] text-black">
              &copy; <span>{currentYear}</span> Tech-Lion. Todos os direitos
              reservados.
            </p> */}
          </div>

          <div className="min-w-[250px] flex-1">
            <h4 className="mb-3.5 text-base font-bold text-[#600909]">
              FALE CONOSCO
            </h4>
            <ul className="m-0 list-none space-y-2 p-0">
              <li className="text-[0.95rem] text-black">
                <span className="mr-1.5">📧</span>
                Email:{" "}
                <a
                  href="mailto:lucaogaiolas@gmail.com"
                  className="text-[#5f2020] no-underline transition-colors hover:text-[#ff0000]"
                >
                  pizzas&amp;sabores.com.br
                </a>
              </li>
              <li className="text-[0.95rem] text-black">
                <span className="mr-1.5">📞</span>
                Telefone:{" "}
                <a
                  href="tel:+5541997029155"
                  className="text-[#5f2020] no-underline transition-colors hover:text-[#ff0000]"
                >
                  (41) Click-Whats
                </a>
              </li>
              <li className="text-[0.95rem] text-black">
                <span className="mr-1.5">📱</span>
                WhatsApp:{" "}
                <a
                  href="https://wa.me/5541997029155"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#5f2020] no-underline transition-colors hover:text-[#ff0000]"
                >
                  (41) Click-Whats
                </a>
              </li>
            </ul>
          </div>

          <div className="min-w-[250px] flex-1">
            <h4 className="mb-3.5 text-base font-bold text-[#600909]">
              SIGA-NOS
            </h4>
            <div className="flex justify-center gap-[15px] md:justify-start">
              <a
                href="#"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#631d1d] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                FB
              </a>
              <a
                href="https://www.instagram.com/_tech.lion/"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#631d1d] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                IG
              </a>
              <a
                href="#"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#631d1d] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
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