import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";
import { obtenerPermisosPorRol, type PermisosUsuario, type RolUsuario } from "../utils/access";

export type UsuarioSistema = {
  id: string;
  uid: string;
  nombre: string;
  correo: string;
  rol: RolUsuario;
  activo: boolean;
  permisos: PermisosUsuario;
};

export function useAuthUser() {
  const [userData, setUserData] = useState<UsuarioSistema | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUserData(null);
        setLoading(false);
        return;
      }

      try {
        const email = firebaseUser.email?.toLowerCase().trim() || "";

        let usuarioDoc = null;

        const queryUid = query(
          collection(db, "usuarios"),
          where("uid", "==", firebaseUser.uid)
        );
        const snapUid = await getDocs(queryUid);

        if (!snapUid.empty) {
          usuarioDoc = snapUid.docs[0];
        }

        if (!usuarioDoc && email) {
          const queryCorreo = query(
            collection(db, "usuarios"),
            where("correo", "==", email)
          );
          const snapCorreo = await getDocs(queryCorreo);

          if (!snapCorreo.empty) {
            usuarioDoc = snapCorreo.docs[0];
          }
        }

        if (!usuarioDoc) {
          alert("Este usuario no está registrado en la colección usuarios.");
          await signOut(auth);
          setUserData(null);
          setLoading(false);
          return;
        }

        const data = usuarioDoc.data() as Partial<UsuarioSistema>;

        const rolNormalizado = (data.rol ?? "visitador") as RolUsuario;
        const permisosNormalizados =
          data.permisos ?? obtenerPermisosPorRol(rolNormalizado);

        const usuarioNormalizado: UsuarioSistema = {
          id: usuarioDoc.id,
          uid: data.uid ?? firebaseUser.uid,
          nombre: data.nombre ?? "Usuario",
          correo: data.correo ?? email,
          rol: rolNormalizado,
          activo: data.activo ?? true,
          permisos: permisosNormalizados,
        };

        if (!usuarioNormalizado.activo) {
          alert("Su cuenta está inactiva. Contacte al administrador.");
          await signOut(auth);
          setUserData(null);
          setLoading(false);
          return;
        }

        setUserData(usuarioNormalizado);
      } catch (error) {
        console.error("Error cargando usuario autenticado:", error);
        setUserData(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  return { userData, loading };
}