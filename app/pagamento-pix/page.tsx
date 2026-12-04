"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { useCart } from "@/components/CartProvider";

const CHAVE_PIX = "+5541997029155";
const NOME_RECEBEDOR = "PizzasSabores"; // até 25 caracteres
const CIDADE_RECEBEDOR = "Itapoa"; // até 15 caracteres

function gerarCRC16(payload: string): string {
  let polinomio = 0x1021;
  let resultado = 0xffff;

  for (let i = 0; i < payload.length; i++) {
    resultado ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((resultado & 0x8000) !== 0) {
        resultado = (resultado << 1) ^ polinomio;
      } else {
        resultado <<= 1;
      }
      resultado &= 0xffff;
    }
  }

  return resultado.toString(16).toUpperCase().padStart(4, "0");
}

function campo(id: string, valor: string): string {
  const tamanho = valor.length.toString().padStart(2, "0");
  return id + tamanho + valor;
}

function montarPayloadPix(valorTotal: number, txid: string): string {
  const valorFormatado = valorTotal.toFixed(2);

  const payloadSemCRC =
    campo("00", "01") +
    campo(
      "26",
      campo("00", "BR.GOV.BCB.PIX") + campo("01", CHAVE_PIX)
    ) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("54", valorFormatado) +
    campo("58", "BR") +
    campo("59", NOME_RECEBEDOR) +
    campo("60", CIDADE_RECEBEDOR) +
    campo("62", campo("05", txid)) +
    "6304";

  const crc = gerarCRC16(payloadSemCRC);
  return payloadSemCRC + crc;
}

export default function PagamentoPixPage() {
  const { totalItens } = useCart();

  const [valorTotal, setValorTotal] = useState<number>(0);
  const [payloadPix, setPayloadPix] = useState<string>("");
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [copiado, setCopiado] = useState<boolean>(false);
  const [erroQr, setErroQr] = useState<string>("");

  useEffect(() => {
    let ativo = true;

    async function carregarPix() {
      try {
        const salvoStorage = localStorage.getItem("valorPagamento");
        const paramsUrl = new URLSearchParams(window.location.search);
        const salvoUrl = paramsUrl.get("valor");

        const bruto = salvoStorage || salvoUrl || "0";
        const valorNumerico = parseFloat(bruto);
        const valorValido =
          Number.isFinite(valorNumerico) && valorNumerico > 0
            ? valorNumerico
            : 0;

        const txid = "PEDIDO" + Math.floor(Math.random() * 10000);
        const codigoCopiaCola = montarPayloadPix(valorValido, txid);

        if (!ativo) return;

        setValorTotal(valorValido);
        setPayloadPix(codigoCopiaCola);

        const dataUrl = await QRCode.toDataURL(codigoCopiaCola, {
          width: 200,
          margin: 1,
        });

        if (ativo) {
          setQrCodeUrl(dataUrl);
        }
      } catch {
        if (ativo) {
          setErroQr("Não foi possível gerar o QR Code Pix.");
        }
      }
    }

    carregarPix();

    return () => {
      ativo = false;
    };
  }, []);

  async function handleCopiarPix() {
    if (!payloadPix) return;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(payloadPix);
      } else {
        const tempInput = document.createElement("input");
        tempInput.value = payloadPix;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand("copy");
        document.body.removeChild(tempInput);
      }

      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      alert("Não foi possível copiar o código Pix.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f9f9f9] font-sans text-[#2c2c2c]">
      {/* Header */}
      <header className="flex flex-col items-center justify-between gap-4 px-6 py-5 md:flex-row md:px-10">
        <h2 className="font-display text-3xl uppercase tracking-[2px] leading-none text-[#b22222] md:text-[3.5rem]">
          PIZZAS &amp; SABORES
        </h2>

        <nav>
          <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-5 p-0 md:gap-[30px]">
            <li>
              <Link
                href="/"
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Home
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
            <li>
              <Link
                href="/faleconosco"
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Fale Conosco
              </Link>
            </li>
          </ul>
        </nav>
      </header>

      {/* Container do Pix */}
      <main className="mx-auto my-10 w-full max-w-[420px] rounded-[12px] bg-white p-8 text-center shadow-[0_4px_12px_rgba(0,0,0,0.1)] md:p-10">
        <h1 className="mb-4 text-2xl font-bold text-[#28a745]">
          Finalize seu Pedido!
        </h1>
        <h2 className="mb-4 text-xl font-bold text-[#800020]">
          Pagamento via Pix
        </h2>
        <p className="text-sm text-[#444]">
          Escaneie o QR Code abaixo ou copie a chave Pix para pagar seu pedido.
        </p>

        {/* QR Code */}
        <div
          id="qrcode"
          className="my-5 flex min-h-[200px] items-center justify-center"
        >
          {erroQr ? (
            <span className="text-sm text-red-600">{erroQr}</span>
          ) : qrCodeUrl ? (
            <img
              src={qrCodeUrl}
              alt="QR Code Pix"
              className="h-[200px] w-[200px]"
            />
          ) : (
            <span className="text-sm text-[#666]">Gerando QR Code...</span>
          )}
        </div>

        {/* Valor e dados do recebedor */}
        <p className="mb-2 text-base">
          <strong>Total a pagar:</strong>{" "}
          <span id="valor">R$ {valorTotal.toFixed(2)}</span>
        </p>
        <p className="mb-3 text-xs text-[#666]">
          Recebedor: <strong>{NOME_RECEBEDOR}</strong> ({CIDADE_RECEBEDOR})
        </p>

        {/* Código Pix Copia e Cola */}
        <div
          id="pixKey"
          className="pix-key mt-2.5 select-all break-all rounded-[6px] bg-[#f1f1f1] p-3 text-xs font-bold text-[#222]"
        >
          {payloadPix || "Gerando código Pix..."}
        </div>

        <button
          id="copiar"
          type="button"
          onClick={handleCopiarPix}
          className="mt-4 cursor-pointer rounded-[6px] border-0 bg-[#28a745] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#218838]"
        >
          {copiado ? "Chave Pix Copiada ✓" : "Copiar Chave Pix"}
        </button>

        <p className="footer mt-5 text-sm text-[#555]">
          Seu pagamento será confirmado automaticamente.
          <br />
          Obrigado e bom apetite!
        </p>
      </main>
    </div>
  );
}