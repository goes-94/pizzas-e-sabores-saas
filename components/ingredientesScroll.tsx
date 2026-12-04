"use client";

import React, { useEffect, useRef, useState } from "react";

interface IngredienteAnimado {
  id: string;
  nome: string;
  imagem: string;
  inicialX: number; // px de distância horizontal inicial
  inicialY: number; // px de distância vertical inicial
  rotacaoInicial: number; // graus iniciais
  tamanho: number; // largura/altura em px
  zIndex: number;
}

const INGREDIENTES: IngredienteAnimado[] = [
  {
    id: "massa",
    nome: "Massa",
    imagem: "/img/ingrediente-massa.jpg",
    inicialX: 0,
    inicialY: 90,
    rotacaoInicial: -10,
    tamanho: 150,
    zIndex: 1,
  },
  {
    id: "molho",
    nome: "Molho de Tomate",
    imagem: "/img/ingrediente-molho.jpg",
    inicialX: -130,
    inicialY: -40,
    rotacaoInicial: -25,
    tamanho: 110,
    zIndex: 2,
  },
  {
    id: "queijo",
    nome: "Mussarela",
    imagem: "/img/ingrediente-queijo.jpg",
    inicialX: 130,
    inicialY: -35,
    rotacaoInicial: 25,
    tamanho: 115,
    zIndex: 3,
  },
  {
    id: "manjericao",
    nome: "Manjericão",
    imagem: "/img/ingrediente-manjericao.jpg",
    inicialX: -95,
    inicialY: 85,
    rotacaoInicial: -35,
    tamanho: 72,
    zIndex: 4,
  },
  {
    id: "azeitona",
    nome: "Azeitonas",
    imagem: "/img/ingrediente-azeitona.jpg",
    inicialX: 95,
    inicialY: 85,
    rotacaoInicial: 35,
    tamanho: 72,
    zIndex: 5,
  },
];

function clamp(valor: number, min: number, max: number): number {
  return Math.min(Math.max(valor, min), max);
}

export function IngredientesScroll() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [progresso, setProgresso] = useState(0);

  useEffect(() => {
    let frameId = 0;

    const calcularProgresso = () => {
      frameId = 0;
      const el = containerRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const alturaViewport = window.innerHeight || 800;

      // Começa a juntar quando o topo entra na tela e completa perto do meio/topo
      const inicio = alturaViewport * 0.9;
      const fim = alturaViewport * 0.25;
      const bruto = (inicio - rect.top) / (inicio - fim);

      setProgresso(clamp(bruto, 0, 1));
    };

    const aoRolar = () => {
      if (!frameId) {
        frameId = window.requestAnimationFrame(calcularProgresso);
      }
    };

    calcularProgresso();
    window.addEventListener("scroll", aoRolar, { passive: true });
    window.addEventListener("resize", aoRolar, { passive: true });

    return () => {
      window.removeEventListener("scroll", aoRolar);
      window.removeEventListener("resize", aoRolar);
      if (frameId) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, []);

  const restante = 1 - progresso;

  return (
    <div
      ref={containerRef}
      className="mx-auto mb-12 flex max-w-[520px] flex-col items-center"
    >
      <div className="relative flex h-[230px] w-full items-center justify-center">
        {/* Círculo guia central */}
        <div
          className="h-[156px] w-[156px] rounded-full border-2 border-dashed border-[#d4af37]/70 bg-white/45 transition-transform duration-150"
          style={{
            transform: `scale(${0.88 + progresso * 0.12})`,
          }}
        />

        {INGREDIENTES.map((ing) => {
          const x = ing.inicialX * restante;
          const y = ing.inicialY * restante;
          const rotacao = ing.rotacaoInicial * restante;

          return (
            <div
              key={ing.id}
              style={{
                width: `${ing.tamanho}px`,
                height: `${ing.tamanho}px`,
                zIndex: ing.zIndex,
                transform: `translate3d(${x}px, ${y}px, 0) rotate(${rotacao}deg)`,
              }}
              className="pointer-events-none absolute flex items-center justify-center rounded-full transition-opacity duration-150 will-change-transform"
            >
              <img
                src={ing.imagem}
                alt={ing.nome}
                className="h-full w-full rounded-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.22)]"
              />
            </div>
          );
        })}
      </div>

      <p className="mt-2 rounded-full border border-[#d4af37] bg-[#fff8e1]/95 px-4 py-1 text-xs font-bold uppercase tracking-wider text-[#7c1d1d]">
        {progresso >= 0.95
          ? "Pizza pronta para escolher!"
          : "Role para montar os ingredientes"}
      </p>
    </div>
  );
}