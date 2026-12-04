import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  UserCredential,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import { EMPRESA_PADRAO } from "./pedidosFirestore";

export type PapelUsuario = "admin" | "operador";

export interface CadastroUsuarioInput {
  nome: string;
  email: string;
  senha: string;
  empresaId?: string;
  role?: PapelUsuario;
}

export interface PerfilUsuario {
  uid: string;
  nome: string;
  email: string;
  empresaId: string;
  role: PapelUsuario;
  ativo: boolean;
}

export function traduzirErroAuth(erro: unknown): string {
  const code =
    typeof erro === "object" && erro !== null && "code" in erro
      ? String((erro as { code?: unknown }).code || "")
      : "";

  switch (code) {
    case "auth/email-already-in-use":
      return "Este e-mail já está cadastrado.";
    case "auth/invalid-email":
      return "Digite um endereço de e-mail válido.";
    case "auth/weak-password":
      return "A senha deve ter pelo menos 6 caracteres.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "E-mail ou senha inválidos.";
    case "auth/too-many-requests":
      return "Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.";
    case "auth/network-request-failed":
      return "Falha de conexão com o Firebase. Verifique sua internet.";
    default:
      return "Não foi possível concluir a operação. Tente novamente.";
  }
}

export async function cadastrarUsuarioComEmailSenha({
  nome,
  email,
  senha,
  empresaId = EMPRESA_PADRAO,
  role = "operador",
}: CadastroUsuarioInput): Promise<{
  credencial: UserCredential;
  perfil: PerfilUsuario;
}> {
  const nomeLimpo = nome.trim();
  const emailLimpo = email.trim().toLowerCase();
  const empresaLimpa = empresaId.trim() || EMPRESA_PADRAO;

  const credencial = await createUserWithEmailAndPassword(
    auth,
    emailLimpo,
    senha
  );

  if (nomeLimpo) {
    await updateProfile(credencial.user, { displayName: nomeLimpo });
  }

  const perfil: PerfilUsuario = {
    uid: credencial.user.uid,
    nome: nomeLimpo,
    email: credencial.user.email || emailLimpo,
    empresaId: empresaLimpa,
    role,
    ativo: true,
  };

  await setDoc(
    doc(db, "usuarios", credencial.user.uid),
    {
      ...perfil,
      criadoEm: serverTimestamp(),
      atualizadoEm: serverTimestamp(),
    },
    { merge: true }
  );

  return { credencial, perfil };
}

export async function entrarUsuarioComEmailSenha(
  email: string,
  senha: string
): Promise<PerfilUsuario> {
  const emailLimpo = email.trim().toLowerCase();
  const credencial = await signInWithEmailAndPassword(auth, emailLimpo, senha);
  const uid = credencial.user.uid;

  const snap = await getDoc(doc(db, "usuarios", uid));
  if (snap.exists()) {
    const data = snap.data();
    return {
      uid,
      nome: String(data.nome ?? credencial.user.displayName ?? ""),
      email: String(data.email ?? credencial.user.email ?? emailLimpo),
      empresaId:
        typeof data.empresaId === "string" && data.empresaId.trim()
          ? data.empresaId.trim()
          : EMPRESA_PADRAO,
      role: data.role === "admin" ? "admin" : "operador",
      ativo: data.ativo !== false,
    };
  }

  return {
    uid,
    nome: credencial.user.displayName || "",
    email: credencial.user.email || emailLimpo,
    empresaId: EMPRESA_PADRAO,
    role: "operador",
    ativo: true,
  };
}

export async function sairUsuarioAuth(): Promise<void> {
  await signOut(auth);
}