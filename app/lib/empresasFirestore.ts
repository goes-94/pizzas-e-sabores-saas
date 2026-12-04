import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "./firebase";

export interface DadosEmpresa {
  empresaId: string;
  nome: string;
  email: string;
  endereco: string;
  cnpj: string;
  ativo: boolean;
  plano?: string;
  whatsapp?: string;
  chavePix?: string;
}

export interface Empresa extends DadosEmpresa {
  id: string;
}

const COLECAO_EMPRESAS = "empresas";

export async function salvarEmpresa(dados: DadosEmpresa): Promise<string> {
  const idDocumento = dados.empresaId.trim();
  if (!idDocumento) {
    throw new Error("O campo empresaId é obrigatório.");
  }

  const ref = doc(db, COLECAO_EMPRESAS, idDocumento);
  await setDoc(
    ref,
    {
      ...dados,
      empresaId: idDocumento,
      atualizadoEm: serverTimestamp(),
      criadoEm: serverTimestamp(),
    },
    { merge: true }
  );

  return idDocumento;
}

export async function buscarEmpresaPorId(
  empresaId: string
): Promise<Empresa | null> {
  const idLimpo = empresaId.trim();
  if (!idLimpo) return null;

  const ref = doc(db, COLECAO_EMPRESAS, idLimpo);
  const snap = await getDoc(ref);

  if (!snap.exists()) return null;

  const data = snap.data();
  return {
    id: snap.id,
    empresaId: String(data.empresaId ?? snap.id),
    nome: String(data.nome ?? ""),
    email: String(data.email ?? ""),
    endereco: String(data.endereco ?? ""),
    cnpj: String(data.cnpj ?? ""),
    ativo: data.ativo !== false,
    plano: data.plano ? String(data.plano) : undefined,
    whatsapp: data.whatsapp ? String(data.whatsapp) : undefined,
    chavePix: data.chavePix ? String(data.chavePix) : undefined,
  };
}

export async function listarEmpresas(): Promise<Empresa[]> {
  const snapshot = await getDocs(collection(db, COLECAO_EMPRESAS));
  return snapshot.docs.map((documento) => {
    const data = documento.data();
    return {
      id: documento.id,
      empresaId: String(data.empresaId ?? documento.id),
      nome: String(data.nome ?? ""),
      email: String(data.email ?? ""),
      endereco: String(data.endereco ?? ""),
      cnpj: String(data.cnpj ?? ""),
      ativo: data.ativo !== false,
      plano: data.plano ? String(data.plano) : undefined,
      whatsapp: data.whatsapp ? String(data.whatsapp) : undefined,
      chavePix: data.chavePix ? String(data.chavePix) : undefined,
    };
  });
}

export async function atualizarStatusAssinaturaEmpresa(
  empresaId: string,
  ativo: boolean
): Promise<void> {
  const idLimpo = empresaId.trim();
  if (!idLimpo) {
    throw new Error("O campo empresaId é obrigatório.");
  }

  const ref = doc(db, COLECAO_EMPRESAS, idLimpo);
  await updateDoc(ref, {
    ativo,
    atualizadoEm: serverTimestamp(),
  });
}