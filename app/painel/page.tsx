"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  BarChart3,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  CreditCard,
  ExternalLink,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Menu,
  Palette,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import EditorProdutosLoja from "@/components/EditorProdutosLoja";
import { auth, db } from "../lib/firebase";
import { sairUsuarioAuth } from "../lib/authFirestore";
import { gerarLinkCompraEmpresa } from "../lib/lojaAtiva";
import { StatusPedido } from "@/components/CartProvider";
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

interface ConfigVisualForm {
  fundoUrl: string;
  corHeaderTexto: string;
  corHeaderDestaque: string;
  corHeroTexto: string;
  corFooterTitulo: string;
  corFooterTexto: string;
  corFooterDestaque: string;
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

interface GastoItem {
  id: string;
  item: string;
  fornecedor: string;
  valor: number;
  data: string; // formato YYYY-MM-DD
  criadoEm?: string;
}

type AbaPainel =
  | "pedidos"
  | "gastos"
  | "produtos"
  | "mapa"
  | "aparencia"
  | "assinatura";

const FUNDO_BOKEH_PADRAO = "/img/fundo-bokeh-claro.jpg";
const PRICE_ID_ASSINATURA = "price_1Uk9aOACMcKS7wjSdAkpNb5T";

const CLOUDINARY_CLOUD_NAME = "gpbpddky";
const CLOUDINARY_UPLOAD_PRESET = "rota_pedido_unsigned";

async function enviarImagemParaCloudinary(
  arquivo: File,
  pasta: string
): Promise<string> {
  const formData = new FormData();
  formData.append("file", arquivo);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", pasta);

  const resposta = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!resposta.ok) {
    const detalhe = await resposta.text();
    throw new Error(`Erro Cloudinary (${resposta.status}): ${detalhe}`);
  }

  const dados = (await resposta.json()) as { secure_url?: string };
  if (!dados.secure_url) {
    throw new Error("O Cloudinary não retornou a URL da imagem.");
  }

  return dados.secure_url.replace("/upload/", "/upload/f_auto,q_auto/");
}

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

const VISUAL_PADRAO: ConfigVisualForm = {
  fundoUrl: FUNDO_BOKEH_PADRAO,
  corHeaderTexto: "#b22222",
  corHeaderDestaque: "#ffd75e",
  corHeroTexto: "#b22222",
  corFooterTitulo: "#600909",
  corFooterTexto: "#000000",
  corFooterDestaque: "#ffd75e",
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

function obterBadgeStatus(status: StatusPedido): string {
  if (status === "Pendente") {
    return "bg-amber-100 text-amber-900 border-amber-300";
  }
  if (status === "Entregue") {
    return "bg-emerald-100 text-emerald-900 border-emerald-300";
  }
  return "bg-red-100 text-red-900 border-red-300";
}

function chavePedido(pedido: Pedido, fallbackIndex: number): string {
  return (
    pedido.id ||
    `${pedido.criadoEm || "sem-data"}-${pedido.numero || pedido.nome}-${fallbackIndex}`
  );
}

// Compatível com qualquer campo que venha de Pedido sem erro de tipagem
function obterTextoItens(pedido: Pedido): string {
  const p = pedido as Pedido & {
    pedido?: string;
    itens?: string | Array<{ nome?: string; quantidade?: number }>;
    itensTexto?: string;
  };

  if (typeof p.pedido === "string" && p.pedido.trim()) return p.pedido;
  if (typeof p.itensTexto === "string" && p.itensTexto.trim()) return p.itensTexto;
  if (typeof p.itens === "string" && p.itens.trim()) return p.itens;

  if (Array.isArray(p.itens)) {
    return p.itens
      .map((item) => `${item.quantidade ?? 1}x ${item.nome ?? "Item"}`)
      .join("\n");
  }

  return "-";
}

// Converte qualquer formato de data/Timestamp do Firestore para Date
function converterParaDate(valor: unknown): Date | null {
  if (!valor) return null;
  if (valor instanceof Date) return isNaN(valor.getTime()) ? null : valor;

  if (typeof valor === "object" && valor !== null) {
    const obj = valor as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === "function") {
      const d = obj.toDate();
      return isNaN(d.getTime()) ? null : d;
    }
    if (typeof obj.seconds === "number") {
      return new Date(obj.seconds * 1000);
    }
  }

  if (typeof valor === "number") {
    const d = new Date(valor);
    return isNaN(d.getTime()) ? null : d;
  }

  if (typeof valor === "string") {
    const limpo = valor.trim();
    if (!limpo) return null;
    const matchBr = limpo.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
    if (matchBr) {
      const [, dia, mes, ano, hora = "00", min = "00"] = matchBr;
      const d = new Date(Number(ano), Number(mes) - 1, Number(dia), Number(hora), Number(min));
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(limpo);
    return isNaN(d.getTime()) ? null : d;
  }

  return null;
}

function obterChaveDiaISO(date: Date): string {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, "0");
  const dia = String(date.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function formatarDiaCurto(chaveISO: string): string {
  if (chaveISO === "sem-data") return "Sem data registrada";
  const [ano, mes, dia] = chaveISO.split("-");
  if (!ano || !mes || !dia) return chaveISO;
  return `${dia}/${mes}`;
}

function formatarHora(date: Date | null): string {
  if (!date) return "";
  return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function dataHojeISO(): string {
  return obterChaveDiaISO(new Date());
}

export default function PainelPage() {
  const router = useRouter();

  const [abaAtiva, setAbaAtiva] = useState<AbaPainel>("pedidos");
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  const [filtroStatus, setFiltroStatus] = useState<"Todos" | StatusPedido>("Todos");
  const [diasExpandidos, setDiasExpandidos] = useState<Record<string, boolean>>({});

  const [autorizado, setAutorizado] = useState(false);
  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [configLoja, setConfigLoja] = useState<ConfigLojaPainel>(CONFIG_PADRAO);
  const [usuarioEmail, setUsuarioEmail] = useState<string>("");
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [atualizandoKey, setAtualizandoKey] = useState<string | null>(null);
  const [linkCopiado, setLinkCopiado] = useState(false);
  const [cicloSincronizacao, setCicloSincronizacao] = useState(0);

  // Estados da Planilha de Gastos
  const [gastos, setGastos] = useState<GastoItem[]>([]);
  const [gastoItemInput, setGastoItemInput] = useState("");
  const [gastoFornecedorInput, setGastoFornecedorInput] = useState("");
  const [gastoValorInput, setGastoValorInput] = useState("");
  const [gastoDataInput, setGastoDataInput] = useState<string>(dataHojeISO());
  const [gastoEditandoId, setGastoEditandoId] = useState<string | null>(null);
  const [salvandoGasto, setSalvandoGasto] = useState(false);
  const [filtroMesGasto, setFiltroMesGasto] = useState<string>("todos");

  // Estado Visual (Fundo + Cores de Header, Hero e Footer)
  const [visualForm, setVisualForm] = useState<ConfigVisualForm>(VISUAL_PADRAO);
  const [enviandoFundo, setEnviandoFundo] = useState(false);
  const [salvandoCores, setSalvandoCores] = useState(false);
  const [mensagemFundo, setMensagemFundo] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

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
      setAbaAtiva("assinatura");
      setAvisoAssinatura({
        tipo: "sucesso",
        texto:
          "Pagamento enviado ao Stripe! O status da assinatura da unidade será atualizado em instantes.",
      });
    } else if (retornoAssinatura === "cancelada") {
      setAbaAtiva("assinatura");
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
    setVisualForm(VISUAL_PADRAO);
    setMensagemMapa(null);
    setMensagemFundo(null);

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
          setVisualForm(VISUAL_PADRAO);
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const rodape = (data.footer || data.rodape || {}) as Record<string, unknown>;
        const mapaObj = (data.mapa || {}) as Record<string, unknown>;
        const assinaturaObj = (data.assinatura || {}) as Record<string, unknown>;
        const visualObj = (data.visual || {}) as Record<string, unknown>;

        const whatsappExtraido = textoLimpo(rodape.whatsapp || data.whatsapp).replace(/\D/g, "");
        const telefoneExtraido = textoLimpo(rodape.telefone || data.telefone);
        const fundoSalvo = textoLimpo(visualObj.fundoUrl || data.fundoUrl);

        setConfigLoja({
          nomeLoja:
            textoLimpo(data.nomeFantasia || data.nome || data.titulo) || CONFIG_PADRAO.nomeLoja,
          slogan: textoLimpo(rodape.slogan || data.slogan) || CONFIG_PADRAO.slogan,
          email: textoLimpo(rodape.email || data.email) || CONFIG_PADRAO.email,
          telefone: telefoneExtraido || whatsappExtraido || CONFIG_PADRAO.telefone,
          whatsapp: whatsappExtraido || CONFIG_PADRAO.whatsapp,
          facebookUrl: textoLimpo(rodape.facebookUrl || data.facebookUrl) || CONFIG_PADRAO.facebookUrl,
          instagramUrl: textoLimpo(rodape.instagramUrl || data.instagramUrl) || CONFIG_PADRAO.instagramUrl,
          youtubeUrl: textoLimpo(rodape.youtubeUrl || data.youtubeUrl) || CONFIG_PADRAO.youtubeUrl,
        });

        setVisualForm({
          fundoUrl: fundoSalvo || FUNDO_BOKEH_PADRAO,
          corHeaderTexto:
            textoLimpo(visualObj.corHeaderTexto) || VISUAL_PADRAO.corHeaderTexto,
          corHeaderDestaque:
            textoLimpo(visualObj.corHeaderDestaque) || VISUAL_PADRAO.corHeaderDestaque,
          corHeroTexto:
            textoLimpo(visualObj.corHeroTexto) || VISUAL_PADRAO.corHeroTexto,
          corFooterTitulo:
            textoLimpo(visualObj.corFooterTitulo) || VISUAL_PADRAO.corFooterTitulo,
          corFooterTexto:
            textoLimpo(visualObj.corFooterTexto) || VISUAL_PADRAO.corFooterTexto,
          corFooterDestaque:
            textoLimpo(visualObj.corFooterDestaque) || VISUAL_PADRAO.corFooterDestaque,
        });

        setMapaForm({
          regiaoTitulo: textoLimpo(mapaObj.regiaoTitulo || data.regiaoTitulo || data.bairro),
          endereco: textoLimpo(mapaObj.endereco || data.endereco),
          mapaUrl: textoLimpo(mapaObj.mapaUrl || data.mapaUrl || data.linkMapa),
          imagemRegiao: textoLimpo(mapaObj.imagemRegiao || data.imagemRegiao || data.imagemMapa),
        });

        setAssinaturaUnidade({
          ativa: Boolean(assinaturaObj.ativa),
          status:
            textoLimpo(assinaturaObj.status) ||
            (assinaturaObj.ativa ? "active" : "pendente"),
          valorMensal: Number(assinaturaObj.valorMensal) || 78,
        });
      } catch (err) {
        console.error("[Painel] Erro ao carregar configurações da empresa:", err);
        if (ativo) {
          setConfigLoja(CONFIG_PADRAO);
          setMapaForm(MAPA_PADRAO);
          setAssinaturaUnidade(ASSINATURA_PADRAO);
          setVisualForm(VISUAL_PADRAO);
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
            console.error("[Painel] Falha ao ouvir pedidos no Firestore:", erro);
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
      let emailAtivo = window.localStorage.getItem("usuarioEmail")?.trim() || "";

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
              dadosUsuario.empresaId || dadosUsuario.empresa || dadosUsuario.lojaId
            );
            if (empresaPerfil) {
              empresaDoUsuario = empresaPerfil;
              window.localStorage.setItem("empresaId", empresaPerfil);
            }
          }
        } catch (err) {
          console.error("[Painel] Erro ao consultar empresaId do usuário:", err);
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

  // Escuta em tempo real dos Gastos da empresa no Firestore (com fallback localStorage)
  useEffect(() => {
    if (!autorizado || !empresaAtiva) return;

    const chaveLocal = `gastos_${empresaAtiva}`;
    if (typeof window !== "undefined") {
      try {
        const salvoLocal = window.localStorage.getItem(chaveLocal);
        if (salvoLocal) {
          setGastos(JSON.parse(salvoLocal) as GastoItem[]);
        } else {
          setGastos([]);
        }
      } catch {
        setGastos([]);
      }
    }

    const qGastos = query(
      collection(db, "empresas", empresaAtiva, "gastos"),
      orderBy("data", "desc")
    );

    const unsubscribeGastos = onSnapshot(
      qGastos,
      (snapshot) => {
        const lista: GastoItem[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: docSnap.id,
            item: textoLimpo(d.item),
            fornecedor: textoLimpo(d.fornecedor),
            valor: Number(d.valor) || 0,
            data: textoLimpo(d.data) || dataHojeISO(),
            criadoEm: textoLimpo(d.criadoEm),
          };
        });
        setGastos(lista);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(chaveLocal, JSON.stringify(lista));
        }
      },
      (err) => {
        console.error("[Painel] Erro ao ouvir gastos no Firestore:", err);
      }
    );

    return () => unsubscribeGastos();
  }, [autorizado, empresaAtiva]);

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

      const dados = (await resposta.json()) as { url?: string; error?: string };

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
    pedidoAlvo: Pedido,
    fallbackIndex: number,
    novoStatus: StatusPedido
  ) {
    const key = chavePedido(pedidoAlvo, fallbackIndex);
    setAtualizandoKey(key);

    try {
      setPedidos((prev) =>
        prev.map((item, idx) =>
          chavePedido(item, idx) === key ? { ...item, status: novoStatus } : item
        )
      );

      if (pedidoAlvo.id) {
        await atualizarStatusPedidoFirestore(pedidoAlvo.id, novoStatus, empresaAtiva);
      }
    } catch (err) {
      console.error("[Painel] Erro ao atualizar status do pedido:", err);
    } finally {
      setAtualizandoKey(null);
    }
  }

  // Ações da Planilha de Gastos
  function limparFormularioGasto() {
    setGastoItemInput("");
    setGastoFornecedorInput("");
    setGastoValorInput("");
    setGastoDataInput(dataHojeISO());
    setGastoEditandoId(null);
  }

  async function handleSalvarGasto(e: React.FormEvent) {
    e.preventDefault();
    const itemLimpo = textoLimpo(gastoItemInput);
    const fornecedorLimpo = textoLimpo(gastoFornecedorInput);
    const valorNumerico = parseFloat(gastoValorInput.replace(",", "."));
    const dataLimpa = textoLimpo(gastoDataInput) || dataHojeISO();

    if (!itemLimpo || isNaN(valorNumerico) || valorNumerico <= 0) {
      return;
    }

    setSalvandoGasto(true);
    try {
      if (gastoEditandoId) {
        await updateDoc(doc(db, "empresas", empresaAtiva, "gastos", gastoEditandoId), {
          item: itemLimpo,
          fornecedor: fornecedorLimpo || "Não informado",
          valor: valorNumerico,
          data: dataLimpa,
        });
      } else {
        await addDoc(collection(db, "empresas", empresaAtiva, "gastos"), {
          item: itemLimpo,
          fornecedor: fornecedorLimpo || "Não informado",
          valor: valorNumerico,
          data: dataLimpa,
          criadoEm: new Date().toISOString(),
        });
      }
      limparFormularioGasto();
    } catch (err) {
      console.error("[Painel] Erro ao salvar gasto:", err);
    } finally {
      setSalvandoGasto(false);
    }
  }

  function handleIniciarEdicaoGasto(gasto: GastoItem) {
    setGastoEditandoId(gasto.id);
    setGastoItemInput(gasto.item);
    setGastoFornecedorInput(gasto.fornecedor === "Não informado" ? "" : gasto.fornecedor);
    setGastoValorInput(String(gasto.valor.toFixed(2)).replace(".", ","));
    setGastoDataInput(gasto.data);
  }

  async function handleExcluirGasto(id: string) {
    if (typeof window !== "undefined") {
      const confirmar = window.confirm("Deseja realmente excluir este lançamento de gasto?");
      if (!confirmar) return;
    }
    try {
      await deleteDoc(doc(db, "empresas", empresaAtiva, "gastos", id));
      if (gastoEditandoId === id) {
        limparFormularioGasto();
      }
    } catch (err) {
      console.error("[Painel] Erro ao excluir gasto:", err);
    }
  }

  // Ações de Upload e Restauração do Plano de Fundo (Cloudinary por empresaAtiva + URL no Firestore)
  async function handleSelecionarFundoPersonalizado(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    setMensagemFundo(null);

    if (!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) {
      setMensagemFundo({
        tipo: "erro",
        texto: "Entre na conta de uma unidade específica antes de alterar o plano de fundo.",
      });
      e.target.value = "";
      return;
    }

    if (!arquivo.type.startsWith("image/")) {
      setMensagemFundo({
        tipo: "erro",
        texto: "Selecione um arquivo de imagem válido (JPG, PNG ou WEBP).",
      });
      e.target.value = "";
      return;
    }

    if (arquivo.size > 5 * 1024 * 1024) {
      setMensagemFundo({
        tipo: "erro",
        texto: "A imagem deve ter no máximo 5 MB para carregar rápido para seus clientes.",
      });
      e.target.value = "";
      return;
    }

    setEnviandoFundo(true);
    try {
      const urlOtimizada = await enviarImagemParaCloudinary(
        arquivo,
        `rota-do-pedido/${empresaAtiva}/visual`
      );

      await setDoc(
        doc(db, "empresas", empresaAtiva),
        {
          fundoUrl: urlOtimizada,
          visual: {
            fundoUrl: urlOtimizada,
          },
        },
        { merge: true }
      );

      setVisualForm((prev) => ({ ...prev, fundoUrl: urlOtimizada }));
      setMensagemFundo({
        tipo: "sucesso",
        texto: `Plano de fundo da unidade (${empresaAtiva}) atualizado com sucesso!`,
      });
    } catch (err) {
      console.error("[Painel] Erro ao enviar imagem de fundo:", err);
      setMensagemFundo({
        tipo: "erro",
        texto:
          "Não foi possível enviar a imagem. Confirme se o preset 'rota_pedido_unsigned' está em Unsigned no Cloudinary.",
      });
    } finally {
      setEnviandoFundo(false);
      e.target.value = "";
    }
  }

  async function handleSalvarCoresVisual(e: React.FormEvent) {
    e.preventDefault();
    setMensagemFundo(null);

    if (!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) {
      setMensagemFundo({
        tipo: "erro",
        texto: "Entre na conta de uma unidade específica antes de salvar as cores.",
      });
      return;
    }

    setSalvandoCores(true);
    try {
      const payloadVisual: ConfigVisualForm = {
        fundoUrl: textoLimpo(visualForm.fundoUrl) || FUNDO_BOKEH_PADRAO,
        corHeaderTexto: visualForm.corHeaderTexto || VISUAL_PADRAO.corHeaderTexto,
        corHeaderDestaque: visualForm.corHeaderDestaque || VISUAL_PADRAO.corHeaderDestaque,
        corHeroTexto: visualForm.corHeroTexto || VISUAL_PADRAO.corHeroTexto,
        corFooterTitulo: visualForm.corFooterTitulo || VISUAL_PADRAO.corFooterTitulo,
        corFooterTexto: visualForm.corFooterTexto || VISUAL_PADRAO.corFooterTexto,
        corFooterDestaque: visualForm.corFooterDestaque || VISUAL_PADRAO.corFooterDestaque,
      };

      await setDoc(
        doc(db, "empresas", empresaAtiva),
        {
          visual: payloadVisual,
        },
        { merge: true }
      );

      setVisualForm(payloadVisual);
      setMensagemFundo({
        tipo: "sucesso",
        texto: "Cores de Header, Hero e Footer salvas com sucesso para a unidade!",
      });
    } catch (err) {
      console.error("[Painel] Erro ao salvar cores do visual:", err);
      setMensagemFundo({
        tipo: "erro",
        texto: "Não foi possível salvar as cores. Tente novamente.",
      });
    } finally {
      setSalvandoCores(false);
    }
  }

  async function handleRestaurarFundoPadrao() {
    if (!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) return;
    setEnviandoFundo(true);
    setMensagemFundo(null);

    try {
      await setDoc(
        doc(db, "empresas", empresaAtiva),
        {
          fundoUrl: "",
          visual: {
            fundoUrl: "",
          },
        },
        { merge: true }
      );

      setVisualForm((prev) => ({ ...prev, fundoUrl: FUNDO_BOKEH_PADRAO }));
      setMensagemFundo({
        tipo: "sucesso",
        texto: "Plano de fundo padrão restaurado com sucesso.",
      });
    } catch (err) {
      console.error("[Painel] Erro ao restaurar fundo padrão:", err);
      setMensagemFundo({
        tipo: "erro",
        texto: "Erro ao restaurar o fundo padrão.",
      });
    } finally {
      setEnviandoFundo(false);
    }
  }

  async function handleSelecionarArquivoRegiao(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    setMensagemMapa(null);

    if (!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) {
      setMensagemMapa({
        tipo: "erro",
        texto: "Entre na conta de uma unidade específica antes de enviar a imagem.",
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

    if (arquivo.size > 5 * 1024 * 1024) {
      setMensagemMapa({
        tipo: "erro",
        texto: "Escolha uma imagem de até 5 MB.",
      });
      e.target.value = "";
      return;
    }

    setEnviandoImagem(true);
    try {
      const urlPublica = await enviarImagemParaCloudinary(
        arquivo,
        `rota-do-pedido/${empresaAtiva}/mapa`
      );

      setMapaForm((prev) => ({
        ...prev,
        imagemRegiao: urlPublica,
      }));

      setMensagemMapa({
        tipo: "sucesso",
        texto: "Imagem enviada! Clique em 'Salvar Localização' para aplicar na unidade.",
      });
    } catch (err) {
      console.error("[Painel] Erro ao enviar imagem da região:", err);
      setMensagemMapa({
        tipo: "erro",
        texto: "Falha ao enviar a imagem. Você também pode informar uma URL válida.",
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
        texto: "Entre com a conta de uma unidade específica para salvar a localização.",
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
      console.error("[Painel] Erro ao salvar localização:", err);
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
      console.error("[Painel] Erro ao encerrar sessão:", err);
    } finally {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("logado");
        window.localStorage.removeItem("empresaId");
        window.localStorage.removeItem("usuarioEmail");
        window.localStorage.removeItem("empresaAtiva");
        window.localStorage.clear();
        window.location.replace("/");
      }
      router.replace("/");
    }
  }

  const faturamentoTotal = useMemo(
    () =>
      pedidos
        .filter((p) => p.status !== "Cancelado")
        .reduce((acc, p) => acc + (Number(p.valor) || 0), 0),
    [pedidos]
  );

  const pedidosPendentesCount = useMemo(
    () => pedidos.filter((p) => p.status === "Pendente").length,
    [pedidos]
  );

  const pedidosFiltrados = useMemo(() => {
    if (filtroStatus === "Todos") return pedidos;
    return pedidos.filter((p) => p.status === filtroStatus);
  }, [pedidos, filtroStatus]);

  const { pedidosDeHoje, gruposDiasPassados } = useMemo(() => {
    const hojeISO = dataHojeISO();
    const hojeLista: Array<{ pedido: Pedido; dataObj: Date | null }> = [];
    const mapaPassados = new Map<
      string,
      {
        chaveISO: string;
        labelDia: string;
        itens: Array<{ pedido: Pedido; dataObj: Date | null }>;
        faturamentoDia: number;
      }
    >();

    pedidosFiltrados.forEach((pedido) => {
      const pExtra = pedido as Pedido & { data?: unknown; timestamp?: unknown };
      const dataObj =
        converterParaDate(pedido.criadoEm) ||
        converterParaDate(pExtra.data) ||
        converterParaDate(pExtra.timestamp);

      const chaveDia = dataObj ? obterChaveDiaISO(dataObj) : "sem-data";

      if (chaveDia === hojeISO) {
        hojeLista.push({ pedido, dataObj });
      } else {
        const grupoExistente = mapaPassados.get(chaveDia);
        const valorPedido = pedido.status !== "Cancelado" ? Number(pedido.valor) || 0 : 0;

        if (grupoExistente) {
          grupoExistente.itens.push({ pedido, dataObj });
          grupoExistente.faturamentoDia += valorPedido;
        } else {
          mapaPassados.set(chaveDia, {
            chaveISO: chaveDia,
            labelDia: formatarDiaCurto(chaveDia),
            itens: [{ pedido, dataObj }],
            faturamentoDia: valorPedido,
          });
        }
      }
    });

    const gruposOrdenados = Array.from(mapaPassados.values()).sort((a, b) => {
      if (a.chaveISO === "sem-data") return 1;
      if (b.chaveISO === "sem-data") return -1;
      return b.chaveISO.localeCompare(a.chaveISO);
    });

    return {
      pedidosDeHoje: hojeLista,
      gruposDiasPassados: gruposOrdenados,
    };
  }, [pedidosFiltrados]);

  const mesesDisponiveisGastos = useMemo(() => {
    const setMeses = new Set<string>();
    gastos.forEach((g) => {
      if (g.data && g.data.length >= 7) {
        setMeses.add(g.data.slice(0, 7));
      }
    });
    return Array.from(setMeses).sort((a, b) => b.localeCompare(a));
  }, [gastos]);

  const gastosFiltrados = useMemo(() => {
    if (filtroMesGasto === "todos") return gastos;
    return gastos.filter((g) => g.data.startsWith(filtroMesGasto));
  }, [gastos, filtroMesGasto]);

  const somaTotalGastos = useMemo(
    () => gastosFiltrados.reduce((acc, g) => acc + (Number(g.valor) || 0), 0),
    [gastosFiltrados]
  );

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  const MENU_SECOES = [
    {
      grupo: "Operação Diária",
      itens: [
        {
          id: "pedidos" as AbaPainel,
          label: "Pedidos ao Vivo",
          icon: ClipboardList,
          badge: pedidosPendentesCount > 0 ? String(pedidosPendentesCount) : undefined,
        },
        {
          id: "gastos" as AbaPainel,
          label: "Controle de Gastos",
          icon: Receipt,
        },
      ],
    },
    {
      grupo: "Catálogo & Cardápio",
      itens: [
        {
          id: "produtos" as AbaPainel,
          label: "Produtos e Preços",
          icon: UtensilsCrossed,
        },
      ],
    },
    {
      grupo: "Configurações da Unidade",
      itens: [
        {
          id: "aparencia" as AbaPainel,
          label: "Aparência e Cores",
          icon: ImageIcon,
        },
        {
          id: "mapa" as AbaPainel,
          label: "Localização e Mapa",
          icon: MapPin,
        },
        {
          id: "assinatura" as AbaPainel,
          label: "Plano e Assinatura",
          icon: CreditCard,
          badge: assinaturaUnidade.ativa ? undefined : "Pendente",
        },
      ],
    },
  ];

  if (!autorizado) {
    return null;
  }

  const toggleDiaPassado = (chaveISO: string) => {
    setDiasExpandidos((prev) => ({
      ...prev,
      [chaveISO]: !prev[chaveISO],
    }));
  };

  const renderTabelaPedidos = (
    lista: Array<{ pedido: Pedido; dataObj: Date | null }>,
    prefixoKey: string
  ) => (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50/80 text-xs font-bold uppercase tracking-wider text-gray-600">
            <th className="px-5 py-3.5">Data / Hora</th>
            <th className="px-5 py-3.5">Cliente</th>
            <th className="px-5 py-3.5">Contato / Endereço</th>
            <th className="px-5 py-3.5">Itens do Pedido</th>
            <th className="px-5 py-3.5">Pagamento</th>
            <th className="px-5 py-3.5">Valor</th>
            <th className="px-5 py-3.5">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {lista.map(({ pedido, dataObj }, index) => {
            const key = `${prefixoKey}-${chavePedido(pedido, index)}`;
            const diaFormatado = dataObj ? formatarDiaCurto(obterChaveDiaISO(dataObj)) : "-";
            const horaFormatada = formatarHora(dataObj);

            return (
              <tr
                key={key}
                className="align-top transition-colors hover:bg-amber-50/30"
              >
                <td className="whitespace-nowrap px-5 py-4 text-xs">
                  <div className="font-bold text-gray-800">{diaFormatado}</div>
                  {horaFormatada && (
                    <div className="text-gray-500">{horaFormatada}</div>
                  )}
                </td>

                <td className="px-5 py-4">
                  <div className="font-semibold text-gray-900">{pedido.nome}</div>
                  {pedido.email && (
                    <div className="text-xs text-gray-500">{pedido.email}</div>
                  )}
                </td>

                <td className="px-5 py-4 text-xs text-gray-600">
                  <div className="font-semibold text-gray-800">{pedido.numero}</div>
                  <div className="mt-0.5 max-w-[220px] whitespace-pre-line">
                    {pedido.endereco}
                  </div>
                </td>

                <td className="px-5 py-4 text-xs text-gray-800">
                  <pre className="whitespace-pre-wrap font-sans leading-relaxed">
                    {obterTextoItens(pedido)}
                  </pre>
                </td>

                <td className="px-5 py-4 text-xs font-medium text-gray-700">
                  {pedido.pagamento || "-"}
                </td>

                <td className="px-5 py-4 font-bold text-gray-900">
                  R$ {(Number(pedido.valor) || 0).toFixed(2).replace(".", ",")}
                </td>

                <td className="px-5 py-4">
                  <select
                    value={pedido.status}
                    disabled={atualizandoKey === chavePedido(pedido, index)}
                    onChange={(e) =>
                      handleAlterarStatus(
                        pedido,
                        index,
                        e.target.value as StatusPedido
                      )
                    }
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none transition-opacity disabled:opacity-50 ${obterBadgeStatus(
                      pedido.status
                    )}`}
                  >
                    {STATUS_OPCOES.map((st) => (
                      <option
                        key={st}
                        value={st}
                        className="bg-white text-gray-900"
                      >
                        {st}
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
  );

  const renderSidebarConteudo = () => (
    <div className="flex h-full max-h-screen flex-col bg-[#1c1111] text-white">
      <div className="shrink-0 border-b border-white/10 px-5 py-4">
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af37]">
              Rota do Pedido
            </span>
            <h2 className="mt-0.5 truncate font-display text-xl uppercase tracking-wide text-white">
              {configLoja.nomeLoja}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setMenuMobileAberto(false)}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 md:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-white/5 px-3 py-1.5 text-xs text-gray-300">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-[#d4af37]" />
          <span className="truncate font-medium">ID: {empresaAtiva}</span>
        </div>
      </div>

      <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {MENU_SECOES.map((secao) => (
          <div key={secao.grupo}>
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-gray-400">
              {secao.grupo}
            </p>
            <ul className="space-y-1">
              {secao.itens.map((item) => {
                const Icone = item.icon;
                const ativo = abaAtiva === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setAbaAtiva(item.id);
                        setMenuMobileAberto(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-all ${
                        ativo
                          ? "bg-[#b22222] text-white shadow-sm ring-1 ring-[#d4af37]/60"
                          : "text-gray-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icone
                          className={`h-4 w-4 shrink-0 ${
                            ativo ? "text-[#ffd75e]" : "text-gray-400"
                          }`}
                        />
                        {item.label}
                      </span>
                      {item.badge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            ativo
                              ? "bg-[#ffd75e] text-[#1c1111]"
                              : "bg-[#d4af37]/20 text-[#ffd75e]"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        <div>
          <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Análises & Vitrine
          </p>
          <ul className="space-y-1">
            <li>
              <Link
                href={`/dashboard${queryEmpresa}`}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-gray-300 no-underline transition-all hover:bg-white/10 hover:text-white"
              >
                <span className="flex items-center gap-3">
                  <BarChart3 className="h-4 w-4 shrink-0 text-gray-400" />
                  Dashboard Executivo
                </span>
              </Link>
            </li>
            <li>
              <Link
                href={`/${queryEmpresa}`}
                target="_blank"
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-gray-300 no-underline transition-all hover:bg-white/10 hover:text-white"
              >
                <span className="flex items-center gap-3">
                  <ExternalLink className="h-4 w-4 shrink-0 text-gray-400" />
                  Abrir Cardápio Público
                </span>
              </Link>
            </li>
          </ul>
        </div>
      </nav>

      <div className="shrink-0 border-t border-white/10 bg-[#160d0d] p-3.5">
        {usuarioEmail && (
          <p className="mb-2.5 truncate px-2 text-xs text-gray-400" title={usuarioEmail}>
            {usuarioEmail}
          </p>
        )}
        <button
          type="button"
          onClick={handleSair}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-gray-200 transition-colors hover:border-red-500/50 hover:bg-red-950/60 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Encerrar Sessão
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f6f4ef] font-sans text-[#2c2c2c]">
      <aside className="hidden w-64 shrink-0 md:block">
        <div className="sticky top-0 h-screen">{renderSidebarConteudo()}</div>
      </aside>

      {menuMobileAberto && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMenuMobileAberto(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">
            {renderSidebarConteudo()}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 border-b border-[#e6dcc3] bg-white px-5 py-3.5 shadow-xs md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuMobileAberto(true)}
              className="rounded-lg border border-gray-200 p-2 text-[#2c2c2c] hover:bg-gray-50 md:hidden"
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div>
              <h1 className="font-display text-2xl uppercase tracking-wide text-[#b22222] md:text-3xl">
                {abaAtiva === "pedidos"
                  ? "Pedidos ao Vivo"
                  : abaAtiva === "gastos"
                    ? "Controle de Gastos"
                    : abaAtiva === "produtos"
                      ? "Produtos e Cardápio"
                      : abaAtiva === "aparencia"
                        ? "Aparência e Cores"
                        : abaAtiva === "mapa"
                          ? "Localização e Área de Entrega"
                          : "Plano e Assinatura"}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold sm:inline-flex ${
                assinaturaUnidade.ativa
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-300 bg-amber-50 text-amber-900"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {assinaturaUnidade.ativa ? "Unidade Ativa" : "Assinatura Pendente"}
            </span>

            <button
              type="button"
              onClick={handleCopiarLinkLoja}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#d4af37] bg-[#fff8e1] px-3.5 py-2 text-xs font-bold text-[#7c1d1d] transition-colors hover:bg-[#ffefc2]"
            >
              {linkCopiado ? (
                <>
                  <Check className="h-4 w-4 text-emerald-700" />
                  Link Copiado
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar Link de Vendas
                </>
              )}
            </button>

            <Link
              href={`/${queryEmpresa}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-gray-700 no-underline transition-colors hover:bg-gray-50"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#b22222]" />
              Ver Loja
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1250px] flex-1 px-5 py-8 md:px-8">
          {avisoAssinatura && (
            <div
              role="status"
              className={`mb-6 rounded-2xl border px-5 py-3.5 text-sm font-medium ${
                avisoAssinatura.tipo === "sucesso"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : avisoAssinatura.tipo === "alerta"
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-red-300 bg-red-50 text-red-900"
              }`}
            >
              {avisoAssinatura.texto}
            </div>
          )}

          {/* ABA 1: PEDIDOS AO VIVO + HISTÓRICO POR DIA */}
          {abaAtiva === "pedidos" && (
            <>
              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#e6dcc3] bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Pedidos Totais
                  </p>
                  <p className="mt-1 font-display text-3xl text-[#2c2c2c]">
                    {pedidos.length}
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                    Aguardando Preparo
                  </p>
                  <p className="mt-1 font-display text-3xl text-[#b22222]">
                    {pedidosPendentesCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#e6dcc3] bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Faturamento Válido
                  </p>
                  <p className="mt-1 font-display text-3xl text-emerald-700">
                    R$ {faturamentoTotal.toFixed(2).replace(".", ",")}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#e6dcc3] bg-white p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Saldo Líquido (Vendas - Gastos)
                  </p>
                  <p
                    className={`mt-1 font-display text-3xl ${
                      faturamentoTotal - somaTotalGastos >= 0
                        ? "text-emerald-700"
                        : "text-red-600"
                    }`}
                  >
                    R${" "}
                    {(faturamentoTotal - somaTotalGastos)
                      .toFixed(2)
                      .replace(".", ",")}
                  </p>
                </div>
              </div>

              <section className="rounded-2xl border border-[#e6dcc3] bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-2 inline-flex items-center gap-1.5 rounded-lg bg-[#fff8e1] px-2.5 py-1 text-xs font-bold text-[#7c1d1d]">
                      <Calendar className="h-3.5 w-3.5" />
                      Hoje ({formatarDiaCurto(dataHojeISO())}) — {pedidosDeHoje.length}{" "}
                      {pedidosDeHoje.length === 1 ? "pedido" : "pedidos"}
                    </span>

                    {(["Todos", ...STATUS_OPCOES] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setFiltroStatus(status)}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          filtroStatus === status
                            ? "bg-[#b22222] text-white"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleAtualizar}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sincronizar Agora
                  </button>
                </div>

                {pedidosDeHoje.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <h2 className="font-display text-xl uppercase text-[#b22222]">
                      Nenhum pedido hoje com este filtro
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Os novos pedidos de hoje aparecerão aqui automaticamente. Consulte dias
                      anteriores logo abaixo.
                    </p>
                  </div>
                ) : (
                  renderTabelaPedidos(pedidosDeHoje, "hoje")
                )}
              </section>

              {gruposDiasPassados.length > 0 && (
                <section className="mt-8">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-display text-xl uppercase tracking-wide text-[#2c2c2c]">
                      Histórico de Dias Anteriores ({gruposDiasPassados.length})
                    </h2>
                    <span className="text-xs text-gray-500">
                      Clique em uma data para expandir os pedidos
                    </span>
                  </div>

                  <div className="space-y-3">
                    {gruposDiasPassados.map((grupo) => {
                      const aberto = Boolean(diasExpandidos[grupo.chaveISO]);
                      return (
                        <div
                          key={grupo.chaveISO}
                          className="overflow-hidden rounded-2xl border border-[#e6dcc3] bg-white shadow-xs"
                        >
                          <button
                            type="button"
                            onClick={() => toggleDiaPassado(grupo.chaveISO)}
                            className="flex w-full cursor-pointer items-center justify-between px-6 py-4 text-left transition-colors hover:bg-amber-50/40"
                          >
                            <div className="flex items-center gap-3">
                              {aberto ? (
                                <ChevronDown className="h-4 w-4 text-[#b22222]" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-gray-500" />
                              )}
                              <span className="font-bold text-gray-900">
                                Dia {grupo.labelDia}
                              </span>
                              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700">
                                {grupo.itens.length}{" "}
                                {grupo.itens.length === 1 ? "pedido" : "pedidos"}
                              </span>
                            </div>

                            <span className="text-sm font-bold text-emerald-700">
                              R$ {grupo.faturamentoDia.toFixed(2).replace(".", ",")}
                            </span>
                          </button>

                          {aberto && (
                            <div className="border-t border-gray-100">
                              {renderTabelaPedidos(grupo.itens, grupo.chaveISO)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ABA 2: PLANILHA DE CONTROLE DE GASTOS */}
          {abaAtiva === "gastos" && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-[#e6dcc3] bg-white p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-2xl uppercase text-[#b22222]">
                      {gastoEditandoId ? "Editar Lançamento de Gasto" : "Novo Lançamento de Gasto"}
                    </h2>
                    <p className="text-xs text-gray-500">
                      Registre compras de insumos, embalagens, taxas ou despesas operacionais da unidade.
                    </p>
                  </div>
                  {gastoEditandoId && (
                    <button
                      type="button"
                      onClick={limparFormularioGasto}
                      className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-100"
                    >
                      Cancelar Edição
                    </button>
                  )}
                </div>

                <form
                  onSubmit={handleSalvarGasto}
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
                >
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-xs font-bold uppercase text-gray-700">
                      Item / Descrição *
                    </label>
                    <input
                      type="text"
                      required
                      value={gastoItemInput}
                      onChange={(e) => setGastoItemInput(e.target.value)}
                      placeholder="Ex.: 10kg Queijo Mussarela, Caixas de Pizza..."
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#b22222]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-gray-700">
                      Fornecedor
                    </label>
                    <input
                      type="text"
                      value={gastoFornecedorInput}
                      onChange={(e) => setGastoFornecedorInput(e.target.value)}
                      placeholder="Ex.: Atacadão, Embalagens Sul"
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#b22222]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-gray-700">
                      Valor (R$) *
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="decimal"
                      value={gastoValorInput}
                      onChange={(e) => setGastoValorInput(e.target.value)}
                      placeholder="0,00"
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#b22222]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-gray-700">
                      Data *
                    </label>
                    <input
                      type="date"
                      required
                      value={gastoDataInput}
                      onChange={(e) => setGastoDataInput(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#b22222]"
                    />
                  </div>

                  <div className="flex justify-end pt-1 sm:col-span-2 lg:col-span-5">
                    <button
                      type="submit"
                      disabled={salvandoGasto}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#b22222] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#8b1a1a] disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                      {salvandoGasto
                        ? "Salvando..."
                        : gastoEditandoId
                          ? "Salvar Alterações"
                          : "Adicionar à Planilha"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded-2xl border border-[#e6dcc3] bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-4">
                  <div className="flex items-center gap-3">
                    <h3 className="font-display text-xl uppercase text-[#2c2c2c]">
                      Planilha de Despesas ({gastosFiltrados.length})
                    </h3>
                    {mesesDisponiveisGastos.length > 0 && (
                      <select
                        value={filtroMesGasto}
                        onChange={(e) => setFiltroMesGasto(e.target.value)}
                        className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-700 outline-none"
                      >
                        <option value="todos">Todos os meses</option>
                        {mesesDisponiveisGastos.map((mes) => {
                          const [ano, m] = mes.split("-");
                          return (
                            <option key={mes} value={mes}>
                              {m}/{ano}
                            </option>
                          );
                        })}
                      </select>
                    )}
                  </div>

                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-900">
                    Soma Total: R$ {somaTotalGastos.toFixed(2).replace(".", ",")}
                  </div>
                </div>

                {gastosFiltrados.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <p className="font-display text-xl uppercase text-[#b22222]">
                      Nenhum gasto lançado neste período
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      Utilize o formulário acima para registrar a primeira despesa da unidade.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50/80 text-xs font-bold uppercase tracking-wider text-gray-600">
                          <th className="px-5 py-3.5">Data</th>
                          <th className="px-5 py-3.5">Item</th>
                          <th className="px-5 py-3.5">Fornecedor</th>
                          <th className="px-5 py-3.5">Valor</th>
                          <th className="px-5 py-3.5 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {gastosFiltrados.map((gasto) => {
                          const [ano, mes, dia] = gasto.data.split("-");
                          const dataFormatada =
                            ano && mes && dia ? `${dia}/${mes}/${ano}` : gasto.data;

                          return (
                            <tr
                              key={gasto.id}
                              className={`transition-colors hover:bg-amber-50/30 ${
                                gastoEditandoId === gasto.id ? "bg-amber-50" : ""
                              }`}
                            >
                              <td className="whitespace-nowrap px-5 py-3.5 text-xs font-semibold text-gray-700">
                                {dataFormatada}
                              </td>
                              <td className="px-5 py-3.5 font-semibold text-gray-900">
                                {gasto.item}
                              </td>
                              <td className="px-5 py-3.5 text-xs text-gray-600">
                                {gasto.fornecedor || "-"}
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5 font-bold text-red-700">
                                R$ {gasto.valor.toFixed(2).replace(".", ",")}
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleIniciarEdicaoGasto(gasto)}
                                    title="Editar lançamento"
                                    className="cursor-pointer rounded-lg border border-gray-200 p-1.5 text-gray-600 transition-colors hover:border-[#d4af37] hover:bg-[#fff8e1] hover:text-[#7c1d1d]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleExcluirGasto(gasto.id)}
                                    title="Excluir lançamento"
                                    className="cursor-pointer rounded-lg border border-gray-200 p-1.5 text-gray-600 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-[#e6dcc3] bg-gray-50 font-bold">
                          <td
                            colSpan={3}
                            className="px-5 py-4 text-right text-xs uppercase text-gray-600"
                          >
                            Soma Total dos Gastos:
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-base text-red-700">
                            R$ {somaTotalGastos.toFixed(2).replace(".", ",")}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ABA 3: PRODUTOS E CARDÁPIO */}
          {abaAtiva === "produtos" && (
            <section className="rounded-2xl border border-[#e6dcc3] bg-white p-6 shadow-xs">
              <EditorProdutosLoja empresaId={empresaAtiva} />
            </section>
          )}

          {/* ABA 4: APARÊNCIA, PLANO DE FUNDO E CORES (HEADER, HERO, FOOTER) */}
          {abaAtiva === "aparencia" && (
            <section className="max-w-3xl rounded-2xl border border-[#e6dcc3] bg-white p-6 shadow-xs">
              <h2 className="font-display text-2xl uppercase text-[#b22222]">
                Plano de Fundo e Cores da Loja
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Personalize o plano de fundo e as cores de texto do Header, Hero e Footer para que
                fiquem sempre legíveis sobre qualquer imagem.
              </p>

              {/* Pré-visualização ao vivo de Header, Hero e Footer */}
              <div className="mt-6">
                <p className="mb-2 text-xs font-bold uppercase text-gray-700">
                  Pré-visualização ao Vivo (Header, Hero e Footer)
                </p>
                <div
                  className="flex min-h-[260px] w-full flex-col justify-between overflow-hidden rounded-2xl border-2 border-[#d4af37] bg-cover bg-center shadow-inner"
                  style={{ backgroundImage: `url('${visualForm.fundoUrl}')` }}
                >
                  {/* Simulação Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <span
                      className="font-display text-xl uppercase tracking-wide"
                      style={{ color: visualForm.corHeaderTexto }}
                    >
                      {configLoja.nomeLoja}
                    </span>
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      <span style={{ color: visualForm.corHeaderTexto }}>Home</span>
                      <span style={{ color: visualForm.corHeaderDestaque }}>Destaque</span>
                    </div>
                  </div>

                  {/* Simulação Hero */}
                  <div className="px-5 py-4 text-center">
                    <p
                      className="font-display text-2xl uppercase tracking-wider"
                      style={{ color: visualForm.corHeroTexto }}
                    >
                      Cardápio Especial
                    </p>
                  </div>

                  {/* Simulação Footer */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
                    style={{ color: visualForm.corFooterTexto }}
                  >
                    <span
                      className="font-bold uppercase"
                      style={{ color: visualForm.corFooterTitulo }}
                    >
                      {configLoja.nomeLoja}
                    </span>
                    <span>
                      {configLoja.slogan} •{" "}
                      <strong style={{ color: visualForm.corFooterDestaque }}>
                        {configLoja.telefone}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Upload / Restauração do Fundo */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <label
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#b22222] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#8b1a1a] ${
                    enviandoFundo ? "pointer-events-none opacity-60" : ""
                  }`}
                >
                  <ImageIcon className="h-4 w-4" />
                  {enviandoFundo ? "Enviando imagem..." : "Escolher Imagem de Fundo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={enviandoFundo}
                    onChange={handleSelecionarFundoPersonalizado}
                    className="hidden"
                  />
                </label>

                {visualForm.fundoUrl !== FUNDO_BOKEH_PADRAO && (
                  <button
                    type="button"
                    disabled={enviandoFundo}
                    onClick={handleRestaurarFundoPadrao}
                    className="cursor-pointer rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
                  >
                    Restaurar Fundo Padrão
                  </button>
                )}
              </div>

              {/* Formulário de Cores de Header, Hero e Footer */}
              <form
                onSubmit={handleSalvarCoresVisual}
                className="mt-7 space-y-5 border-t border-gray-100 pt-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xl uppercase text-[#2c2c2c]">
                    Cores de Header, Hero e Footer
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setVisualForm((prev) => ({
                          ...prev,
                          corHeaderTexto: "#ffffff",
                          corHeaderDestaque: "#ffd75e",
                          corHeroTexto: "#ffffff",
                          corFooterTitulo: "#ffd75e",
                          corFooterTexto: "#ffffff",
                          corFooterDestaque: "#ffd75e",
                        }))
                      }
                      className="cursor-pointer rounded-lg border border-gray-300 bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                    >
                      Textos Claros (Fundo Escuro)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setVisualForm((prev) => ({
                          ...prev,
                          corHeaderTexto: VISUAL_PADRAO.corHeaderTexto,
                          corHeaderDestaque: VISUAL_PADRAO.corHeaderDestaque,
                          corHeroTexto: VISUAL_PADRAO.corHeroTexto,
                          corFooterTitulo: VISUAL_PADRAO.corFooterTitulo,
                          corFooterTexto: VISUAL_PADRAO.corFooterTexto,
                          corFooterDestaque: VISUAL_PADRAO.corFooterDestaque,
                        }))
                      }
                      className="cursor-pointer rounded-lg border border-gray-300 bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-200"
                    >
                      Cores Padrão
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="flex items-center justify-between rounded-xl border border-gray-200 p-3 text-xs font-bold text-gray-700">
                    <span>Header: Nome e Menu</span>
                    <input
                      type="color"
                      value={visualForm.corHeaderTexto}
                      onChange={(e) =>
                        setVisualForm((prev) => ({
                          ...prev,
                          corHeaderTexto: e.target.value,
                        }))
                      }
                      className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-gray-200 p-3 text-xs font-bold text-gray-700">
                    <span>Header: Destaque / Hover</span>
                    <input
                      type="color"
                      value={visualForm.corHeaderDestaque}
                      onChange={(e) =>
                        setVisualForm((prev) => ({
                          ...prev,
                          corHeaderDestaque: e.target.value,
                        }))
                      }
                      className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-gray-200 p-3 text-xs font-bold text-gray-700">
                    <span>Hero: Título / Destaque</span>
                    <input
                      type="color"
                      value={visualForm.corHeroTexto}
                      onChange={(e) =>
                        setVisualForm((prev) => ({
                          ...prev,
                          corHeroTexto: e.target.value,
                        }))
                      }
                      className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-gray-200 p-3 text-xs font-bold text-gray-700">
                    <span>Footer: Títulos</span>
                    <input
                      type="color"
                      value={visualForm.corFooterTitulo}
                      onChange={(e) =>
                        setVisualForm((prev) => ({
                          ...prev,
                          corFooterTitulo: e.target.value,
                        }))
                      }
                      className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-gray-200 p-3 text-xs font-bold text-gray-700">
                    <span>Footer: Textos e Links</span>
                    <input
                      type="color"
                      value={visualForm.corFooterTexto}
                      onChange={(e) =>
                        setVisualForm((prev) => ({
                          ...prev,
                          corFooterTexto: e.target.value,
                        }))
                      }
                      className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-gray-200 p-3 text-xs font-bold text-gray-700">
                    <span>Footer: Destaque</span>
                    <input
                      type="color"
                      value={visualForm.corFooterDestaque}
                      onChange={(e) =>
                        setVisualForm((prev) => ({
                          ...prev,
                          corFooterDestaque: e.target.value,
                        }))
                      }
                      className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={salvandoCores}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#b22222] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#8b1a1a] disabled:opacity-50"
                >
                  <Palette className="h-4 w-4" />
                  {salvandoCores ? "Salvando cores..." : "Salvar Cores"}
                </button>
              </form>

              {mensagemFundo && (
                <p
                  className={`mt-4 rounded-xl px-4 py-3 text-xs font-semibold ${
                    mensagemFundo.tipo === "sucesso"
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-red-50 text-red-800"
                  }`}
                >
                  {mensagemFundo.texto}
                </p>
              )}
            </section>
          )}

          {/* ABA 5: LOCALIZAÇÃO E MAPA */}
          {abaAtiva === "mapa" && (
            <section className="max-w-2xl rounded-2xl border border-[#e6dcc3] bg-white p-6 shadow-xs">
              <h2 className="font-display text-2xl uppercase text-[#b22222]">
                Dados de Localização da Unidade
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Essas informações aparecem no rodapé e na seção de atendimento da sua loja.
              </p>

              <form onSubmit={handleSalvarMapa} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-gray-700">
                    Bairro / Região de Atendimento
                  </label>
                  <input
                    type="text"
                    value={mapaForm.regiaoTitulo}
                    onChange={(e) =>
                      setMapaForm((prev) => ({ ...prev, regiaoTitulo: e.target.value }))
                    }
                    placeholder="Ex.: Água Verde e Região"
                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[#b22222]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-gray-700">
                    Endereço Completo
                  </label>
                  <input
                    type="text"
                    value={mapaForm.endereco}
                    onChange={(e) =>
                      setMapaForm((prev) => ({ ...prev, endereco: e.target.value }))
                    }
                    placeholder="Rua, número, bairro e cidade"
                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[#b22222]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-gray-700">
                    Link do Google Maps
                  </label>
                  <input
                    type="url"
                    value={mapaForm.mapaUrl}
                    onChange={(e) =>
                      setMapaForm((prev) => ({ ...prev, mapaUrl: e.target.value }))
                    }
                    placeholder="https://maps.google.com/..."
                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[#b22222]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-gray-700">
                    Imagem da Fachada ou Mapa (Opcional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={enviandoImagem}
                    onChange={handleSelecionarArquivoRegiao}
                    className="block w-full text-xs text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#fff8e1] file:px-3 file:py-2 file:font-semibold file:text-[#7c1d1d]"
                  />
                </div>

                {mensagemMapa && (
                  <p
                    className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${
                      mensagemMapa.tipo === "sucesso"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-red-50 text-red-800"
                    }`}
                  >
                    {mensagemMapa.texto}
                  </p>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={salvandoMapa || enviandoImagem}
                    className="cursor-pointer rounded-xl bg-[#b22222] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#8b1a1a] disabled:opacity-50"
                  >
                    {salvandoMapa ? "Salvando..." : "Salvar Localização"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* ABA 6: PLANO E ASSINATURA */}
          {abaAtiva === "assinatura" && (
            <section className="max-w-2xl rounded-2xl border border-[#e6dcc3] bg-white p-6 shadow-xs">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl uppercase text-[#b22222]">
                    Assinatura da Unidade
                  </h2>
                  <p className="mt-1 text-sm text-gray-600">
                    Mantenha sua loja ativa com pedidos ilimitados e sem taxa por venda.
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    assinaturaUnidade.ativa
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {assinaturaUnidade.ativa ? "Ativa" : "Pendente"}
                </span>
              </div>

              <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-5">
                <p className="text-xs font-bold uppercase text-gray-500">Plano Profissional</p>
                <p className="mt-1 font-display text-3xl text-gray-900">
                  R$ {assinaturaUnidade.valorMensal.toFixed(2).replace(".", ",")}
                  <span className="font-sans text-sm font-normal text-gray-500"> / mês</span>
                </p>
                <p className="mt-2 text-xs text-gray-600">
                  Processamento seguro via Stripe. Sem comissão sobre seus pedidos.
                </p>

                <button
                  type="button"
                  disabled={iniciandoCheckout}
                  onClick={handleAssinarUnidade}
                  className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#b22222] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#8b1a1a] disabled:opacity-60"
                >
                  <CreditCard className="h-4 w-4" />
                  {iniciandoCheckout
                    ? "Redirecionando ao Stripe..."
                    : assinaturaUnidade.ativa
                      ? "Gerenciar ou Renovar Assinatura"
                      : "Ativar Assinatura Agora"}
                </button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}