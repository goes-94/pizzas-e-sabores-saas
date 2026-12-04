"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { useCart, Pedido } from "@/components/CartProvider";

const STORAGE_PEDIDOS_KEY = "pedidos";

export default function ConfirmacaoPage() {
  const { totalItens } = useCart();

  const [ultimoPedido, setUltimoPedido] = useState<Pedido | null>(null);
  const [valorPagamento, setValorPagamento] = useState<number | null>(null);

  // const currentYear = new Date().getFullYear();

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

  const valorExibido =
    typeof ultimoPedido?.valor === "number"
      ? ultimoPedido.valor
      : valorPagamento;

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

      {/* Conteúdo Principal */}
      <main className="mx-auto max-w-[680px] px-5 py-10">
        <div className="rounded-[35px] bg-white p-7 text-center shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)] sm:p-9">
          <CheckCircle2 className="mx-auto mb-3 h-16 w-16 text-[#1e8e3e]" />

          <h1 className="mb-2 font-display text-4xl uppercase tracking-[3px] text-[#b22222] sm:text-5xl">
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
                  <strong className="mb-1 block text-[#b22222]">
                    Resumo do pedido:
                  </strong>
                  <pre className="whitespace-pre-wrap font-sans text-[#2c2c2c]">
                    {ultimoPedido.pedido}
                  </pre>
                </div>
              )}
              {valorExibido !== null && (
                <p className="mt-3 text-base font-bold text-[#b22222]">
                  Total: R$ {valorExibido.toFixed(2)}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/"
              className="rounded-[35px] border-[3px] border-[#d4af37] bg-[#c1272d] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white no-underline shadow-[0_6px_15px_rgba(0,0,0,0.2)] transition-all hover:scale-[1.01] hover:bg-gradient-to-r hover:from-[#8b1a1a] hover:to-[#c9a233] sm:text-sm"
            >
              Voltar ao Cardápio
            </Link>

            <Link
              href="/bebidas"
              className="rounded-[35px] border-[3px] border-[#d4af37] bg-white px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#b22222] no-underline transition-all hover:bg-[#fff8e1] sm:text-sm"
            >
              Ver Bebidas
            </Link>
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
