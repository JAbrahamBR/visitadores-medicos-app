import { useAuthUser } from "../hooks/useAuthUser";
import { getRolLabel } from "../utils/access";

const LoadingState = () => (
  <div className="p-4 sm:p-6 text-slate-600">Cargando dashboard...</div>
);

const ErrorState = () => (
  <div className="p-4 sm:p-6">
    <h1 className="text-xl sm:text-2xl font-bold text-red-600">
      Usuario no encontrado
    </h1>
    <p className="mt-2 text-sm sm:text-base text-slate-600">
      No se pudo cargar la información del usuario.
    </p>
  </div>
);

type StatColor = "blue" | "emerald" | "slate";

type StatCardProps = {
  label: string;
  value: string | number;
  color?: StatColor;
};

type PermisoCardProps = {
  item: {
    label: string;
    enabled: boolean;
  };
};

export default function Dashboard() {
  const { userData, loading } = useAuthUser();

  if (loading) return <LoadingState />;
  if (!userData) return <ErrorState />;

  type PermisoKey = keyof typeof userData.permisos;

  const modulosConfig: { label: string; key: PermisoKey }[] = [
    { label: "Dashboard", key: "dashboard" },
    { label: "Médicos", key: "medicos" },
    { label: "Rutas", key: "rutas" },
    { label: "Visitas", key: "visitas" },
    { label: "Productos", key: "productos" },
    { label: "Inventario", key: "inventario" },
    { label: "Usuarios", key: "usuarios" },
    { label: "Pedidos", key: "pedidos" },
    { label: "Reportes", key: "reportes" },
  ];

  const accesos = modulosConfig.map((mod) => ({
    label: mod.label,
    enabled: Boolean(userData.permisos[mod.key]),
  }));

  const activosCount = accesos.filter((item) => item.enabled).length;
  const rolLabel = getRolLabel(userData.rol);

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 break-words">
          Bienvenido, {userData.nombre}
        </h1>

        <div className="mt-3 space-y-1 text-sm sm:text-base text-slate-600">
          <p className="break-words">Correo: {userData.correo}</p>
          <p>Rol: {rolLabel}</p>
          <p>
            Estado:{" "}
            <span
              className={
                userData.activo ? "text-emerald-600" : "text-red-500"
              }
            >
              {userData.activo ? "Activo" : "Inactivo"}
            </span>
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:p-6">
        <h2 className="text-xl sm:text-2xl font-bold text-emerald-800">
          Panel de {rolLabel}
        </h2>
        <p className="mt-2 text-sm sm:text-base text-emerald-700">
          El sistema muestra únicamente los módulos permitidos para este usuario.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Módulos habilitados" value={activosCount} color="blue" />
        <StatCard label="Rol actual" value={rolLabel} />
        <StatCard
          label="Cuenta"
          value={userData.activo ? "Activa" : "Inactiva"}
          color="emerald"
        />
      </section>

      <section className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm">
        <h3 className="text-lg sm:text-xl font-bold text-slate-900">
          Permisos asignados
        </h3>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {accesos.map((item) => (
            <PermisoCard key={item.label} item={item} />
          ))}
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value, color = "slate" }: StatCardProps) {
  const colorClasses: Record<StatColor, string> = {
    blue: "text-blue-600",
    emerald: "text-emerald-600",
    slate: "text-slate-900",
  };

  return (
    <div className="rounded-2xl bg-white p-4 sm:p-5 shadow-sm">
      <p className="text-xs sm:text-sm text-slate-500">{label}</p>
      <p
        className={`mt-2 text-2xl sm:text-3xl font-bold break-words ${colorClasses[color]}`}
      >
        {value}
      </p>
    </div>
  );
}

function PermisoCard({ item }: PermisoCardProps) {
  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        item.enabled
          ? "border-emerald-200 bg-emerald-50"
          : "border-slate-200 bg-slate-50"
      }`}
    >
      <p className="font-semibold text-slate-900">{item.label}</p>
      <p
        className={`mt-2 text-sm font-semibold ${
          item.enabled ? "text-emerald-700" : "text-slate-500"
        }`}
      >
        {item.enabled ? "● Permitido" : "○ No permitido"}
      </p>
    </div>
  );
}