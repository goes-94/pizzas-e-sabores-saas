"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus, ArrowLeft } from "lucide-react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useCart } from "@/components/CartProvider";
import { db } from "../lib/firebase"; // ajuste para o caminho exato do seu db do Firestore
import {
  cadastrarUsuarioComEmailSenha,
  traduzirErroAuth,
} from "../lib/authFirestore";
import { EMPRESA_PADRAO } from "../lib/pedidosFirestore";

function normalizarEmpresaId(valor: string): string {
  const slug = valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || EMPRESA_PADRAO;
}

function limparTelefoneDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

function normalizarUrlSocial(valor: string, fallback: string): string {
  const limpo = valor.trim();
  if (!limpo) return fallback;
  if (/^https?:\/\//i.test(limpo) || limpo === "#") return limpo;
  return `https://${limpo}`;
}

export default function CadastroPage() {
  const router = useRouter();
  const { totalItens } = useCart();

  // Acesso e identificação da empresa
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [empresaId, setEmpresaId] = useState(EMPRESA_PADRAO);
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");

  // Dados da loja para Header e Footer
  const [nomeLoja, setNomeLoja] = useState("");
  const [sloganLoja, setSloganLoja] = useState(
    "Qualidade que a sua família merece"
  );
  const [emailContato, setEmailContato] = useState("");
  const [telefoneContato, setTelefoneContato] = useState("");
  const [whatsappLoja, setWhatsappLoja] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");

  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;

    if (!nome.trim() || !email.trim() || !senha) {
      setErro("Preencha nome, e-mail e senha para criar a conta.");
      return;
    }

    if (senha.length < 6) {
      setErro("A senha deve ter pelo menos 6 caracteres.");
      return;
    }

    if (senha !== confirmarSenha) {
      setErro("A confirmação de senha não confere com a senha digitada.");
      return;
    }

    setErro(null);
    setEnviando(true);

    const idEmpresaNormalizado = normalizarEmpresaId(empresaId);
    const nomeFantasiaFinal =
      nomeLoja.trim() ||
      (idEmpresaNormalizado === EMPRESA_PADRAO
        ? "Pizzas & Sabores"
        : idEmpresaNormalizado);

    const whatsappLimpo = limparTelefoneDigitos(whatsappLoja);

    try {
      const { perfil } = await cadastrarUsuarioComEmailSenha({
        nome: nome.trim(),
        email: email.trim(),
        senha,
        empresaId: idEmpresaNormalizado,
        role: "operador",
      });

      const empresaRef = doc(db, "empresas", idEmpresaNormalizado);
      await setDoc(
        empresaRef,
        {
          id: idEmpresaNormalizado,
          nome: nomeFantasiaFinal,
          nomeFantasia: nomeFantasiaFinal,
          slogan: sloganLoja.trim() || "Qualidade que a sua família merece",
          email: emailContato.trim() || email.trim(),
          telefone: telefoneContato.trim(),
          whatsapp: whatsappLimpo,
          footer: {
            slogan: sloganLoja.trim() || "Qualidade que a sua família merece",
            email: emailContato.trim() || email.trim(),
            telefone: telefoneContato.trim(),
            whatsapp: whatsappLimpo,
            facebookUrl: normalizarUrlSocial(facebookUrl, "#"),
            instagramUrl: normalizarUrlSocial(
              instagramUrl,
              "https://www.instagram.com/_tech.lion/"
            ),
            youtubeUrl: normalizarUrlSocial(youtubeUrl, "#"),
          },
          atualizadoEm: serverTimestamp(),
        },
        { merge: true }
      );

      if (typeof window !== "undefined") {
        window.localStorage.setItem("logado", "true");
        window.localStorage.setItem("empresaId", perfil.empresaId);
        window.localStorage.setItem("usuarioEmail", perfil.email);
      }

      router.replace("/painel");
    } catch (err) {
      console.error("[Cadastro] Erro ao cadastrar usuário ou empresa:", err);
      setErro(traduzirErroAuth(err));
      setEnviando(false);
    }
  }

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed font-sans leading-relaxed text-[#2c2c2c]"
      style={{ backgroundImage: "url('/img/fundo-bokeh-claro.jpg')" }}
    >
      <header className="flex flex-col items-center justify-between gap-4 px-6 py-5 md:flex-row md:px-10">
        <h2 className="font-display text-4xl uppercase tracking-[2px] leading-none text-[#b22222] md:text-[3.5rem]">
          Pizzas &amp; Sabores
        </h2>

        <nav>
          <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-6 p-0 md:gap-[30px]">
            <li>
              <Link
                href="/"
                className="font-semibold text-[#b22222] no-underline transition-colors duration-300 hover:text-[#ffd75e]"
              >
                Cardápio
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
                Login
              </Link>
            </li>
            <li>
              <Link
                href="/cadastro"
                className="font-semibold text-[#d4af37] underline underline-offset-4"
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

      <main className="mx-auto max-w-[600px] px-5 py-10">
        <section className="rounded-[35px] bg-white p-7 shadow-[inset_0_0_0_4px_#d4af37,0_10px_25px_rgba(0,0,0,0.18)] sm:p-9">
          <div className="mb-6 text-center">
            <h1 className="font-display text-4xl uppercase tracking-[2.5px] text-[#b22222]">
              CRIAR ACESSO E LOJA
            </h1>
            <p className="mt-1.5 text-sm text-[#555555]">
              Cadastre sua conta e personalize o cabeçalho e o rodapé da sua
              pizzaria.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <div className="rounded-[20px] border border-[#f0e2b6] bg-[#fffdf8] p-4 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#8b1a1a]">
                1. Dados de Acesso e Identificador
              </p>

              <div>
                <label
                  htmlFor="cadastro-nome"
                  className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                >
                  Nome completo do responsável *
                </label>
                <input
                  id="cadastro-nome"
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => {
                    setNome(e.target.value);
                    if (erro) setErro(null);
                  }}
                  placeholder="Ex.: Lucas Responsável"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label
                  htmlFor="cadastro-email"
                  className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                >
                  E-mail de login *
                </label>
                <input
                  id="cadastro-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (erro) setErro(null);
                  }}
                  placeholder="equipe@pizzaria.com.br"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label
                  htmlFor="cadastro-empresa"
                  className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                >
                  Identificador da Empresa (`empresaId`)
                </label>
                <input
                  id="cadastro-empresa"
                  type="text"
                  value={empresaId}
                  onChange={(e) => {
                    setEmpresaId(e.target.value);
                    if (erro) setErro(null);
                  }}
                  placeholder="pizzas-e-sabores"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                />
                <p className="mt-1 text-[11px] text-[#666666]">
                  Link da loja:{" "}
                  <code className="font-semibold text-[#7c1d1d]">
                    /?empresa={normalizarEmpresaId(empresaId)}
                  </code>
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cadastro-senha"
                    className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                  >
                    Senha (mín. 6 caracteres) *
                  </label>
                  <input
                    id="cadastro-senha"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={senha}
                    onChange={(e) => {
                      setSenha(e.target.value);
                      if (erro) setErro(null);
                    }}
                    placeholder="••••••••"
                    className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cadastro-confirmar-senha"
                    className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                  >
                    Confirmar senha *
                  </label>
                  <input
                    id="cadastro-confirmar-senha"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmarSenha}
                    onChange={(e) => {
                      setConfirmarSenha(e.target.value);
                      if (erro) setErro(null);
                    }}
                    placeholder="••••••••"
                    className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-[#f0e2b6] bg-[#fffdf8] p-4 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#8b1a1a]">
                2. Nome da Pizzaria (Header) e Contatos (Footer)
              </p>

              <div>
                <label
                  htmlFor="cadastro-nome-loja"
                  className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                >
                  Nome da pizzaria no cabeçalho e rodapé
                </label>
                <input
                  id="cadastro-nome-loja"
                  type="text"
                  value={nomeLoja}
                  onChange={(e) => setNomeLoja(e.target.value)}
                  placeholder="Ex.: Pizzaria Dom Luigi"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                />
              </div>

              <div>
                <label
                  htmlFor="cadastro-slogan"
                  className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                >
                  Frase / Slogan do rodapé
                </label>
                <input
                  id="cadastro-slogan"
                  type="text"
                  value={sloganLoja}
                  onChange={(e) => setSloganLoja(e.target.value)}
                  placeholder="Qualidade que a sua família merece"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cadastro-email-contato"
                    className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                  >
                    E-mail de atendimento
                  </label>
                  <input
                    id="cadastro-email-contato"
                    type="email"
                    value={emailContato}
                    onChange={(e) => setEmailContato(e.target.value)}
                    placeholder="contato@pizzaria.com.br"
                    className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cadastro-telefone-contato"
                    className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                  >
                    Telefone exibido no rodapé
                  </label>
                  <input
                    id="cadastro-telefone-contato"
                    type="text"
                    value={telefoneContato}
                    onChange={(e) => setTelefoneContato(e.target.value)}
                    placeholder="(41) 99999-9999"
                    className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cadastro-whatsapp"
                  className="mb-1 block text-sm font-bold text-[#2c2c2c]"
                >
                  WhatsApp (com DDD e país, ex.: 5541999999999)
                </label>
                <input
                  id="cadastro-whatsapp"
                  type="text"
                  value={whatsappLoja}
                  onChange={(e) => setWhatsappLoja(e.target.value)}
                  placeholder="5541999999999"
                  className="w-full rounded-[15px] border-2 border-[#e5d39b] bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#d4af37]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="cadastro-facebook"
                    className="mb-1 block text-xs font-bold text-[#2c2c2c]"
                  >
                    Facebook (URL)
                  </label>
                  <input
                    id="cadastro-facebook"
                    type="text"
                    value={facebookUrl}
                    onChange={(e) => setFacebookUrl(e.target.value)}
                    placeholder="https://facebook.com/..."
                    className="w-full rounded-[12px] border-2 border-[#e5d39b] bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-[#d4af37]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cadastro-instagram"
                    className="mb-1 block text-xs font-bold text-[#2c2c2c]"
                  >
                    Instagram (URL)
                  </label>
                  <input
                    id="cadastro-instagram"
                    type="text"
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="w-full rounded-[12px] border-2 border-[#e5d39b] bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-[#d4af37]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cadastro-youtube"
                    className="mb-1 block text-xs font-bold text-[#2c2c2c]"
                  >
                    YouTube (URL)
                  </label>
                  <input
                    id="cadastro-youtube"
                    type="text"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://youtube.com/..."
                    className="w-full rounded-[12px] border-2 border-[#e5d39b] bg-white px-3 py-2 text-xs outline-none transition-colors focus:border-[#d4af37]"
                  />
                </div>
              </div>
            </div>

            {erro && (
              <p className="rounded-[12px] border border-[#c1272d] bg-[#ffeaea] px-3.5 py-2.5 text-xs font-semibold text-[#9e1b1f]">
                {erro}
              </p>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[35px] border-[3px] border-[#d4af37] bg-[#c1272d] px-5 py-3.5 text-sm font-bold uppercase tracking-wider text-white shadow-[0_6px_15px_rgba(0,0,0,0.2)] transition-all hover:scale-[1.01] hover:bg-gradient-to-r hover:from-[#8b1a1a] hover:to-[#c9a233] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              {enviando
                ? "Cadastrando..."
                : "Cadastrar Loja e Acessar Painel"}
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-[#f0e6c8] pt-5 text-xs sm:flex-row">
            <Link
              href="/login"
              className="font-bold text-[#b22222] underline underline-offset-4 hover:text-[#8b1a1a]"
            >
              Já possui conta? Fazer login
            </Link>

            <Link
              href="/"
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