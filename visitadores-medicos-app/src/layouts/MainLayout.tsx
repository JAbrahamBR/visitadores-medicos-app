import { Outlet, useNavigate, Link, useLocation } from "react-router-dom";
import { signOut } from "firebase/auth";
import { useState } from "react";
import { auth } from "../lib/firebase";
import { useAuthUser } from "../hooks/useAuthUser";
import { getRolLabel } from "../utils/access";

const MENU_ITEMS = [
  { path: "/dashboard", label: "Dashboard", permission: "dashboard" },
  { path: "/medicos", label: "Médicos", permission: "medicos" },
  { path: "/rutas", label: "Rutas", permission: "rutas" },
  { path: "/visitas", label: "Visitas", permission: "visitas" },
  { path: "/productos", label: "Productos", permission: "productos" },
  { path: "/inventario", label: "Inventario", permission: "inventario" },
  { path: "/usuarios", label: "Usuarios", permission: "usuarios" },
] as const;

type MenuItem = (typeof MENU_ITEMS)[number];

type NavLinkItemProps = {
  item: MenuItem;
  hasPermission: boolean;
  onClick?: () => void;
};

export default function MainLayout() {
  const navigate = useNavigate();
  const { userData, loading } = useAuthUser();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/");
    } catch (e) {
      console.error("Error al cerrar sesión:", e);
      alert("No se pudo cerrar sesión.");
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        Cargando sistema...
      </div>
    );
  }

  const puedeVer = (permission: MenuItem["permission"]) => {
    if (!userData?.permisos) return false;

    const key = permission as keyof typeof userData.permisos;
    return Boolean(userData.permisos[key]);
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      <aside className="hidden w-64 shrink-0 bg-gray-900 p-6 text-white md:block">
        <div className="mb-8">
          <h2 className="text-xl font-bold tracking-tight">Visitadores</h2>
          <div className="mt-4 border-l-2 border-blue-500 pl-3">
            <p className="text-sm font-medium text-slate-200 break-words">
              {userData?.nombre}
            </p>
            <p className="text-xs text-slate-400">
              {getRolLabel(userData?.rol)}
            </p>
          </div>
        </div>

        <nav className="flex flex-col gap-1">
          {MENU_ITEMS.map((item) => (
            <NavLinkItem
              key={item.path}
              item={item}
              hasPermission={puedeVer(item.permission)}
            />
          ))}
        </nav>
      </aside>

      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 h-full w-72 bg-gray-900 p-6 text-white transition-transform duration-300 md:hidden ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-8 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Visitadores</h2>
            <div className="mt-4 border-l-2 border-blue-500 pl-3">
              <p className="text-sm font-medium text-slate-200 break-words">
                {userData?.nombre}
              </p>
              <p className="text-xs text-slate-400">
                {getRolLabel(userData?.rol)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg bg-gray-800 px-3 py-2 text-white"
          >
            ✕
          </button>
        </div>

        <nav className="flex flex-col gap-1">
          {MENU_ITEMS.map((item) => (
            <NavLinkItem
              key={item.path}
              item={item}
              hasPermission={puedeVer(item.permission)}
              onClick={() => setMenuOpen(false)}
            />
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="mt-8 w-full rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          Cerrar sesión
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between bg-white px-4 sm:px-6 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-700 md:hidden"
            >
              ☰
            </button>

            <h1 className="font-bold text-slate-800">Sistema Médico</h1>
          </div>

          <button
            onClick={handleLogout}
            className="rounded-lg bg-slate-100 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900"
          >
            Cerrar sesión
          </button>
        </header>

        <main className="flex-1 overflow-y-auto p-0 sm:p-0">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

function NavLinkItem({ item, hasPermission, onClick }: NavLinkItemProps) {
  const location = useLocation();
  const isActive = location.pathname === item.path;

  if (!hasPermission) return null;

  return (
    <Link
      to={item.path}
      onClick={onClick}
      className={`block rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
        isActive
          ? "bg-blue-600 text-white shadow-lg shadow-blue-900/20"
          : "text-slate-400 hover:bg-gray-800 hover:text-white"
      }`}
    >
      {item.label}
    </Link>
  );
}