"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { doc, getDoc } from "firebase/firestore";
import { useCart } from "@/components/CartProvider";
import { db } from "@/app/lib/firebase";
import { EMPRESA_PADRAO } from "@/app/lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "@/app/lib/lojaAtiva";

interface ConfigPixLoja {
  nomeLoja: string;
  chavePix: string;
  nomeRecebedor: string;
  cidadeRecebedor: string;
}

interface ConfigVisualPix {
  fundoUrl: string;
  corHeaderTexto: string;
  corHeaderDestaque: string;
  corHeroTexto: string;
  corFooterTitulo: string;
  corFooterTexto: string;
  corFooterDestaque: string;
}

const FUNDO_PADRAO = "/img/fundo-bokeh-claro.jpg";
const CHAVE_PIX_PADRAO = "+5541997029155";
const NOME_RECEBEDOR_PADRAO = "PizzasSabores"; // até 25 caracteres
const CIDADE_RECEBEDOR_PADRAO = "Itapoa"; // até 15 caracteres

const CONFIG_PIX_PADRAO: ConfigPixLoja = {
  nomeLoja: "PIZZAS & SABORES",
  chavePix: CHAVE_PIX_PADRAO,
  nomeRecebedor: NOME_RECEBEDOR_PADRAO,
  cidadeRecebedor: CIDADE_RECEBEDOR_PADRAO,
};

const VISUAL_PIX_PADRAO: ConfigVisualPix = {
  fundoUrl: FUNDO_PADRAO,
  corHeaderTexto: "#b22222",
  corHeaderDestaque: "#ffd75e",
  corHeroTexto: "#800020",
  corFooterTitulo: "#600909",
  corFooterTexto: "#000000",
  corFooterDestaque: "#ffd75e",
};

function textoLimpo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function sanitizarRecebedor(nome: string): string {
  const limpo = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .replace(/\s+/g, "")
    .slice(0, 25);
  return limpo || NOME_RECEBEDOR_PADRAO;
}

function sanitizarCidade(cidade: string): string {
  const limpa = cidade
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .trim()
    .slice(0, 15);
  return limpa || CIDADE_RECEBEDOR_PADRAO;
}

function gerarCRC16(payload: string): string {
  const polinomio = 0x1021;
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

function montarPayloadPix(
  valorTotal: number,
  txid: string,
  chavePix: string,
  nomeRecebedor: string,
  cidadeRecebedor: string
): string {
  const valorFormatado = valorTotal.toFixed(2);
  const recebedorFinal = sanitizarRecebedor(nomeRecebedor);
  const cidadeFinal = sanitizarCidade(cidadeRecebedor);

  const payloadSemCRC =
    campo("00", "01") +
    campo(
      "26",
      campo("00", "BR.GOV.BCB.PIX") + campo("01", chavePix || CHAVE_PIX_PADRAO)
    ) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("54", valorFormatado) +
    campo("58", "BR") +
    campo("59", recebedorFinal) +
    campo("60", cidadeFinal) +
    campo("62", campo("05", txid)) +
    "6304";

  const crc = gerarCRC16(payloadSemCRC);
  return payloadSemCRC + crc;
}

export default function PagamentoPixPage() {
  const { totalItens } = useCart();

  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [configPix, setConfigPix] = useState<ConfigPixLoja>(CONFIG_PIX_PADRAO);
  const [configVisual, setConfigVisual] =
    useState<ConfigVisualPix>(VISUAL_PIX_PADRAO);
  const [configCarregada, setConfigCarregada] = useState<boolean>(false);

  const [valorTotal, setValorTotal] = useState<number>(0);
  const [txid] = useState<string>(
    () => "PEDIDO" + Math.floor(Math.random() * 10000)
  );
  const [payloadPix, setPayloadPix] = useState<string>("");
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [copiado, setCopiado] = useState<boolean>(false);
  const [erroQr, setErroQr] = useState<string>("");

  useEffect(() => {
    const empresaResolvida = resolverEmpresaDoCliente() || EMPRESA_PADRAO;
    setEmpresaAtiva(empresaResolvida);

    if (empresaResolvida === EMPRESA_PADRAO) {
      setConfigPix(CONFIG_PIX_PADRAO);
      setConfigVisual(VISUAL_PIX_PADRAO);
      setConfigCarregada(true);
      return;
    }

    let ativo = true;
    setConfigCarregada(false);

    async function carregarConfigEmpresa() {
      try {
        const snap = await getDoc(doc(db, "empresas", empresaResolvida));
        if (!ativo) return;

        if (!snap.exists()) {
          setConfigPix(CONFIG_PIX_PADRAO);
          setConfigVisual(VISUAL_PIX_PADRAO);
          setConfigCarregada(true);
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const pixObj = (data.pix || data.pagamentoPix || {}) as Record<
          string,
          unknown
        >;
        const rodape = (data.footer || data.rodape || {}) as Record<
          string,
          unknown
        >;
        const visualObj = (data.visual || {}) as Record<string, unknown>;

        const nomeEmpresa =
          textoLimpo(data.nomeFantasia || data.nome || data.titulo) ||
          CONFIG_PIX_PADRAO.nomeLoja;

        const chaveExtraida = textoLimpo(
          pixObj.chave ||
            pixObj.chavePix ||
            data.chavePix ||
            rodape.whatsapp ||
            data.whatsapp
        );

        const recebedorExtraido = textoLimpo(
          pixObj.recebedor ||
            pixObj.nomeRecebedor ||
            data.nomeRecebedor ||
            nomeEmpresa
        );

        const cidadeExtraida = textoLimpo(
          pixObj.cidade ||
            pixObj.cidadeRecebedor ||
            data.cidadeRecebedor ||
            data.cidade
        );

        const fundoSalvo = textoLimpo(visualObj.fundoUrl || data.fundoUrl);

        setConfigPix({
          nomeLoja: nomeEmpresa,
          chavePix: chaveExtraida || CHAVE_PIX_PADRAO,
          nomeRecebedor: sanitizarRecebedor(
            recebedorExtraido || NOME_RECEBEDOR_PADRAO
          ),
          cidadeRecebedor: sanitizarCidade(
            cidadeExtraida || CIDADE_RECEBEDOR_PADRAO
          ),
        });

        setConfigVisual({
          fundoUrl: fundoSalvo || FUNDO_PADRAO,
          corHeaderTexto:
            textoLimpo(visualObj.corHeaderTexto) ||
            VISUAL_PIX_PADRAO.corHeaderTexto,
          corHeaderDestaque:
            textoLimpo(visualObj.corHeaderDestaque) ||
            VISUAL_PIX_PADRAO.corHeaderDestaque,
          corHeroTexto:
            textoLimpo(visualObj.corHeroTexto) ||
            VISUAL_PIX_PADRAO.corHeroTexto,
          corFooterTitulo:
            textoLimpo(visualObj.corFooterTitulo) ||
            VISUAL_PIX_PADRAO.corFooterTitulo,
          corFooterTexto:
            textoLimpo(visualObj.corFooterTexto) ||
            VISUAL_PIX_PADRAO.corFooterTexto,
          corFooterDestaque:
            textoLimpo(visualObj.corFooterDestaque) ||
            VISUAL_PIX_PADRAO.corFooterDestaque,
        });
      } catch (err) {
        console.error("Erro ao carregar configurações Pix da empresa:", err);
        if (ativo) {
          setConfigPix(CONFIG_PIX_PADRAO);
          setConfigVisual(VISUAL_PIX_PADRAO);
        }
      } finally {
        if (ativo) {
          setConfigCarregada(true);
        }
      }
    }

    carregarConfigEmpresa();

    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    if (!configCarregada) return;

    let ativo = true;

    async function carregarPix() {
      try {
        setErroQr("");
        const salvoStorage = localStorage.getItem("valorPagamento");
        const paramsUrl = new URLSearchParams(window.location.search);
        const salvoUrl = paramsUrl.get("valor");

        const bruto = salvoStorage || salvoUrl || "0";
        const valorNumerico = parseFloat(bruto);
        const valorValido =
          Number.isFinite(valorNumerico) && valorNumerico > 0
            ? valorNumerico
            : 0;

        const codigoCopiaCola = montarPayloadPix(
          valorValido,
          txid,
          configPix.chavePix,
          configPix.nomeRecebedor,
          configPix.cidadeRecebedor
        );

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
  }, [
    configCarregada,
    configPix.chavePix,
    configPix.nomeRecebedor,
    configPix.cidadeRecebedor,
    txid,
  ]);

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

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  const linkMenuClass =
    "font-semibold no-underline transition-opacity duration-300 hover:opacity-80";

  return (
    <div
      className="flex min-h-screen flex-col overflow-x-hidden bg-cover bg-center bg-fixed font-sans text-[#2c2c2c]"
      style={{ backgroundImage: `url('${configVisual.fundoUrl}')` }}
    >
      {/* Header */}
      <header className="flex flex-col items-center justify-between gap-4 px-6 py-5 md:flex-row md:px-10">
        <h2
          className="font-display text-3xl uppercase tracking-[2px] leading-none md:text-[3.5rem]"
          style={{ color: configVisual.corHeaderTexto }}
        >
          {configPix.nomeLoja}
        </h2>

        <nav>
          <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-5 p-0 md:gap-[30px]">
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
            <li>
              <Link
                href={`/faleconosco${queryEmpresa}`}
                className={linkMenuClass}
                style={{ color: configVisual.corHeaderTexto }}
              >
                Fale Conosco
              </Link>
            </li>
          </ul>
        </nav>
      </header>

      {/* Container do Pix */}
      <main className="mx-auto my-10 w-full max-w-[420px] rounded-[12px] bg-white/95 p-8 text-center shadow-[0_4px_12px_rgba(0,0,0,0.1)] md:p-10">
        <h1 className="mb-4 text-2xl font-bold text-[#28a745]">
          Finalize seu Pedido!
        </h1>
        <h2
          className="mb-4 text-xl font-bold"
          style={{ color: configVisual.corHeroTexto }}
        >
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
          Recebedor: <strong>{configPix.nomeRecebedor}</strong> (
          {configPix.cidadeRecebedor})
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