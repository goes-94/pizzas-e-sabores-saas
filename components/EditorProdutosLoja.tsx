"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Pencil,
  RotateCcw,
  Save,
  Sparkles,
  Store,
  Upload,
  X,
} from "lucide-react";
import { Bebida } from "@/data/bebidas";
import { Pizza } from "@/data/pizzas";
import { EMPRESA_PADRAO } from "@/app/lib/pedidosFirestore";
import {
  CategoriaProduto,
  EspecificacaoDetalheProduto,
  MapaPersonalizacoes,
  ouvirPersonalizacoesEmpresa,
  resolverBebidasParaEmpresa,
  resolverPizzasParaEmpresa,
  restaurarProdutoPadrao,
  salvarPersonalizacaoProduto,
} from "@/app/lib/produtosFirestore";

interface EditorProdutosLojaProps {
  empresaId: string;
}

type ProdutoCatalogo = Pizza | Bebida;

interface FormProdutoState {
  categoria: CategoriaProduto;
  slug: string;
  nome: string;
  preco: string;
  imagem: string;
  imagemAlt: string;
  descricao: string;
  ingredientesTexto: string;
  oculto: boolean;
  tituloDescricaoLonga: string;
  descricaoLonga: string;
  especificacoesTexto: string;
}

function chaveMapa(categoria: CategoriaProduto, slug: string): string {
  return `${categoria}:${slug.trim().toLowerCase()}`;
}

function formatarEspecificacoesParaTexto(
  specs?: EspecificacaoDetalheProduto[]
): string {
  if (!Array.isArray(specs) || specs.length === 0) return "";
  return specs
    .map((item) =>
      item.descricao ? `${item.titulo}: ${item.descricao}` : item.titulo
    )
    .join("\n");
}

function parsearEspecificacoesDoTexto(
  texto: string
): EspecificacaoDetalheProduto[] {
  return texto
    .split("\n")
    .map((linha) => linha.trim())
    .filter(Boolean)
    .map((linha) => {
      const idxSeparador = linha.indexOf(":");
      if (idxSeparador === -1) {
        return { titulo: linha, descricao: "" };
      }
      return {
        titulo: linha.slice(0, idxSeparador).trim(),
        descricao: linha.slice(idxSeparador + 1).trim(),
      };
    })
    .filter((item) => item.titulo.length > 0);
}

async function arquivoParaImagemComprimida(
  file: File,
  maxLargura = 800,
  qualidade = 0.78
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Selecione um arquivo de imagem válido (JPG, PNG ou WebP).");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const proporcao =
          img.width > maxLargura ? maxLargura / img.width : 1;
        const larguraFinal = Math.max(1, Math.round(img.width * proporcao));
        const alturaFinal = Math.max(1, Math.round(img.height * proporcao));

        const canvas = document.createElement("canvas");
        canvas.width = larguraFinal;
        canvas.height = alturaFinal;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Não foi possível processar a imagem."));
          return;
        }

        ctx.drawImage(img, 0, 0, larguraFinal, alturaFinal);
        const resultado = canvas.toDataURL("image/jpeg", qualidade);

        if (resultado.length > 900_000) {
          reject(
            new Error(
              "A imagem continua muito pesada após compressão. Escolha uma foto menor ou informe uma URL."
            )
          );
          return;
        }

        resolve(resultado);
      };

      img.onerror = () =>
        reject(new Error("Não foi possível carregar a foto selecionada."));
      img.src = String(reader.result || "");
    };

    reader.onerror = () =>
      reject(new Error("Falha ao ler o arquivo do computador."));
    reader.readAsDataURL(file);
  });
}

export default function EditorProdutosLoja({
  empresaId,
}: EditorProdutosLojaProps) {
  const empresaLimpa = empresaId?.trim() || EMPRESA_PADRAO;
  const lojaValida = Boolean(empresaLimpa && empresaLimpa !== EMPRESA_PADRAO);

  const [categoriaAtiva, setCategoriaAtiva] =
    useState<CategoriaProduto>("pizza");
  const [busca, setBusca] = useState("");
  const [mapaPersonalizacoes, setMapaPersonalizacoes] =
    useState<MapaPersonalizacoes>({});
  const [carregando, setCarregando] = useState(false);

  const [produtoEditando, setProdutoEditando] =
    useState<ProdutoCatalogo | null>(null);
  const [form, setForm] = useState<FormProdutoState | null>(null);
  const [mostrarDetalhesExtras, setMostrarDetalhesExtras] = useState(false);

  const [processandoFoto, setProcessandoFoto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [restaurandoSlug, setRestaurandoSlug] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tipo: "sucesso" | "erro";
    mensagem: string;
  } | null>(null);

  useEffect(() => {
    if (!lojaValida) {
      setMapaPersonalizacoes({});
      setCarregando(false);
      return;
    }

    setCarregando(true);
    const unsubscribe = ouvirPersonalizacoesEmpresa(
      empresaLimpa,
      (novoMapa) => {
        setMapaPersonalizacoes(novoMapa);
        setCarregando(false);
      },
      () => {
        setCarregando(false);
        setFeedback({
          tipo: "erro",
          mensagem: "Não foi possível carregar as personalizações da unidade.",
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [empresaLimpa, lojaValida]);

  const pizzasResolvidas = useMemo(
    () => resolverPizzasParaEmpresa(empresaLimpa, mapaPersonalizacoes, true),
    [empresaLimpa, mapaPersonalizacoes]
  );

  const bebidasResolvidas = useMemo(
    () => resolverBebidasParaEmpresa(empresaLimpa, mapaPersonalizacoes, true),
    [empresaLimpa, mapaPersonalizacoes]
  );

  const listaAtual = useMemo(() => {
    const base =
      categoriaAtiva === "pizza" ? pizzasResolvidas : bebidasResolvidas;
    const termo = busca.trim().toLowerCase();
    if (!termo) return base;
    return base.filter(
      (item) =>
        item.nome.toLowerCase().includes(termo) ||
        item.slug.toLowerCase().includes(termo) ||
        item.descricao.toLowerCase().includes(termo)
    );
  }, [categoriaAtiva, pizzasResolvidas, bebidasResolvidas, busca]);

  function abrirEditor(produto: ProdutoCatalogo, categoria: CategoriaProduto) {
    setFeedback(null);
    const override = mapaPersonalizacoes[chaveMapa(categoria, produto.slug)] as
      | (MapaPersonalizacoes[string] & {
          tituloDescricaoLonga?: string;
          descricaoLonga?: string;
          especificacoesDetalhadas?: EspecificacaoDetalheProduto[];
        })
      | undefined;

    const temExtras = Boolean(
      override?.tituloDescricaoLonga ||
        override?.descricaoLonga ||
        (override?.especificacoesDetalhadas &&
          override.especificacoesDetalhadas.length > 0)
    );

    setProdutoEditando(produto);
    setMostrarDetalhesExtras(temExtras);
    setForm({
      categoria,
      slug: produto.slug,
      nome: produto.nome,
      preco: String(produto.preco),
      imagem: produto.imagem,
      imagemAlt: produto.imagemAlt || produto.nome,
      descricao: produto.descricao,
      ingredientesTexto: produto.ingredientes.join("\n"),
      oculto: Boolean(override?.oculto),
      tituloDescricaoLonga: override?.tituloDescricaoLonga || "",
      descricaoLonga: override?.descricaoLonga || "",
      especificacoesTexto: formatarEspecificacoesParaTexto(
        override?.especificacoesDetalhadas
      ),
    });
  }

  function fecharEditor() {
    if (salvando || processandoFoto) return;
    setProdutoEditando(null);
    setForm(null);
    setMostrarDetalhesExtras(false);
  }

  async function handleSelecionarArquivoDisco(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    setProcessandoFoto(true);
    setFeedback(null);

    try {
      const imagemComprimida = await arquivoParaImagemComprimida(arquivo);
      setForm((prev) =>
        prev ? { ...prev, imagem: imagemComprimida } : prev
      );
      setFeedback({
        tipo: "sucesso",
        mensagem: `Foto "${arquivo.name}" carregada na prévia. Clique em Salvar Alterações para publicar.`,
      });
    } catch (err) {
      setFeedback({
        tipo: "erro",
        mensagem:
          err instanceof Error
            ? err.message
            : "Não foi possível processar a imagem selecionada.",
      });
    } finally {
      setProcessandoFoto(false);
      e.target.value = "";
    }
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    if (!form || !lojaValida) return;

    const precoNumerico = Number(form.preco.replace(",", "."));
    if (!Number.isFinite(precoNumerico) || precoNumerico < 0) {
      setFeedback({
        tipo: "erro",
        mensagem: "Informe um preço válido (ex.: 49.90).",
      });
      return;
    }

    const ingredientesLista = form.ingredientesTexto
      .split(/\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);

    const especificacoesLista = parsearEspecificacoesDoTexto(
      form.especificacoesTexto
    );

    setSalvando(true);
    setFeedback(null);

    try {
      await salvarPersonalizacaoProduto({
        empresaId: empresaLimpa,
        categoria: form.categoria,
        slug: form.slug,
        nome: form.nome.trim() || produtoEditando?.nome || form.slug,
        preco: precoNumerico,
        imagem: form.imagem.trim() || produtoEditando?.imagem || "",
        imagemAlt: form.imagemAlt.trim() || form.nome.trim(),
        descricao: form.descricao.trim() || produtoEditando?.descricao || "",
        ingredientes:
          ingredientesLista.length > 0
            ? ingredientesLista
            : produtoEditando?.ingredientes || [],
        oculto: form.oculto,
        tituloDescricaoLonga: form.tituloDescricaoLonga.trim(),
        descricaoLonga: form.descricaoLonga.trim(),
        especificacoesDetalhadas: especificacoesLista,
      });

      setFeedback({
        tipo: "sucesso",
        mensagem: `"${form.nome.trim()}" salvo para a unidade ${empresaLimpa}.`,
      });
      setProdutoEditando(null);
      setForm(null);
      setMostrarDetalhesExtras(false);
    } catch (err) {
      console.error("[EditorProdutosLoja] Erro ao salvar:", err);
      setFeedback({
        tipo: "erro",
        mensagem:
          err instanceof Error
            ? err.message
            : "Erro ao salvar personalização do produto.",
      });
    } finally {
      setSalvando(false);
    }
  }

  async function handleRestaurar(
    produto: ProdutoCatalogo,
    categoria: CategoriaProduto
  ) {
    if (!lojaValida) return;
    setRestaurandoSlug(produto.slug);
    setFeedback(null);

    try {
      await restaurarProdutoPadrao(empresaLimpa, categoria, produto.slug);
      if (
        form &&
        form.slug === produto.slug &&
        form.categoria === categoria
      ) {
        setProdutoEditando(null);
        setForm(null);
        setMostrarDetalhesExtras(false);
      }
      setFeedback({
        tipo: "sucesso",
        mensagem: `"${produto.nome}" voltou ao padrão da loja base.`,
      });
    } catch (err) {
      console.error("[EditorProdutosLoja] Erro ao restaurar padrão:", err);
      setFeedback({
        tipo: "erro",
        mensagem: "Não foi possível restaurar o produto para o padrão.",
      });
    } finally {
      setRestaurandoSlug(null);
    }
  }

  if (!lojaValida) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
        <div className="flex items-center gap-2 font-bold">
          <Store className="h-5 w-5 text-[#b22222]" />
          <span>Unidade não identificada</span>
        </div>
        <p className="mt-2 text-sm">
          Selecione ou acesse o painel com uma unidade (<code>empresaId</code>)
          ativa para personalizar fotos, descrições, preços e ingredientes.
        </p>
      </div>
    );
  }

  const imagemEmBase64 = form?.imagem.startsWith("data:image/") ?? false;

  return (
    <div className="space-y-6 rounded-2xl border border-[#d4af37]/40 bg-white/95 p-5 shadow-md md:p-7">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-4 md:flex-row md:items-center">
        <div>
          <h2 className="font-display text-2xl uppercase tracking-wider text-[#b22222] md:text-3xl">
            Personalizar Cardápio e Detalhes
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Edite apenas os produtos que deseja customizar. Itens não editados
            continuam exibindo o catálogo e os detalhes padrão automaticamente.
          </p>
        </div>

        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#d4af37] bg-[#fff8e1] px-3.5 py-1.5 text-xs font-bold text-[#7c1d1d]">
          <Store className="h-4 w-4 text-[#b22222]" />
          Unidade: {empresaLimpa}
        </span>
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.tipo === "sucesso"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.tipo === "sucesso" ? (
              <Check className="h-4 w-4 shrink-0" />
            ) : (
              <X className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.mensagem}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-bold opacity-70 hover:opacity-100"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Filtros e abas */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => setCategoriaAtiva("pizza")}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-bold transition ${
              categoriaAtiva === "pizza"
                ? "bg-[#b22222] text-white shadow-sm"
                : "text-stone-700 hover:text-stone-950"
            }`}
          >
            Pizzas ({pizzasResolvidas.length})
          </button>
          <button
            type="button"
            onClick={() => setCategoriaAtiva("bebida")}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-bold transition ${
              categoriaAtiva === "bebida"
                ? "bg-[#b22222] text-white shadow-sm"
                : "text-stone-700 hover:text-stone-950"
            }`}
          >
            Bebidas ({bebidasResolvidas.length})
          </button>
        </div>

        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome ou descrição..."
          className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-800 outline-none focus:border-[#b22222] sm:w-72"
        />
      </div>

      {/* Formulário de edição quando um item está selecionado */}
      {form && produtoEditando && (
        <form
          onSubmit={handleSalvar}
          className="space-y-4 rounded-2xl border-2 border-[#d4af37] bg-[#fffdf7] p-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#d4af37]/30 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#b22222]" />
              <h3 className="text-base font-bold text-stone-900">
                Editando {form.categoria === "pizza" ? "Pizza" : "Bebida"}:{" "}
                <span className="text-[#b22222]">{produtoEditando.nome}</span>
              </h3>
            </div>
            <button
              type="button"
              onClick={fecharEditor}
              className="rounded-lg p-1 text-stone-500 hover:bg-stone-200/60 hover:text-stone-900"
              aria-label="Cancelar edição"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-stone-700">
                Nome do produto
              </label>
              <input
                type="text"
                required
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#b22222]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-stone-700">
                Preço (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={form.preco}
                onChange={(e) => setForm({ ...form, preco: e.target.value })}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#b22222]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_120px] md:items-start">
            <div className="space-y-3">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase text-stone-700">
                  <ImageIcon className="h-3.5 w-3.5 text-[#b22222]" />
                  Foto do produto (arquivo do computador ou URL /img/... /
                  https://...)
                </label>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#d4af37] bg-[#fff8e1] px-3.5 py-2 text-xs font-bold text-[#7c1d1d] transition hover:bg-[#ffefc2]">
                    <Upload className="h-3.5 w-3.5 text-[#b22222]" />
                    <span>
                      {processandoFoto
                        ? "Processando foto..."
                        : "Escolher foto no computador"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={processandoFoto || salvando}
                      onChange={handleSelecionarArquivoDisco}
                      className="hidden"
                    />
                  </label>

                  {imagemEmBase64 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                imagem: produtoEditando.imagem,
                              }
                            : prev
                        )
                      }
                      className="cursor-pointer rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      Voltar foto base
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={imagemEmBase64 ? "" : form.imagem}
                  disabled={imagemEmBase64}
                  onChange={(e) =>
                    setForm({ ...form, imagem: e.target.value })
                  }
                  placeholder={
                    imagemEmBase64
                      ? "Foto carregada do computador (pronta para salvar)"
                      : "/img/CALABRESA.webp ou https://..."
                  }
                  className="mt-2 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#b22222] disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-stone-700">
                  Descrição curta (vitrine e topo da página de detalhes)
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.descricao}
                  onChange={(e) =>
                    setForm({ ...form, descricao: e.target.value })
                  }
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#b22222]"
                />
              </div>
            </div>

            <div className="flex flex-col items-center">
              <span className="mb-1 text-[11px] font-bold uppercase text-stone-500">
                Prévia
              </span>
              <img
                src={form.imagem || "/img/fundo-bokeh-claro.jpg"}
                alt={form.nome || "Prévia do produto"}
                className="h-24 w-24 rounded-xl border-2 border-[#d4af37] bg-stone-100 object-cover"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-stone-700">
              Ingredientes / Destaques (um por linha ou separados por vírgula)
            </label>
            <textarea
              rows={3}
              value={form.ingredientesTexto}
              onChange={(e) =>
                setForm({ ...form, ingredientesTexto: e.target.value })
              }
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#b22222]"
            />
          </div>

          {/* Seção expansível para detalhes internos da página do sabor */}
          <div className="rounded-xl border border-[#d4af37]/40 bg-white p-4">
            <button
              type="button"
              onClick={() => setMostrarDetalhesExtras((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-bold uppercase tracking-wider text-[#7c1d1d]"
            >
              <span className="inline-flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#b22222]" />
                Detalhes da Página do Produto (Descrição Longa e Especificações)
              </span>
              {mostrarDetalhesExtras ? (
                <ChevronUp className="h-4 w-4 text-[#b22222]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#b22222]" />
              )}
            </button>

            {mostrarDetalhesExtras && (
              <div className="mt-4 space-y-4 border-t border-stone-100 pt-4">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-stone-700">
                    Título da seção longa (ex.: Sabor Profundo)
                  </label>
                  <input
                    type="text"
                    value={form.tituloDescricaoLonga}
                    onChange={(e) =>
                      setForm({ ...form, tituloDescricaoLonga: e.target.value })
                    }
                    placeholder="Ex.: Sabor Profundo"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#b22222]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-stone-700">
                    Descrição longa da página do produto
                  </label>
                  <textarea
                    rows={4}
                    value={form.descricaoLonga}
                    onChange={(e) =>
                      setForm({ ...form, descricaoLonga: e.target.value })
                    }
                    placeholder="Texto detalhado exibido na página interna do produto..."
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#b22222]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-stone-700">
                    Especificações técnicas (uma por linha no formato
                    &quot;Título: Descrição&quot;)
                  </label>
                  <textarea
                    rows={4}
                    value={form.especificacoesTexto}
                    onChange={(e) =>
                      setForm({ ...form, especificacoesTexto: e.target.value })
                    }
                    placeholder={
                      "Base Crocante: Massa assada em forno de alta temperatura\nGratinado Dourado: Camada dourada irresistível"
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#b22222]"
                  />
                </div>
              </div>
            )}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-stone-800">
            <input
              type="checkbox"
              checked={form.oculto}
              onChange={(e) => setForm({ ...form, oculto: e.target.checked })}
              className="h-4 w-4 rounded border-stone-300 accent-[#b22222]"
            />
            <span>Ocultar este produto na vitrine pública desta unidade</span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={fecharEditor}
              disabled={salvando || processandoFoto}
              className="cursor-pointer rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando || processandoFoto}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#b22222] px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#8f1919] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {salvando ? "Salvando..." : "Salvar Alterações"}
            </button>
          </div>
        </form>
      )}

      {/* Lista de produtos */}
      {carregando ? (
        <div className="py-10 text-center text-sm text-stone-500">
          Carregando produtos da unidade...
        </div>
      ) : listaAtual.length === 0 ? (
        <div className="py-10 text-center text-sm text-stone-500">
          Nenhum produto encontrado para o filtro informado.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {listaAtual.map((item) => {
            const override =
              mapaPersonalizacoes[chaveMapa(categoriaAtiva, item.slug)];
            const estaEditado = Boolean(override);
            const estaOculto = Boolean(override?.oculto);

            return (
              <div
                key={`${categoriaAtiva}-${item.id}`}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  estaOculto
                    ? "border-stone-300 bg-stone-100/80 opacity-75"
                    : "border-stone-200 bg-white hover:border-[#d4af37]"
                }`}
              >
                <div>
                  <div className="flex items-start gap-3">
                    <img
                      src={item.imagem}
                      alt={item.imagemAlt}
                      className="h-16 w-16 shrink-0 rounded-xl border border-[#d4af37]/60 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {estaEditado ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                            <Sparkles className="h-3 w-3" />
                            Personalizado
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                            Padrão
                          </span>
                        )}

                        {estaOculto && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">
                            <EyeOff className="h-3 w-3" />
                            Oculto
                          </span>
                        )}
                      </div>

                      <h4 className="mt-1 truncate text-base font-bold text-stone-900">
                        {item.nome}
                      </h4>
                      <p className="text-sm font-bold text-[#b22222]">
                        R$ {item.preco.toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 line-clamp-2 text-xs text-stone-600">
                    {item.descricao}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-100 pt-3">
                  <button
                    type="button"
                    onClick={() => abrirEditor(item, categoriaAtiva)}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#b22222] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#8e1919]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>

                  {estaEditado && (
                    <button
                      type="button"
                      onClick={() => handleRestaurar(item, categoriaAtiva)}
                      disabled={restaurandoSlug === item.slug}
                      title="Restaurar produto padrão"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {restaurandoSlug === item.slug ? "..." : "Padrão"}
                    </button>
                  )}

                  {!estaEditado && (
                    <span
                      title="Visível na vitrine"
                      className="inline-flex items-center gap-1 px-2 text-xs text-stone-400"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}