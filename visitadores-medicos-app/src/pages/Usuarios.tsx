import { useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  query,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import "./Usuarios.css";

type RolUsuario = "superadmin" | "admin" | "visitador" | "bodeguero";

type PermisosUsuario = {
  dashboard: boolean;
  medicos: boolean;
  rutas: boolean;
  visitas: boolean;
  productos: boolean;
  inventario: boolean;
  usuarios: boolean;
  pedidos: boolean;
  reportes: boolean;
};

type UsuarioSistema = {
  id: string;
  uid?: string;
  nombre: string;
  correo: string;
  rol: RolUsuario;
  activo: boolean;
  permisos: PermisosUsuario;
  createdAt?: string;
};

type FormUsuario = {
  uid: string;
  nombre: string;
  correo: string;
  rol: RolUsuario;
  activo: boolean;
  permisos: PermisosUsuario;
};

const permisosVacios: PermisosUsuario = {
  dashboard: false,
  medicos: false,
  rutas: false,
  visitas: false,
  productos: false,
  inventario: false,
  usuarios: false,
  pedidos: false,
  reportes: false,
};

function obtenerPermisosPorRol(rol: RolUsuario): PermisosUsuario {
  switch (rol) {
    case "superadmin":
      return {
        dashboard: true,
        medicos: true,
        rutas: true,
        visitas: true,
        productos: true,
        inventario: true,
        usuarios: true,
        pedidos: true,
        reportes: true,
      };
    case "admin":
      return {
        dashboard: true,
        medicos: true,
        rutas: true,
        visitas: true,
        productos: true,
        inventario: true,
        usuarios: false,
        pedidos: true,
        reportes: true,
      };
    case "visitador":
      return {
        dashboard: true,
        medicos: true,
        rutas: true,
        visitas: true,
        productos: false,
        inventario: false,
        usuarios: false,
        pedidos: true,
        reportes: false,
      };
    case "bodeguero":
      return {
        dashboard: true,
        medicos: false,
        rutas: false,
        visitas: false,
        productos: true,
        inventario: true,
        usuarios: false,
        pedidos: true,
        reportes: true,
      };
    default:
      return permisosVacios;
  }
}

const initialForm: FormUsuario = {
  uid: "",
  nombre: "",
  correo: "",
  rol: "visitador",
  activo: true,
  permisos: obtenerPermisosPorRol("visitador"),
};

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState<UsuarioSistema[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [form, setForm] = useState<FormUsuario>(initialForm);
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroRol, setFiltroRol] = useState("todos");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  const cargarUsuarios = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "usuarios"));

      const lista: UsuarioSistema[] = snap.docs.map((d) => {
        const data = d.data() as Partial<Omit<UsuarioSistema, "id">>;

        const rolNormalizado = (data.rol ?? "visitador") as RolUsuario;

        return {
          id: d.id,
          uid: data.uid ?? "",
          nombre: data.nombre ?? "",
          correo: data.correo ?? "",
          rol: rolNormalizado,
          activo: data.activo ?? true,
          permisos: data.permisos ?? obtenerPermisosPorRol(rolNormalizado),
          createdAt: data.createdAt ?? "",
        };
      });

      setUsuarios(lista);
    } catch (error) {
      console.error("Error cargando usuarios:", error);
      alert("No se pudieron cargar los usuarios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    if (name === "activo") {
      setForm((prev) => ({
        ...prev,
        activo: value === "true",
      }));
      return;
    }

    if (name === "rol") {
      const nuevoRol = value as RolUsuario;
      setForm((prev) => ({
        ...prev,
        rol: nuevoRol,
        permisos: obtenerPermisosPorRol(nuevoRol),
      }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handlePermisoChange = (permiso: keyof PermisosUsuario) => {
    setForm((prev) => ({
      ...prev,
      permisos: {
        ...prev.permisos,
        [permiso]: !prev.permisos[permiso],
      },
    }));
  };

  const limpiarFormulario = () => {
    setForm(initialForm);
    setEditandoId(null);
  };

  const validarFormulario = () => {
    if (!form.nombre.trim()) {
      alert("El nombre es obligatorio.");
      return false;
    }

    if (!form.correo.trim()) {
      alert("El correo es obligatorio.");
      return false;
    }

    const correoValido = /\S+@\S+\.\S+/.test(form.correo);
    if (!correoValido) {
      alert("Ingrese un correo válido.");
      return false;
    }

    return true;
  };

  const correoYaExiste = async (correo: string) => {
    const q = query(collection(db, "usuarios"), where("correo", "==", correo));
    const snap = await getDocs(q);

    if (editandoId) {
      return snap.docs.some((d) => d.id !== editandoId);
    }

    return !snap.empty;
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validarFormulario()) return;

    setGuardando(true);

    try {
      const existe = await correoYaExiste(form.correo.trim().toLowerCase());
      if (existe) {
        alert("Ya existe un usuario con ese correo.");
        setGuardando(false);
        return;
      }

      const payload = {
        uid: form.uid.trim(),
        nombre: form.nombre.trim(),
        correo: form.correo.trim().toLowerCase(),
        rol: form.rol,
        activo: form.activo,
        permisos: form.permisos,
        createdAt: editandoId ? new Date().toISOString() : new Date().toISOString(),
      };

      if (editandoId) {
        await updateDoc(doc(db, "usuarios", editandoId), payload);
      } else {
        await addDoc(collection(db, "usuarios"), payload);
      }

      limpiarFormulario();
      await cargarUsuarios();
    } catch (error) {
      console.error("Error guardando usuario:", error);
      alert("No se pudo guardar el usuario.");
    } finally {
      setGuardando(false);
    }
  };

  const handleEditar = (usuario: UsuarioSistema) => {
    setForm({
      uid: usuario.uid ?? "",
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol: usuario.rol,
      activo: usuario.activo,
      permisos: usuario.permisos ?? obtenerPermisosPorRol(usuario.rol),
    });

    setEditandoId(usuario.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const usuariosFiltrados = useMemo(() => {
    return usuarios.filter((usuario) => {
      const texto = busqueda.toLowerCase().trim();

      const coincideBusqueda =
        !texto ||
        usuario.nombre.toLowerCase().includes(texto) ||
        usuario.correo.toLowerCase().includes(texto);

      const coincideRol =
        filtroRol === "todos" || usuario.rol === filtroRol;

      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "activos" && usuario.activo) ||
        (filtroEstado === "inactivos" && !usuario.activo);

      return coincideBusqueda && coincideRol && coincideEstado;
    });
  }, [usuarios, busqueda, filtroRol, filtroEstado]);

  if (loading) {
    return <div className="usuarios-loading">Cargando usuarios...</div>;
  }

  return (
    <div className="usuarios-page">
      <div className="usuarios-header">
        <h1 className="usuarios-title">Usuarios</h1>
        <p className="usuarios-subtitle">
          Gestión de usuarios, roles y permisos del sistema.
        </p>
      </div>

      <form onSubmit={handleGuardar} className="usuarios-card">
        <h2 className="usuarios-form-title">
          {editandoId ? "Editar usuario" : "Registrar usuario"}
        </h2>

        <div className="usuarios-grid-two">
          <input
            type="text"
            name="nombre"
            value={form.nombre}
            onChange={handleChange}
            placeholder="Nombre completo"
            className="usuarios-input"
          />

          <input
            type="email"
            name="correo"
            value={form.correo}
            onChange={handleChange}
            placeholder="Correo electrónico"
            className="usuarios-input"
          />
        </div>

        <div className="usuarios-grid-three">
          <input
            type="text"
            name="uid"
            value={form.uid}
            onChange={handleChange}
            placeholder="UID (por ahora opcional)"
            className="usuarios-input"
          />

          <select
            name="rol"
            value={form.rol}
            onChange={handleChange}
            className="usuarios-input"
          >
            <option value="superadmin">Super Administrador</option>
            <option value="admin">Administrador</option>
            <option value="visitador">Visitador</option>
            <option value="bodeguero">Bodeguero</option>
          </select>

          <select
            name="activo"
            value={String(form.activo)}
            onChange={handleChange}
            className="usuarios-input"
          >
            <option value="true">Activo</option>
            <option value="false">Inactivo</option>
          </select>
        </div>

        <div className="usuarios-section">
          <h3 className="usuarios-section-title">Permisos</h3>
          <p className="usuarios-section-text">
            Puede dejarlos automáticos por rol o ajustarlos manualmente.
          </p>

          <div className="usuarios-permisos-grid">
            {Object.keys(form.permisos).map((permiso) => {
              const key = permiso as keyof PermisosUsuario;

              return (
                <label key={permiso} className="usuarios-permiso-item">
                  <input
                    type="checkbox"
                    checked={form.permisos[key]}
                    onChange={() => handlePermisoChange(key)}
                  />
                  <span>{permiso}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="usuarios-actions">
          <button
            type="submit"
            disabled={guardando}
            className="usuarios-button usuarios-button-primary"
          >
            {guardando
              ? editandoId
                ? "Actualizando..."
                : "Guardando..."
              : editandoId
              ? "Actualizar usuario"
              : "Guardar usuario"}
          </button>

          <button
            type="button"
            onClick={limpiarFormulario}
            className="usuarios-button usuarios-button-light"
          >
            Limpiar
          </button>
        </div>
      </form>

      <div className="usuarios-filters">
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre o correo"
          className="usuarios-input"
        />

        <select
          value={filtroRol}
          onChange={(e) => setFiltroRol(e.target.value)}
          className="usuarios-input"
        >
          <option value="todos">Todos los roles</option>
          <option value="superadmin">Super Administrador</option>
          <option value="admin">Administrador</option>
          <option value="visitador">Visitador</option>
          <option value="bodeguero">Bodeguero</option>
        </select>

        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="usuarios-input"
        >
          <option value="todos">Todos los estados</option>
          <option value="activos">Activos</option>
          <option value="inactivos">Inactivos</option>
        </select>
      </div>

      <div className="usuarios-summary">
        Total usuarios: <span>{usuariosFiltrados.length}</span>
      </div>

      <div className="usuarios-table-wrap">
        <table className="usuarios-table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Estado</th>
              <th>Permisos</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {usuariosFiltrados.length > 0 ? (
              usuariosFiltrados.map((usuario) => {
                const permisosNormalizados =
                  usuario.permisos ?? obtenerPermisosPorRol(usuario.rol);

                return (
                  <tr key={usuario.id}>
                    <td>{usuario.nombre}</td>
                    <td>{usuario.correo}</td>
                    <td>{usuario.rol}</td>
                    <td>
                      <span
                        className={
                          usuario.activo
                            ? "usuarios-badge usuarios-badge-success"
                            : "usuarios-badge usuarios-badge-neutral"
                        }
                      >
                        {usuario.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td>
                      <div className="usuarios-permisos-mini">
                        {Object.entries(permisosNormalizados)
                          .filter(([, value]) => value)
                          .map(([key]) => (
                            <span
                              key={key}
                              className="usuarios-badge usuarios-badge-info"
                            >
                              {key}
                            </span>
                          ))}
                      </div>
                    </td>
                    <td>
                      <button
                        onClick={() => handleEditar(usuario)}
                        className="usuarios-button usuarios-button-warning usuarios-button-sm"
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="usuarios-empty-cell">
                  No hay usuarios registrados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}