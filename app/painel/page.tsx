"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getDownloadURL, getStorage, ref, uploadBytes } from "firebase/storage";
import {
  BarChart3,
  Building2,
  Check,
  ClipboardList,
  Copy,
  CreditCard,
  LogOut,
  MapPin,
  RefreshCw,
  UtensilsCrossed,
} from "lucide-react";
import EditorProdutosLoja from "@/components/EditorProdutosLoja";
import { auth, db } from "../lib/firebase";
import { sairUsuarioAuth } from "../lib/authFirestore";
import { gerarLinkCompraEmpresa } from "../lib/lojaAtiva";
import { useCart, StatusPedido } from "@/components/CartProvider";
import {
  atualizarStatusPedido as atualizarStatusPedidoFirestore,
  EMPRESA_PADRAO,
  lerPedidosLocalStorage,
  ouvirPedidos as ouvirPedidosFirestore,
  Pedido,
} from "../lib/pedidosFirestore";

interface ConfigLojaPainel {
  nomeLoja: string;
  slogan: string;
  email: string;
  telefone: string;
  whatsapp: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
}

interface ConfigMapaForm {
  regiaoTitulo: string;
  endereco: string;
  mapaUrl: string;
  imagemRegiao: string;
}

interface StatusAssinaturaUnidade {
  ativa: boolean;
  status: string;
  valorMensal: number;
}

type AbaPainel = "pedidos" | "produtos" | "mapa";

const PRICE_ID_ASSINATURA = "price_1Uk9aOACMcKS7wjSdAkpNb5T";

const CONFIG_PADRAO: ConfigLojaPainel = {
  nomeLoja: "Pizzas & Sabores",
  slogan: "Qualidade que a sua família merece",
  email: "pizzas&sabores.com.br",
  telefone: "(41) Click-Whats",
  whatsapp: "5541997029155",
  facebookUrl: "#",
  instagramUrl: "https://www.instagram.com/_tech.lion/",
  youtubeUrl: "#",
};

const MAPA_PADRAO: ConfigMapaForm = {
  regiaoTitulo: "",
  endereco: "",
  mapaUrl: "",
  imagemRegiao: "",
};

const ASSINATURA_PADRAO: StatusAssinaturaUnidade = {
  ativa: false,
  status: "pendente",
  valorMensal: 78,
};

const STATUS_OPCOES: StatusPedido[] = ["Pendente", "Entregue", "Cancelado"];

function textoLimpo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function obterEstiloStatus(status: StatusPedido): React.CSSProperties {
  if (status === "Pendente") {
    return { backgroundColor: "#ffea04", color: "#000000" };
  }
  if (status === "Entregue") {
    return { backgroundColor: "#00ff73", color: "#000000" };
  }
  return { backgroundColor: "#f10707", color: "#ffffff" };
}

function chavePedido(pedido: Pedido, fallbackIndex: number): string {
  return (
    pedido.id ||
    `${pedido.criadoEm || "sem-data"}-${pedido.numero || pedido.nome}-${fallbackIndex}`
  );
}

export default function PainelPage() {
  const router = useRouter();
  const { totalItens } = useCart();

  const [abaAtiva, setAbaAtiva] = useState<AbaPainel>("pedidos");
  const [autorizado, setAutorizado] = useState(false);
  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [configLoja, setConfigLoja] = useState<ConfigLojaPainel>(CONFIG_PADRAO);
  const [usuarioEmail, setUsuarioEmail] = useState<string>("");
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [atualizandoKey, setAtualizandoKey] = useState<string | null>(null);
  const [linkCopiado, setLinkCopiado] = useState(false);
  const [cicloSincronizacao, setCicloSincronizacao] = useState(0);

  // Estado da assinatura Stripe da unidade logada
  const [assinaturaUnidade, setAssinaturaUnidade] =
    useState<StatusAssinaturaUnidade>(ASSINATURA_PADRAO);
  const [iniciandoCheckout, setIniciandoCheckout] = useState(false);
  const [avisoAssinatura, setAvisoAssinatura] = useState<{
    tipo: "sucesso" | "alerta" | "erro";
    texto: string;
  } | null>(null);

  // Estado da localização / mapa da unidade logada
  const [mapaForm, setMapaForm] = useState<ConfigMapaForm>(MAPA_PADRAO);
  const [salvandoMapa, setSalvandoMapa] = useState(false);
  const [enviandoImagem, setEnviandoImagem] = useState(false);
  const [mensagemMapa, setMensagemMapa] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const retornoAssinatura = params.get("assinatura");

    if (retornoAssinatura === "sucesso") {
      setAvisoAssinatura({
        tipo: "sucesso",
        texto:
          "Pagamento enviado ao Stripe! O status da assinatura da unidade será atualizado em instantes.",
      });
    } else if (retornoAssinatura === "cancelada") {
      setAvisoAssinatura({
        tipo: "alerta",
        texto:
          "A assinatura de R$ 78,00/mês não foi concluída. Você pode tentar novamente quando quiser.",
      });
    }
  }, []);

  useEffect(() => {
    setConfigLoja(CONFIG_PADRAO);
    setMapaForm(MAPA_PADRAO);
    setAssinaturaUnidade(ASSINATURA_PADRAO);
    setMensagemMapa(null);

    if (!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) {
      return;
    }

    let ativo = true;

    async function carregarConfigEmpresa() {
      try {
        const snap = await getDoc(doc(db, "empresas", empresaAtiva));
        if (!ativo) return;

        if (!snap.exists()) {
          setConfigLoja(CONFIG_PADRAO);
          setMapaForm(MAPA_PADRAO);
          setAssinaturaUnidade(ASSINATURA_PADRAO);
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const rodape = (data.footer || data.rodape || {}) as Record<
          string,
          unknown
        >;
        const mapaObj = (data.mapa || {}) as Record<string, unknown>;
        const assinaturaObj = (data.assinatura || {}) as Record<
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

        setMapaForm({
          regiaoTitulo: textoLimpo(
            mapaObj.regiaoTitulo || data.regiaoTitulo || data.bairro
          ),
          endereco: textoLimpo(mapaObj.endereco || data.endereco),
          mapaUrl: textoLimpo(
            mapaObj.mapaUrl || data.mapaUrl || data.linkMapa
          ),
          imagemRegiao: textoLimpo(
            mapaObj.imagemRegiao || data.imagemRegiao || data.imagemMapa
          ),
        });

        setAssinaturaUnidade({
          ativa: Boolean(assinaturaObj.ativa),
          status:
            textoLimpo(assinaturaObj.status) ||
            (assinaturaObj.ativa ? "active" : "pendente"),
          valorMensal: Number(assinaturaObj.valorMensal) || 78,
        });
      } catch (err) {
        console.error(
          "[Painel] Erro ao carregar configurações da empresa:",
          err
        );
        if (ativo) {
          setConfigLoja(CONFIG_PADRAO);
          setMapaForm(MAPA_PADRAO);
          setAssinaturaUnidade(ASSINATURA_PADRAO);
        }
      }
    }

    carregarConfigEmpresa();

    return () => {
      ativo = false;
    };
  }, [empresaAtiva]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let unsubscribePedidos: (() => void) | undefined;

    const iniciarEscutaDaEmpresa = (empresaAlvo: string) => {
      const empresaLimpa = textoLimpo(empresaAlvo) || EMPRESA_PADRAO;

      setEmpresaAtiva(empresaLimpa);
      setAutorizado(true);

      setPedidos(
        lerPedidosLocalStorage(empresaLimpa).filter(
          (p) => !p.ocultadoNoPainel && p.empresaId === empresaLimpa
        )
      );

      if (unsubscribePedidos) {
        unsubscribePedidos();
      }

      unsubscribePedidos = ouvirPedidosFirestore(
        (listaRemota) => {
          if (Array.isArray(listaRemota)) {
            const apenasDaEmpresa = (listaRemota as Pedido[]).filter(
              (p) => !p.ocultadoNoPainel && p.empresaId === empresaLimpa
            );
            setPedidos(apenasDaEmpresa);
          }
        },
        {
          empresaId: empresaLimpa,
          onError: (erro) => {
            console.error(
              "[Painel] Falha ao ouvir pedidos no Firestore:",
              erro
            );
          },
        }
      );
    };

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      const flagLocalLogado = window.localStorage.getItem("logado") === "true";

      if (!user && !flagLocalLogado) {
        setAutorizado(false);
        router.replace("/login");
        return;
      }

      let empresaDoUsuario =
        window.localStorage.getItem("empresaId")?.trim() || EMPRESA_PADRAO;
      let emailAtivo =
        window.localStorage.getItem("usuarioEmail")?.trim() || "";

      if (user) {
        window.localStorage.setItem("logado", "true");
        if (user.email) {
          emailAtivo = user.email;
          window.localStorage.setItem("usuarioEmail", user.email);
        }

        try {
          const snapUsuario = await getDoc(doc(db, "usuarios", user.uid));
          if (snapUsuario.exists()) {
            const dadosUsuario = snapUsuario.data() as Record<string, unknown>;
            const empresaPerfil = textoLimpo(
              dadosUsuario.empresaId ||
                dadosUsuario.empresa ||
                dadosUsuario.lojaId
            );
            if (empresaPerfil) {
              empresaDoUsuario = empresaPerfil;
              window.localStorage.setItem("empresaId", empresaPerfil);
            }
          }
        } catch (err) {
          console.error(
            "[Painel] Erro ao consultar empresaId do usuário no Firestore:",
            err
          );
        }
      }

      setUsuarioEmail(emailAtivo);
      iniciarEscutaDaEmpresa(empresaDoUsuario);
    });

    return () => {
      unsubscribeAuth();
      if (typeof unsubscribePedidos === "function") {
        unsubscribePedidos();
      }
    };
  }, [router, cicloSincronizacao]);

  const handleAtualizar = useCallback(() => {
    const empresaAtual =
      typeof window !== "undefined"
        ? window.localStorage.getItem("empresaId")?.trim() || empresaAtiva
        : empresaAtiva;

    setPedidos(
      lerPedidosLocalStorage(empresaAtual).filter(
        (p) => !p.ocultadoNoPainel && p.empresaId === empresaAtual
      )
    );
    setCicloSincronizacao((prev) => prev + 1);
  }, [empresaAtiva]);

  async function handleCopiarLinkLoja() {
    const url = gerarLinkCompraEmpresa(empresaAtiva, "/");
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopiado(true);
      setTimeout(() => setLinkCopiado(false), 2500);
    } catch {
      if (typeof window !== "undefined") {
        window.prompt("Copie o link exclusivo da sua loja:", url);
      }
    }
  }

  async function handleAssinarUnidade() {
    setAvisoAssinatura(null);

    if (!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) {
      setAvisoAssinatura({
        tipo: "erro",
        texto:
          "Entre na conta de uma unidade específica para iniciar a assinatura de R$ 78,00/mês.",
      });
      return;
    }

    setIniciandoCheckout(true);
    try {
      const resposta = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresaId: empresaAtiva,
          email: usuarioEmail,
          priceId: PRICE_ID_ASSINATURA,
        }),
      });

      const dados = (await resposta.json()) as {
        url?: string;
        error?: string;
      };

      if (resposta.ok && dados.url) {
        window.location.href = dados.url;
        return;
      }

      setAvisoAssinatura({
        tipo: "erro",
        texto:
          dados.error ||
          "Não foi possível abrir o checkout da assinatura. Verifique as chaves do Stripe na Vercel.",
      });
    } catch (err) {
      console.error("[Painel] Erro ao iniciar assinatura no Stripe:", err);
      setAvisoAssinatura({
        tipo: "erro",
        texto: "Falha de comunicação ao iniciar o checkout da assinatura.",
      });
    } finally {
      setIniciandoCheckout(false);
    }
  }

  async function handleAlterarStatus(
    index: number,
    pedido: Pedido,
    novoStatus: StatusPedido
  ) {
    const key = chavePedido(pedido, index);
    setAtualizandoKey(key);

    try {
      setPedidos((prev) =>
        prev.map((item, idx) =>
          idx === index ? { ...item, status: novoStatus } : item
        )
      );

      if (pedido.id) {
        await atualizarStatusPedidoFirestore(
          pedido.id,
          novoStatus,
          empresaAtiva
        );
      }
    } catch (err) {
      console.error("[Painel] Erro ao atualizar status do pedido:", err);
    } finally {
      setAtualizandoKey(null);
    }
  }

  async function handleSelecionarArquivoRegiao(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    setMensagemMapa(null);

    if (!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) {
      setMensagemMapa({
        tipo: "erro",
        texto:
          "Entre na conta de uma unidade específica antes de enviar a imagem.",
      });
      e.target.value = "";
      return;
    }

    if (!arquivo.type.startsWith("image/")) {
      setMensagemMapa({
        tipo: "erro",
        texto: "Selecione um arquivo de imagem válido (JPG, PNG, WEBP).",
      });
      e.target.value = "";
      return;
    }

    if (arquivo.size > 3 * 1024 * 1024) {
      setMensagemMapa({
        tipo: "erro",
        texto: "Escolha uma imagem de até 3 MB.",
      });
      e.target.value = "";
      return;
    }

    setEnviandoImagem(true);
    try {
      const storage = getStorage(db.app);
      const extensao = arquivo.name.split(".").pop()?.toLowerCase() || "jpg";
      const caminhoStorage = `empresas/${empresaAtiva}/mapa/regiao.${extensao}`;
      const storageRef = ref(storage, caminhoStorage);

      await uploadBytes(storageRef, arquivo);
      const urlPublica = await getDownloadURL(storageRef);

      setMapaForm((prev) => ({
        ...prev,
        imagemRegiao: urlPublica,
      }));

      setMensagemMapa({
        tipo: "sucesso",
        texto:
          "Imagem enviada ao Storage! Clique em 'Salvar Localização' para gravar na unidade.",
      });
    } catch (err) {
      console.error("[Painel] Erro ao enviar imagem da região:", err);
      setMensagemMapa({
        tipo: "erro",
        texto:
          "Falha ao enviar a imagem. Você também pode informar um caminho em /img/... ou URL.",
      });
    } finally {
      setEnviandoImagem(false);
      e.target.value = "";
    }
  }

  async function handleSalvarMapa(e: React.FormEvent) {
    e.preventDefault();
    setMensagemMapa(null);

    if (!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) {
      setMensagemMapa({
        tipo: "erro",
        texto:
          "Entre com a conta de uma unidade específica para salvar a localização no Firestore.",
      });
      return;
    }

    setSalvandoMapa(true);
    try {
      const regiaoTituloLimpo = textoLimpo(mapaForm.regiaoTitulo);
      const enderecoLimpo = textoLimpo(mapaForm.endereco);
      const mapaUrlLimpo = textoLimpo(mapaForm.mapaUrl);
      const imagemRegiaoLimpo = textoLimpo(mapaForm.imagemRegiao);

      await setDoc(
        doc(db, "empresas", empresaAtiva),
        {
          mapa: {
            regiaoTitulo: regiaoTituloLimpo,
            endereco: enderecoLimpo,
            mapaUrl: mapaUrlLimpo,
            imagemRegiao: imagemRegiaoLimpo,
          },
          regiaoTitulo: regiaoTituloLimpo,
          endereco: enderecoLimpo,
          mapaUrl: mapaUrlLimpo,
          imagemRegiao: imagemRegiaoLimpo,
        },
        { merge: true }
      );

      setMapaForm({
        regiaoTitulo: regiaoTituloLimpo,
        endereco: enderecoLimpo,
        mapaUrl: mapaUrlLimpo,
        imagemRegiao: imagemRegiaoLimpo,
      });

      setMensagemMapa({
        tipo: "sucesso",
        texto: `Localização da unidade (${empresaAtiva}) salva com sucesso!`,
      });
    } catch (err) {
      console.error("[Painel] Erro ao salvar localização no Firestore:", err);
      setMensagemMapa({
        tipo: "erro",
        texto: "Não foi possível salvar a localização. Tente novamente.",
      });
    } finally {
      setSalvandoMapa(false);
    }
  }

  async function handleSair() {
    try {
      await sairUsuarioAuth();
    } catch (err) {
      console.error("[Painel] Erro ao encerrar sessão no Firebase Auth:", err);
    } finally {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("logado");
        window.localStorage.removeItem("empresaId");
        window.localStorage.removeItem("usuarioEmail");
      }
      router.push("/login");
    }
  }

  const faturamentoTotal = useMemo(
    () =>
      pedidos
        .filter((p) => p.status !== "Cancelado")
        .reduce((acc, p) => acc + (Number(p.valor) || 0), 0),
    [pedidos]
  );

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  const whatsappHref = `https://wa.me/${configLoja.whatsapp}`;

  if (!autorizado) {
    return null;
  }

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed font-sans leading-relaxed text-[#2c2c2c]"
      style={{ backgroundImage: "url('/img/fundo-bokeh-claro.jpg')" }}
    >
      <header className="flex flex-col items-center justify-between gap-4 px-6 py-5 md:flex-row md:px-10">
        <h2 className="font-display text-4xl uppercase tracking-[2px] leading-none text-[#b22222] md:text-[3.5rem]">
          {configLoja.nomeLoja}
        </h2>

        <nav>
          <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-6 p-0 md:gap-[30px]">
            <li>
              <Link
                href={`/${queryEmpresa}`}
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Cardápio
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
                href={`/dashboard${queryEmpresa}`}
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Dashboard
              </Link>
            </li>
            <li>
              <Link
                href={`/painel${queryEmpresa}`}
                className="font-semibold text-[#d4af37] underline underline-offset-4"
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

      <main className="mx-auto max-w-[1250px] px-5 py-10">
        <div className="mb-8 flex flex-col items-center justify-between gap-4 md:flex-row">
          <div>
            <h1 className="text-center font-display text-4xl uppercase tracking-[3px] text-[#b22222] md:text-left md:text-5xl">
              {abaAtiva === "pedidos"
                ? "PAINEL DE PEDIDOS"
                : abaAtiva === "produtos"
                  ? "GERENCIAR PRODUTOS"
                  : "LOCALIZAÇÃO E MAPA"}
            </h1>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs md:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4af37] bg-[#fff8e1] px-3 py-1 font-bold text-[#7c1d1d]">
                <Building2 className="h-3.5 w-3.5 text-[#b22222]" />
                Empresa: {empresaAtiva}
              </span>
              {usuarioEmail && (
                <span className="rounded-full bg-white/85 px-3 py-1 font-medium text-[#555555]">
                  {usuarioEmail}
                </span>
              )}
              <span
                className={`rounded-full border px-3 py-1 font-bold ${
                  assinaturaUnidade.ativa
                    ? "border-green-700/30 bg-green-100 text-green-900"
                    : "border-[#d4af37] bg-white/90 text-[#7c1d1d]"
                }`}
              >
                Assinatura (R${" "}
                {assinaturaUnidade.valorMensal.toFixed(2).replace(".", ",")}/mês):{" "}
                {assinaturaUnidade.ativa ? "Ativa" : "Pendente"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={iniciandoCheckout}
              onClick={handleAssinarUnidade}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[25px] border-2 border-[#d4af37] bg-[#b22222] px-4 py-2 text-xs font-bold uppercase text-white transition-colors hover:bg-[#8b1a1a] disabled:opacity-60"
            >
              <CreditCard className="h-4 w-4" />
              {iniciandoCheckout
                ? "Abrindo Stripe..."
                : assinaturaUnidade.ativa
                  ? "Assinatura Ativa (R$ 78/mês)"
                  : "Assinar R$ 78/mês"}
            </button>

            <button
              type="button"
              onClick={handleCopiarLinkLoja}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[25px] border-2 border-[#d4af37] bg-[#fff8e1] px-4 py-2 text-xs font-bold uppercase text-[#7c1d1d] transition-colors hover:bg-[#ffefc2]"
            >
              {linkCopiado ? (
                <>
                  <Check className="h-4 w-4 text-green-700" />
                  Link Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Link da Loja
                </>
              )}
            </button>

            <Link
              href={`/dashboard${queryEmpresa}`}
              className="inline-flex items-center gap-2 rounded-[25px] border-2 border-[#d4af37] bg-[#fff8e1] px-4 py-2 text-xs font-bold uppercase text-[#b22222] no-underline transition-colors hover:bg-[#ffefc2]"
            >
              <BarChart3 className="h-4 w-4" />
              Dashboard
            </Link>

            {abaAtiva === "pedidos" && (
              <button
                type="button"
                onClick={handleAtualizar}
                className="inline-flex cursor-pointer items-center gap-2 rounded-[25px] border-2 border-[#d4af37] bg-white px-4 py-2 text-xs font-bold uppercase text-[#b22222] transition-colors hover:bg-[#fff8e1]"
              >
                <RefreshCw className="h-4 w-4" />
                Atualizar
              </button>
            )}

            <button
              type="button"
              onClick={handleSair}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[25px] border-2 border-[#d4af37] bg-[#c1272d] px-4 py-2 text-xs font-bold uppercase text-white transition-colors hover:bg-[#8b1a1a]"
            >
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </div>

        {avisoAssinatura && (
          <div
            role="status"
            className={`mb-6 rounded-[20px] border px-5 py-3.5 text-sm font-semibold ${
              avisoAssinatura.tipo === "sucesso"
                ? "border-green-600/30 bg-green-50 text-green-800"
                : avisoAssinatura.tipo === "alerta"
                  ? "border-[#d4af37] bg-[#fff8e1] text-[#7c1d1d]"
                  : "border-red-600/30 bg-red-50 text-red-800"
            }`}
          >
            {avisoAssinatura.texto}
          </div>
        )}

        {/* Alternância entre Pedidos, Produtos e Localização */}
        <div className="mb-8 flex flex-wrap items-center justify-center gap-3 md:justify-start">
          <button
            type="button"
            onClick={() => setAbaAtiva("pedidos")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-[25px] border-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-all ${
              abaAtiva === "pedidos"
                ? "border-[#d4af37] bg-[#b22222] text-white shadow-[0_6px_15px_rgba(0,0,0,0.2)]"
                : "border-[#d4af37] bg-white text-[#b22222] hover:bg-[#fff8e1]"
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Pedidos ({pedidos.length})
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva("produtos")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-[25px] border-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-all ${
              abaAtiva === "produtos"
                ? "border-[#d4af37] bg-[#b22222] text-white shadow-[0_6px_15px_rgba(0,0,0,0.2)]"
                : "border-[#d4af37] bg-white text-[#b22222] hover:bg-[#fff8e1]"
            }`}
          >
            <UtensilsCrossed className="h-4 w-4" />
            Editar Produtos
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva("mapa")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-[25px] border-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-all ${
              abaAtiva === "mapa"
                ? "border-[#d4af37] bg-[#b22222] text-white shadow-[0_6px_15px_rgba(0,0,0,0.2)]"
                : "border-[#d4af37] bg-white text-[#b22222] hover:bg-[#fff8e1]"
            }`}
          >
            <MapPin className="h-4 w-4" />
            Localização / Mapa
          </button>
        </div>

        {abaAtiva === "pedidos" ? (
          <>
            <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="rounded-[30px] bg-white p-6 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#666666]">
                  Total de Pedidos ({empresaAtiva})
                </p>
                <p className="mt-1 font-display text-4xl text-[#b22222]">
                  {pedidos.length}
                </p>
              </div>

              <div className="rounded-[30px] bg-white p-6 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#666666]">
                  Faturamento (excl. Cancelados)
                </p>
                <p className="mt-1 font-display text-4xl text-[#b22222]">
                  R$ {faturamentoTotal.toFixed(2)}
                </p>
              </div>
            </div>

            <section className="rounded-[35px] bg-white p-6 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)]">
              {pedidos.length === 0 ? (
                <div className="py-10 text-center">
                  <h2 className="font-display text-3xl uppercase text-[#b22222]">
                    Nenhum pedido registrado para {empresaAtiva}
                  </h2>
                  <p className="mt-2 text-sm text-[#555555]">
                    Assim que novos pedidos forem finalizados para esta empresa,
                    eles aparecerão aqui.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b-2 border-[#d4af37] font-display text-xl uppercase tracking-wide text-[#b22222]">
                        <th className="px-3 py-3">Cliente</th>
                        <th className="px-3 py-3">Contato / Endereço</th>
                        <th className="px-3 py-3">Pedido</th>
                        <th className="px-3 py-3">Pagamento</th>
                        <th className="px-3 py-3">Valor</th>
                        <th className="px-3 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f0e6c8]">
                      {pedidos.map((pedido, index) => {
                        const key = chavePedido(pedido, index);
                        return (
                          <tr
                            key={key}
                            className="align-top hover:bg-[#fffdf7]"
                          >
                            <td className="px-3 py-4">
                              <div className="font-bold text-[#2c2c2c]">
                                {pedido.nome}
                              </div>
                              {pedido.email && (
                                <div className="text-xs text-[#666666]">
                                  {pedido.email}
                                </div>
                              )}
                            </td>

                            <td className="px-3 py-4 text-xs text-[#444444]">
                              <div className="font-semibold">
                                {pedido.numero}
                              </div>
                              <div className="mt-0.5 max-w-[220px] whitespace-pre-line">
                                {pedido.endereco}
                              </div>
                            </td>

                            <td className="px-3 py-4 text-xs text-[#2c2c2c]">
                              <pre className="whitespace-pre-wrap font-sans leading-relaxed">
                                {pedido.pedido}
                              </pre>
                            </td>

                            <td className="px-3 py-4 font-semibold text-[#555555]">
                              {pedido.pagamento}
                            </td>

                            <td className="px-3 py-4 font-bold text-[#b22222]">
                              R$ {(Number(pedido.valor) || 0).toFixed(2)}
                            </td>

                            <td className="px-3 py-4">
                              <select
                                aria-label={`Status do pedido de ${pedido.nome}`}
                                value={pedido.status}
                                disabled={atualizandoKey === key}
                                onChange={(e) =>
                                  handleAlterarStatus(
                                    index,
                                    pedido,
                                    e.target.value as StatusPedido
                                  )
                                }
                                style={obterEstiloStatus(pedido.status)}
                                className="cursor-pointer rounded-[12px] border-2 border-[#2c2c2c]/20 px-3 py-1.5 text-xs font-bold outline-none disabled:opacity-60"
                              >
                                {STATUS_OPCOES.map((statusOpcao) => (
                                  <option
                                    key={statusOpcao}
                                    value={statusOpcao}
                                    className="bg-white text-black"
                                  >
                                    {statusOpcao}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : abaAtiva === "produtos" ? (
          <EditorProdutosLoja empresaId={empresaAtiva} />
        ) : (
          <section className="rounded-[35px] bg-white p-6 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)] md:p-8">
            <h2 className="mb-2 font-display text-3xl uppercase text-[#b22222]">
              Configurar Localização — {configLoja.nomeLoja}
            </h2>
            <p className="mb-6 text-sm text-[#555555]">
              Esses dados definem a imagem central da região e o link do Google
              Maps na página principal da unidade <strong>{empresaAtiva}</strong>.
            </p>

            <form onSubmit={handleSalvarMapa} className="space-y-5">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="regiaoTitulo"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#555555]"
                  >
                    Bairro / Região (opcional)
                  </label>
                  <input
                    id="regiaoTitulo"
                    type="text"
                    value={mapaForm.regiaoTitulo}
                    onChange={(e) =>
                      setMapaForm((prev) => ({
                        ...prev,
                        regiaoTitulo: e.target.value,
                      }))
                    }
                    placeholder="Ex.: Centro / Aventureiro"
                    className="w-full rounded-[14px] border-2 border-[#d4af37]/70 bg-[#fffdf7] px-4 py-2.5 text-sm outline-none focus:border-[#b22222]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="imagemRegiao"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#555555]"
                  >
                    Imagem da Região (URL ou /img/...)
                  </label>
                  <input
                    id="imagemRegiao"
                    type="text"
                    value={mapaForm.imagemRegiao}
                    onChange={(e) =>
                      setMapaForm((prev) => ({
                        ...prev,
                        imagemRegiao: e.target.value,
                      }))
                    }
                    placeholder="Ex.: /img/regiao-unidade.jpg"
                    className="w-full rounded-[14px] border-2 border-[#d4af37]/70 bg-[#fffdf7] px-4 py-2.5 text-sm outline-none focus:border-[#b22222]"
                  />

                  <div className="mt-2">
                    <label
                      htmlFor="arquivoRegiao"
                      className="mb-1 block text-xs font-semibold text-[#555555]"
                    >
                      Ou enviar imagem do computador (Firebase Storage):
                    </label>
                    <input
                      id="arquivoRegiao"
                      type="file"
                      accept="image/*"
                      disabled={enviandoImagem}
                      onChange={handleSelecionarArquivoRegiao}
                      className="block w-full text-xs text-[#444444] file:mr-3 file:cursor-pointer file:rounded-full file:border file:border-[#d4af37] file:bg-[#fff8e1] file:px-4 file:py-1.5 file:text-xs file:font-bold file:text-[#7c1d1d] hover:file:bg-[#ffefc2] disabled:opacity-60"
                    />
                    {enviandoImagem && (
                      <p className="mt-1 text-xs font-semibold text-[#b22222]">
                        Enviando imagem ao Storage...
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {mapaForm.imagemRegiao && (
                <div>
                  <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#555555]">
                    Pré-visualização da Imagem da Região
                  </p>
                  <img
                    src={mapaForm.imagemRegiao}
                    alt={`Pré-visualização da região de ${configLoja.nomeLoja}`}
                    className="h-44 w-full max-w-md rounded-[18px] border-2 border-[#d4af37] object-cover"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="enderecoUnidade"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#555555]"
                >
                  Endereço Completo da Unidade
                </label>
                <input
                  id="enderecoUnidade"
                  type="text"
                  value={mapaForm.endereco}
                  onChange={(e) =>
                    setMapaForm((prev) => ({
                      ...prev,
                      endereco: e.target.value,
                    }))
                  }
                  placeholder="Ex.: Rua XV de Novembro, 123 - Centro, Joinville - SC"
                  className="w-full rounded-[14px] border-2 border-[#d4af37]/70 bg-[#fffdf7] px-4 py-2.5 text-sm outline-none focus:border-[#b22222]"
                />
              </div>

              <div>
                <label
                  htmlFor="mapaUrlUnidade"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#555555]"
                >
                  Link Direto do Google Maps (opcional)
                </label>
                <input
                  id="mapaUrlUnidade"
                  type="url"
                  value={mapaForm.mapaUrl}
                  onChange={(e) =>
                    setMapaForm((prev) => ({
                      ...prev,
                      mapaUrl: e.target.value,
                    }))
                  }
                  placeholder="https://maps.app.goo.gl/... ou https://www.google.com/maps/..."
                  className="w-full rounded-[14px] border-2 border-[#d4af37]/70 bg-[#fffdf7] px-4 py-2.5 text-sm outline-none focus:border-[#b22222]"
                />
                <p className="mt-1 text-xs text-[#666666]">
                  Se deixar em branco, o link do Google Maps será gerado
                  automaticamente com o nome da loja e o endereço.
                </p>
              </div>

              {mensagemMapa && (
                <div
                  role="status"
                  className={`rounded-[16px] border px-4 py-3 text-sm font-semibold ${
                    mensagemMapa.tipo === "sucesso"
                      ? "border-green-600/30 bg-green-50 text-green-800"
                      : "border-red-600/30 bg-red-50 text-red-800"
                  }`}
                >
                  {mensagemMapa.texto}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={salvandoMapa || enviandoImagem}
                  className="cursor-pointer rounded-[25px] border-2 border-[#d4af37] bg-[#c1272d] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#8b1a1a] disabled:opacity-60"
                >
                  {salvandoMapa ? "Salvando..." : "Salvar Localização"}
                </button>
              </div>
            </form>
          </section>
        )}
      </main>

      <footer className="mt-[60px] px-5 py-10 text-black">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col flex-wrap items-center justify-between gap-10 text-center md:flex-row md:items-start md:text-left">
          <div className="min-w-[250px] flex-1">
            <h3 className="mb-3.5 text-lg font-bold uppercase text-[#600909]">
              {configLoja.nomeLoja}
            </h3>
            <p className="mb-2 text-[0.95rem] text-black">
              {configLoja.slogan}
            </p>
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
                  href={`mailto:${configLoja.email}`}
                  className="text-[#5f2020] no-underline transition-colors hover:text-[#ff0000]"
                >
                  {configLoja.email}
                </a>
              </li>
              <li className="text-[0.95rem] text-black">
                <span className="mr-1.5">📞</span>
                Telefone:{" "}
                <a
                  href={`tel:+${configLoja.whatsapp}`}
                  className="text-[#5f2020] no-underline transition-colors hover:text-[#ff0000]"
                >
                  {configLoja.telefone}
                </a>
              </li>
              <li className="text-[0.95rem] text-black">
                <span className="mr-1.5">📱</span>
                WhatsApp:{" "}
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#5f2020] no-underline transition-colors hover:text-[#ff0000]"
                >
                  {configLoja.telefone}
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
                href={configLoja.facebookUrl}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#631d1d] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                FB
              </a>
              <a
                href={configLoja.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#631d1d] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                IG
              </a>
              <a
                href={configLoja.youtubeUrl}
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