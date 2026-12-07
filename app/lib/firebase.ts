import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getFirestore, Firestore } from "firebase/firestore";
import { getAuth, Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || "",
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || "",
};

function criarApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(firebaseConfig);
}

const app: FirebaseApp = criarApp();
export const db: Firestore = getFirestore(app);

let _auth: Auth | null = null;

function obterAuth(): Auth {
  if (!_auth) {
    _auth = getAuth(app);
  }
  return _auth;
}

// Proxy mantém `auth.currentUser`, `onAuthStateChanged(auth, ...)` etc. funcionando
// sem estourar getAuth() na avaliação do módulo caso a env ainda não esteja setada
export const auth: Auth = new Proxy({} as Auth, {
  get(_target, prop, receiver) {
    const instancia = obterAuth();
    const valor = Reflect.get(instancia, prop, instancia);
    return typeof valor === "function" ? valor.bind(instancia) : valor;
  },
});

export default app;