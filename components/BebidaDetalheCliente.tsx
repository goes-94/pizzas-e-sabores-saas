"use client";

import React, { useEffect, useState } from "react";
import { Bebida } from "@/data/bebidas";
import ProdutoDetalhesView from "@/components/ProdutoDetalhesView";
import { EMPRESA_PADRAO } from "@/app/lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "@/app/lib/lojaAtiva";
import {
  MapaPersonalizacoes,
  ouvirPersonalizacoesEmpresa,
  resolverBebidaPorSlug,
} from "@/app/lib/produtosFirestore";

interface BebidaDetalheClienteProps {
  bebidaBase: Bebida;
}

export default function BebidaDetalheCliente({
  bebidaBase,
}: BebidaDetalheClienteProps) {
  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [mapaPersonalizacoes, setMapaPersonalizacoes] =
    useState<MapaPersonalizacoes>({});

  useEffect(() => {
    const empresaResolvida = resolverEmpresaDoCliente() || EMPRESA_PADRAO;
    setEmpresaAtiva(empresaResolvida);

    if (empresaResolvida === EMPRESA_PADRAO) {
      setMapaPersonalizacoes({});
      return;
    }

    let ativo = true;
    const unsubscribe = ouvirPersonalizacoesEmpresa(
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

    return () => {
      ativo = false;
      unsubscribe();
    };
  }, []);

  const bebidaResolvida =
    resolverBebidaPorSlug(bebidaBase.slug, empresaAtiva, mapaPersonalizacoes) ||
    bebidaBase;

  const sufixoEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? ` ${empresaAtiva}`
      : " Pizzas & Sabores";

  return (
    <ProdutoDetalhesView
      produto={{
        id: bebidaResolvida.id,
        slug: bebidaResolvida.slug,
        nome: bebidaResolvida.nome,
        preco: bebidaResolvida.preco,
        imagem: bebidaResolvida.imagem,
        imagemAlt: bebidaResolvida.imagemAlt,
        descricaoCurta: bebidaResolvida.descricao,
        descricaoCompleta: `${bebidaResolvida.descricao} Perfeito para acompanhar suas pizzas e refeições com qualidade${sufixoEmpresa}.`,
        especificacoes: bebidaResolvida.ingredientes,
        categoriaLabel: "Bebidas",
        categoriaHref: "/bebidas",
      }}
    />
  );
}