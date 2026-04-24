import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Configuración de Firebase
const firebaseConfig = {
  apiKey: "AIzaSyCvmGmBXhhfYNjQ_lSszauUF7LrwLmbmh4",
  authDomain: "visitadores-medicos.firebaseapp.com",
  projectId: "visitadores-medicos",
  storageBucket: "visitadores-medicos.firebasestorage.app",
  messagingSenderId: "809644066705",
  appId: "1:809644066705:web:a38df9258c88cbf4f3bc30",
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Exportar servicios
export const auth = getAuth(app);
export const db = getFirestore(app);