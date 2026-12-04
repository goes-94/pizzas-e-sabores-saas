"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import {
  EMPRESA_PADRAO,
  ouvirPedidos,
  parseValorPedido,
  Pedido,
} from "../lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "../lib/lojaAtiva";
import { useCart } from "@/components/CartProvider";

function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function textoLimpo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

async function resolverEmpresaDashboard(uid?: string | null): Promise<string> {
  const daUrl =
    typeof window !== "undefined"
      ? textoLimpo(new URLSearchParams(window.location.search).get("empresa"))
      : "";
  if (daUrl) return daUrl;

  if (typeof window !== "undefined") {
    const doStorage = textoLimpo(
      window.localStorage.getItem("empresaId") ||
        window.localStorage.getItem("empresaAtiva")
    );
    if (doStorage) return doStorage;
  }

  const doCliente = textoLimpo(resolverEmpresaDoCliente());
  if (doCliente && doCliente !== EMPRESA_PADRAO) {
    return doCliente;
  }

  if (uid) {
    try {
      const userSnap = await getDoc(doc(db, "usuarios", uid));
      if (userSnap.exists()) {
        const userData = userSnap.data() as Record<string, unknown>;
        const empUser = textoLimpo(
          userData.empresaId || userData.empresa || userData.lojaId
        );
        if (empUser) return empUser;
      }
    } catch (err) {
      console.warn("[Dashboard] Erro ao buscar empresa em usuarios:", err);
    }

    try {
      const empresasRef = collection(db, "empresas");
      for (const campo of ["donoUid", "ownerUid", "uid"]) {
        const snap = await getDocs(query(empresasRef, where(campo, "==", uid)));
        if (!snap.empty) {
          return snap.docs[0].id;
        }
      }
    } catch (err) {
      console.warn("[Dashboard] Erro ao buscar empresa por uid:", err);
    }
  }

  return doCliente || EMPRESA_PADRAO;
}

export default function DashboardPage() {
  const { totalItens } = useCart();
  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [nomeLoja, setNomeLoja] = useState<string>("Pizzas & Sabores");
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;

    (async () => {
      const inicial = await resolverEmpresaDashboard(auth.currentUser?.uid);
      if (ativo && inicial) {
        setEmpresaAtiva(inicial);
      }
    })();

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!ativo) return;
      const resolvida = await resolverEmpresaDashboard(user?.uid);
      if (ativo && resolvida) {
        setEmpresaAtiva(resolvida);
      }
    });

    return () => {
      ativo = false;
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    let ativo = true;

    async function carregarNomeEmpresa() {
      if (!empresaAtiva || empresaAtiva === EMPRESA_PADRAO) {
        if (ativo) setNomeLoja("Pizzas & Sabores");
        return;
      }

      try {
        const snap = await getDoc(doc(db, "empresas", empresaAtiva));
        if (!ativo) return;

        if (snap.exists()) {
          const d = snap.data() as Record<string, unknown>;
          setNomeLoja(
            textoLimpo(d.nomeFantasia || d.nome || d.titulo) || empresaAtiva
          );
        } else {
          setNomeLoja(empresaAtiva);
        }
      } catch (err) {
        console.error("[Dashboard] Erro ao buscar nome da empresa:", err);
        if (ativo) setNomeLoja(empresaAtiva);
      }
    }

    carregarNomeEmpresa();
    return () => {
      ativo = false;
    };
  }, [empresaAtiva]);

  useEffect(() => {
    if (!empresaAtiva) return;

    setErro(null);

    const unsubscribe = ouvirPedidos(
      (lista) => {
        setPedidos(lista);
        setErro(null);
      },
      () => {
        setErro("Não foi possível sincronizar com o Firestore.");
      },
      empresaAtiva
    );

    return () => unsubscribe();
  }, [empresaAtiva]);

  const metricas = useMemo(() => {
    let pendentesQtd = 0;
    let entreguesQtd = 0;
    let canceladosQtd = 0;
    let valorPendente = 0;
    let valorArrecadado = 0;
    let valorCancelado = 0;

    for (const pedido of pedidos) {
      const raw = pedido as unknown as Record<string, unknown>;
      const valor = parseValorPedido(raw.valor, raw.total, raw.precoTotal);
      const statusNorm = textoLimpo(pedido.status).toLowerCase();

      if (statusNorm === "entregue" || statusNorm === "concluido" || statusNorm === "concluído") {
        entreguesQtd += 1;
        valorArrecadado += valor;
      } else if (statusNorm === "cancelado") {
        canceladosQtd += 1;
        valorCancelado += valor;
      } else {
        pendentesQtd += 1;
        valorPendente += valor;
      }
    }

    return {
      totalPedidos: pedidos.length,
      pendentesQtd,
      entreguesQtd,
      canceladosQtd,
      valorPendente,
      valorArrecadado,
      valorCancelado,
    };
  }, [pedidos]);

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  return (
    <div className="min-h-screen bg-[#f9f9f9] px-5 py-6 font-sans text-[#2c2c2c] md:px-10">
      <header className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 pb-6 md:flex-row">
        <h2 className="font-display text-4xl uppercase tracking-[2px] leading-none text-[#b22222] md:text-[3.5rem]">
          {nomeLoja}
        </h2>

        <nav>
          <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-6 p-0 md:gap-[30px]">
            <li>
              <Link
                href={`/${queryEmpresa}`}
                className="font-semibold text-[#b22222] no-underline transition-colors hover:text-[#ffd75e]"
              >
                Home
              </Link>
            </li>
            <li>
              <Link
                href={`/painel${queryEmpresa}`}
                className="font-semibold text-[#b22222] no-underline transition-colors hover:text-[#ffd75e]"
              >
                Pedidos
              </Link>
            </li>
            <li>
              <Link
                href={`/carrinho${queryEmpresa}`}
                className="font-semibold text-[#b22222] no-underline transition-colors hover:text-[#ffd75e]"
              >
                Carrinho{totalItens > 0 ? ` (${totalItens})` : ""}
              </Link>
            </li>
          </ul>
        </nav>
      </header>

      <main className="mx-auto max-w-[1200px]">
        <div className="mb-8 flex flex-col items-center justify-center gap-2 text-center">
          <h1 className="text-2xl font-bold text-[#800020] md:text-3xl">
            📊 Dashboard da Pizzaria — {nomeLoja}
          </h1>
          <span className="rounded-full border border-[#d4af37] bg-[#fff8e1] px-3.5 py-1 text-xs font-semibold text-[#7c1d1d]">
            Empresa ID: {empresaAtiva}
          </span>
        </div>

        {erro && (
          <p className="mx-auto mb-6 max-w-lg rounded-lg bg-[#ffeaea] p-3 text-center text-sm font-semibold text-[#9e1b1f]">
            {erro}
          </p>
        )}

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[12px] bg-[#28a745] p-5 text-center text-white shadow-[0_2px_8px_rgba(0,0,0,0.1)]">
            <h2 className="text-lg font-bold">Total de Pedidos</h2>
            <p className="mt-2 text-2xl font-bold">{metricas.totalPedidos}</p>
          </div>

          <div className="rounded-[12px] bg-[#ffea04] p-5 text-center text-[#2c2c2c] shadow-[0_2px_8px_rgba(0,0,0,0.1)]">
            <h2 className="text-lg font-bold">Pendentes</h2>
            <p className="mt-2 text-2xl font-bold">{metricas.pendentesQtd}</p>
          </div>

          <div className="rounded-[12px] bg-[#00ff73] p-5 text-center text-[#2c2c2c] shadow-[0_2px_8px_rgba(0,0,0,0.1)]">
            <h2 className="text-lg font-bold">Entregues</h2>
            <p className="mt-2 text-2xl font-bold">{metricas.entreguesQtd}</p>
          </div>

          <div className="rounded-[12px] bg-[#f10707] p-5 text-center text-white shadow-[0_2px_8px_rgba(0,0,0,0.1)]">
            <h2 className="text-lg font-bold">Cancelados</h2>
            <p className="mt-2 text-2xl font-bold">{metricas.canceladosQtd}</p>
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-[12px] border-2 border-[#28a745] bg-white p-5 text-center shadow-[0_2px_8px_rgba(0,0,0,0.1)]">
            <h2 className="text-base font-bold uppercase text-[#28a745]">
              Valor Arrecadado (Entregues)
            </h2>
            <p className="mt-2 text-2xl font-bold text-[#2c2c2c]">
              {formatarMoeda(metricas.valorArrecadado)}
            </p>
          </div>

          <div className="rounded-[12px] border-2 border-[#d4af37] bg-white p-5 text-center shadow-[0_2px_8px_rgba(0,0,0,0.1)]">
            <h2 className="text-base font-bold uppercase text-[#9a7b16]">
              Valores Pendentes
            </h2>
            <p className="mt-2 text-2xl font-bold text-[#2c2c2c]">
              {formatarMoeda(metricas.valorPendente)}
            </p>
          </div>

          <div className="rounded-[12px] border-2 border-[#f10707] bg-white p-5 text-center shadow-[0_2px_8px_rgba(0,0,0,0.1)]">
            <h2 className="text-base font-bold uppercase text-[#f10707]">
              Valores Cancelados
            </h2>
            <p className="mt-2 text-2xl font-bold text-[#2c2c2c]">
              {formatarMoeda(metricas.valorCancelado)}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}