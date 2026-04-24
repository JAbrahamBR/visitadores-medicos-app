import { Navigate } from "react-router-dom";
import { useAuthUser } from "../hooks/useAuthUser";
import type { PermisosUsuario } from "../utils/access";

type ProtectedRouteProps = {
  permission: keyof PermisosUsuario;
  children: React.ReactNode;
};

export default function ProtectedRoute({
  permission,
  children,
}: ProtectedRouteProps) {
  const { userData, loading } = useAuthUser();

  if (loading) {
    return <div className="p-6">Cargando permisos...</div>;
  }

  if (!userData) {
    return <Navigate to="/" replace />;
  }

  if (!userData.permisos?.[permission]) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
        No tiene acceso a este módulo.
      </div>
    );
  }

  return <>{children}</>;
}