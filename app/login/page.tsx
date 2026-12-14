"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { LogIn, ArrowLeft } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import { db } from "@/app/lib/firebase";
import { EMPRESA_PADRAO } from "@/app/lib/pedidosFirestore";
import { resolverEmpresaDoCliente } from "@/app/lib/lojaAtiva";
import {
  entrarUsuarioComEmailSenha,
  traduzirErroAuth,
} from "../lib/authFirestore";

const FUNDO_BOKEH_PADRAO = "/img/fundo-bokeh-claro.jpg";

function textoLimpo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

export default function LoginPage() {
  const router = useRouter();
  const { totalItens } = useCart();

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);
  const [empresaAtiva, setEmpresaAtiva] = useState<string>(EMPRESA_PADRAO);
  const [fundoLojaUrl, setFundoLojaUrl] = useState<string>(FUNDO_BOKEH_PADRAO);

  useEffect(() => {
    const empresaResolvida = resolverEmpresaDoCliente() || EMPRESA_PADRAO;
    setEmpresaAtiva(empresaResolvida);

    if (empresaResolvida === EMPRESA_PADRAO) {
      setFundoLojaUrl(FUNDO_BOKEH_PADRAO);
      return;
    }

    let ativo = true;
    setFundoLojaUrl(FUNDO_BOKEH_PADRAO);

    async function carregarFundoEmpresa() {
      try {
        const snap = await getDoc(doc(db, "empresas", empresaResolvida));
        if (!ativo) return;

        if (!snap.exists()) {
          setFundoLojaUrl(FUNDO_BOKEH_PADRAO);
          return;
        }

        const data = snap.data() as Record<string, unknown>;
        const visualObj = (data.visual || {}) as Record<string, unknown>;
        const fundoSalvo = textoLimpo(visualObj.fundoUrl || data.fundoUrl);

        setFundoLojaUrl(fundoSalvo || FUNDO_BOKEH_PADRAO);
      } catch (err) {
        console.error("[Login] Erro ao carregar fundo da empresa:", err);
        if (ativo) {
          setFundoLojaUrl(FUNDO_BOKEH_PADRAO);
        }
      }
    }

    carregarFundoEmpresa();

    return () => {
      ativo = false;
    };
  }, []);

  const queryEmpresa =
    empresaAtiva && empresaAtiva !== EMPRESA_PADRAO
      ? `?empresa=${encodeURIComponent(empresaAtiva)}`
      : "";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (entrando) return;

    if (!email.trim() || !senha) {
      setErro("Informe seu e-mail e senha.");
      return;
    }

    setErro(null);
    setEntrando(true);

    try {
      const perfil = await entrarUsuarioComEmailSenha(email, senha);

      if (typeof window !== "undefined") {
        window.localStorage.setItem("logado", "true");
        window.localStorage.setItem("empresaId", perfil.empresaId);
        window.localStorage.setItem("usuarioEmail", perfil.email);
      }

      router.replace("/painel");
    } catch (err) {
      console.error("[Login] Erro ao autenticar:", err);
      setErro(traduzirErroAuth(err));
      setEntrando(false);
    }
  }

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed font-sans leading-relaxed text-[#2c2c2c]"
      style={{ backgroundImage: `url('${fundoLojaUrl}')` }}
    >
      <header className="flex flex-col items-center justify-between gap-4 px-6 py-5 md:flex-row md:px-10">
        <h2 className="font-display text-4xl uppercase tracking-[2px] leading-none text-[#b22222] md:text-[3.5rem]">
          Pizzas &amp; Sabores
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
                href={`/login${queryEmpresa}`}
                className="font-semibold text-[#d4af37] underline underline-offset-4"
              >
                Login
              </Link>
            </li>
            <li>
              <Link
                href={`/cadastro${queryEmpresa}`}
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Cadastro
              </Link>
            </li>
          </ul>
        </nav>
      </header>

      <a
        href="https://wa.me/5541997029155"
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

      <main className="mx-auto max-w-[500px] px-5 py-10">
        <section className="rounded-[35px] bg-white p-7 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)] sm:p-9">
          <div className="mb-6 text-center">
            <h1 className="font-display text-4xl uppercase tracking-[2.5px] text-[#b22222]">
              ENTRAR NO PAINEL
            </h1>
            <p className="mt-1.5 text-sm text-[#555555]">
              Acesse com seu e-mail e senha cadastrados.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1 block text-sm font-bold text-[#2c2c2c]"
              >
                E-mail
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (erro) setErro(null);
                }}
                placeholder="equipe@pizzaria.com.br"
                className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-[#fffdf8] px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
              />
            </div>

            <div>
              <label
                htmlFor="login-senha"
                className="mb-1 block text-sm font-bold text-[#2c2c2c]"
              >
                Senha
              </label>
              <input
                id="login-senha"
                type="password"
                required
                autoComplete="current-password"
                value={senha}
                onChange={(e) => {
                  setSenha(e.target.value);
                  if (erro) setErro(null);
                }}
                placeholder="••••••••"
                className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-[#fffdf8] px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
              />
            </div>

            {erro && (
              <p className="rounded-[12px] border border-[#c1272d] bg-[#ffeaea] px-3.5 py-2.5 text-xs font-semibold text-[#9e1b1f]">
                {erro}
              </p>
            )}

            <button
              type="submit"
              disabled={entrando}
              className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[35px] border-[3px] border-[#d4af37] bg-[#c1272d] px-5 py-3.5 text-sm font-bold uppercase tracking-wider text-white shadow-[0_6px_15px_rgba(0,0,0,0.2)] transition-all hover:scale-[1.01] hover:bg-gradient-to-r hover:from-[#8b1a1a] hover:to-[#c9a233] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {entrando ? "Entrando..." : "Entrar"}
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-[#f0e6c8] pt-5 text-xs sm:flex-row">
            <Link
              href={`/cadastro${queryEmpresa}`}
              className="font-bold text-[#b22222] underline underline-offset-4 hover:text-[#8b1a1a]"
            >
              Ainda não tem conta? Cadastre-se
            </Link>

            <Link
              href={`/${queryEmpresa}`}
              className="inline-flex items-center gap-1 font-semibold text-[#555555] no-underline hover:text-[#2c2c2c]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar ao cardápio
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}