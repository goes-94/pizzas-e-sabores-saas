"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/app/lib/firebase";
import { EMPRESA_PADRAO } from "@/app/lib/pedidosFirestore";

const FUNDO_BOKEH_PADRAO = "/img/fundo-bokeh-claro.jpg";

interface FundoLojaWrapperProps {
  children: React.ReactNode;
  className?: string;
}

export default function FundoLojaWrapper({
  children,
  className = "",
}: FundoLojaWrapperProps) {
  const searchParams = useSearchParams();
  const [fundoUrl, setFundoUrl] = useState<string>(FUNDO_BOKEH_PADRAO);

  const empresaQuery = searchParams?.get("empresa")?.trim();

  useEffect(() => {
    const empresaId =
      empresaQuery ||
      (typeof window !== "undefined"
        ? window.localStorage.getItem("empresaId")?.trim()
        : "") ||
      EMPRESA_PADRAO;

    if (!empresaId || empresaId === EMPRESA_PADRAO) {
      setFundoUrl(FUNDO_BOKEH_PADRAO);
      return;
    }

    const unsubscribe = onSnapshot(
      doc(db, "empresas", empresaId),
      (snap) => {
        if (!snap.exists()) {
          setFundoUrl(FUNDO_BOKEH_PADRAO);
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        const visual = (data.visual || {}) as Record<string, unknown>;
        const urlSalva =
          (typeof visual.fundoUrl === "string" && visual.fundoUrl.trim()) ||
          (typeof data.fundoUrl === "string" && data.fundoUrl.trim()) ||
          "";

        setFundoUrl(urlSalva || FUNDO_BOKEH_PADRAO);
      },
      (err) => {
        console.error("[FundoLoja] Erro ao carregar fundo da unidade:", err);
        setFundoUrl(FUNDO_BOKEH_PADRAO);
      }
    );

    return () => unsubscribe();
  }, [empresaQuery]);

  return (
    <div
      className={`min-h-screen bg-cover bg-fixed bg-center transition-all duration-300 ${className}`}
      style={{ backgroundImage: `url('${fundoUrl}')` }}
    >
      {children}
    </div>
  );
}