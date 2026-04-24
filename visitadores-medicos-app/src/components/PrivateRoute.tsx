import { Navigate } from "react-router-dom";
import { useAuthUser } from "../hooks/useAuthUser";

type Props = {
  children: React.ReactNode;
};

export default function PrivateRoute({ children }: Props) {
  const { userData, loading } = useAuthUser();

  if (loading) {
    return <div className="p-6">Cargando sesión...</div>;
  }

  if (!userData) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}