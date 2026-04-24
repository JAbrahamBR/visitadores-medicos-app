import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuthUser } from "../hooks/useAuthUser";

type Usuario = {
  id: string;
  nombre?: string;
  correo?: string;
  rol?: "visitador" | "supervisor";
  activo?: boolean;
};

type Medico = {
  id: string;
  nombre?: string;
  especialidad?: string;
  clinica?: string;
  categoria?: string;
  activo?: boolean;
};

type EstadoRuta = "pendiente" | "aprobada" | "rechazada";

type Ruta = {
  id: string;
  semana?: string;
  visitadorId?: string;
  visitadorNombre?: string;
  estado?: EstadoRuta;
  medicosIds?: string[];
  medicosNombres?: string[];
};

export default function Rutas() {
  const { userData, loading: loadingUser } = useAuthUser();

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [medicos, setMedicos] = useState<Medico[]>([]);
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [actualizandoEstadoId, setActualizandoEstadoId] = useState<string | null>(null);

  const [semana, setSemana] = useState("");
  const [visitadorId, setVisitadorId] = useState("");
  const [estado, setEstado] = useState<EstadoRuta>("pendiente");
  const [medicosSeleccionados, setMedicosSeleccionados] = useState<string[]>([]);

  const [modoEdicion, setModoEdicion] = useState(false);
  const [rutaEditandoId, setRutaEditandoId] = useState<string | null>(null);

  const cargarDatos = async () => {
    setLoading(true);

    try {
      const [usuariosSnap, medicosSnap, rutasSnap] = await Promise.all([
        getDocs(collection(db, "usuarios")),
        getDocs(collection(db, "medicos")),
        getDocs(collection(db, "rutas")),
      ]);

      const usuariosLista: Usuario[] = usuariosSnap.docs
        .map((item) => ({
          id: item.id,
          ...(item.data() as Omit<Usuario, "id">),
        }))
        .filter((u) => u.rol === "visitador" && u.activo === true);

      const medicosLista: Medico[] = medicosSnap.docs
        .map((item) => ({
          id: item.id,
          ...(item.data() as Omit<Medico, "id">),
        }))
        .filter((m) => m.activo === true);

      const rutasLista: Ruta[] = rutasSnap.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<Ruta, "id">),
      }));

      setUsuarios(usuariosLista);
      setMedicos(medicosLista);
      setRutas(rutasLista);
    } catch (error) {
      console.error("Error cargando datos de rutas:", error);
      alert("Ocurrió un error al cargar las rutas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const toggleMedico = (id: string) => {
    setMedicosSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const limpiarFormulario = () => {
    setSemana("");
    setVisitadorId("");
    setEstado("pendiente");
    setMedicosSeleccionados([]);
    setModoEdicion(false);
    setRutaEditandoId(null);
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!semana || !visitadorId || medicosSeleccionados.length === 0) {
      alert("Complete semana, visitador y al menos un médico.");
      return;
    }

    const visitador = usuarios.find((u) => u.id === visitadorId);

    if (!visitador) {
      alert("Visitador no válido.");
      return;
    }

    const medicosNombres = medicos
      .filter((m) => medicosSeleccionados.includes(m.id))
      .map((m) => m.nombre ?? "Sin nombre");

    setGuardando(true);

    try {
      const datosRuta = {
        semana,
        visitadorId,
        visitadorNombre: visitador.nombre ?? "Sin nombre",
        estado,
        medicosIds: medicosSeleccionados,
        medicosNombres,
      };

      if (modoEdicion && rutaEditandoId) {
        await updateDoc(doc(db, "rutas", rutaEditandoId), datosRuta);
      } else {
        await addDoc(collection(db, "rutas"), datosRuta);
      }

      limpiarFormulario();
      await cargarDatos();
    } catch (error) {
      console.error("Error guardando ruta:", error);
      alert("No se pudo guardar la ruta.");
    } finally {
      setGuardando(false);
    }
  };

  const handleEditar = (ruta: Ruta) => {
    setSemana(ruta.semana ?? "");
    setVisitadorId(ruta.visitadorId ?? "");
    setEstado(ruta.estado ?? "pendiente");
    setMedicosSeleccionados(ruta.medicosIds ?? []);
    setModoEdicion(true);
    setRutaEditandoId(ruta.id);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEliminar = async (id: string) => {
    const confirmar = window.confirm("¿Desea eliminar esta ruta?");
    if (!confirmar) return;

    try {
      await deleteDoc(doc(db, "rutas", id));

      if (rutaEditandoId === id) {
        limpiarFormulario();
      }

      await cargarDatos();
    } catch (error) {
      console.error("Error eliminando ruta:", error);
      alert("No se pudo eliminar la ruta.");
    }
  };

  const handleCambiarEstadoRapido = async (
    id: string,
    nuevoEstado: EstadoRuta
  ) => {
    try {
      setActualizandoEstadoId(id);

      await updateDoc(doc(db, "rutas", id), {
        estado: nuevoEstado,
      });

      if (rutaEditandoId === id) {
        setEstado(nuevoEstado);
      }

      await cargarDatos();
    } catch (error) {
      console.error("Error actualizando estado de la ruta:", error);
      alert("No se pudo actualizar el estado de la ruta.");
    } finally {
      setActualizandoEstadoId(null);
    }
  };

  const getEstadoBadgeClass = (estadoRuta?: EstadoRuta) => {
    switch (estadoRuta) {
      case "aprobada":
        return "bg-emerald-100 text-emerald-700 border border-emerald-200";
      case "rechazada":
        return "bg-red-100 text-red-700 border border-red-200";
      case "pendiente":
      default:
        return "bg-amber-100 text-amber-700 border border-amber-200";
    }
  };

  if (loading || loadingUser) {
    return <div className="p-6">Cargando rutas...</div>;
  }

  const esSupervisor = userData?.rol === "superadmin" || userData?.rol === "admin";

  const rutasVisibles = esSupervisor
    ? rutas
    : rutas.filter((ruta) => ruta.visitadorId === userData?.id);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Rutas semanales</h1>
        <p className="text-slate-600">
          Planificación y control de rutas de visitadores.
        </p>
      </div>

      {esSupervisor ? (
        <form
          onSubmit={handleGuardar}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <input
              type="week"
              value={semana}
              onChange={(e) => setSemana(e.target.value)}
              className="rounded-lg border border-slate-300 p-3"
            />

            <select
              value={visitadorId}
              onChange={(e) => setVisitadorId(e.target.value)}
              className="rounded-lg border border-slate-300 p-3"
            >
              <option value="">Seleccione visitador</option>
              {usuarios.map((usuario) => (
                <option key={usuario.id} value={usuario.id}>
                  {usuario.nombre ?? "Sin nombre"}
                </option>
              ))}
            </select>

            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value as EstadoRuta)}
              className="rounded-lg border border-slate-300 p-3"
            >
              <option value="pendiente">Pendiente</option>
              <option value="aprobada">Aprobada</option>
              <option value="rechazada">Rechazada</option>
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <h2 className="mb-3 text-lg font-semibold text-slate-800">
              Seleccionar médicos
            </h2>

            {medicos.length === 0 ? (
              <p className="text-slate-500">
                No hay médicos activos disponibles.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {medicos.map((medico) => (
                  <label
                    key={medico.id}
                    className="flex items-start gap-3 rounded-lg border border-slate-200 p-3"
                  >
                    <input
                      type="checkbox"
                      checked={medicosSeleccionados.includes(medico.id)}
                      onChange={() => toggleMedico(medico.id)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">
                        {medico.nombre ?? "Sin nombre"}
                      </p>
                      <p className="text-sm text-slate-600">
                        {medico.especialidad ?? "Sin especialidad"} ·{" "}
                        {medico.clinica ?? "Sin clínica"} · Cat.{" "}
                        {medico.categoria ?? "-"}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={guardando}
              className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {guardando
                ? modoEdicion
                  ? "Actualizando..."
                  : "Guardando..."
                : modoEdicion
                ? "Actualizar ruta"
                : "Guardar ruta"}
            </button>

            <button
              type="button"
              onClick={limpiarFormulario}
              className="rounded-lg bg-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-300"
            >
              Limpiar
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          Usted está viendo únicamente las rutas asignadas a su usuario.
        </div>
      )}

      <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
        Visitadores activos detectados: <strong>{usuarios.length}</strong>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              <th className="px-4 py-3">Semana</th>
              <th className="px-4 py-3">Visitador</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Médicos asignados</th>
              {esSupervisor && <th className="px-4 py-3">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {rutasVisibles.length > 0 ? (
              rutasVisibles.map((ruta) => (
                <tr key={ruta.id} className="border-t border-slate-200 align-top">
                  <td className="px-4 py-3">{ruta.semana || "-"}</td>
                  <td className="px-4 py-3">{ruta.visitadorNombre || "-"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${getEstadoBadgeClass(
                        ruta.estado
                      )}`}
                    >
                      {ruta.estado || "pendiente"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {(ruta.medicosNombres ?? []).length > 0 ? (
                      <ul className="list-disc pl-5">
                        {(ruta.medicosNombres ?? []).map((nombre, index) => (
                          <li key={index}>{nombre}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-slate-500">
                        Sin médicos asignados
                      </span>
                    )}
                  </td>

                  {esSupervisor && (
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => handleEditar(ruta)}
                          disabled={actualizandoEstadoId === ruta.id}
                          className="rounded-lg bg-amber-500 px-3 py-1 text-white hover:bg-amber-600 disabled:opacity-60"
                        >
                          Editar
                        </button>

                        <button
                          onClick={() =>
                            handleCambiarEstadoRapido(ruta.id, "aprobada")
                          }
                          disabled={
                            actualizandoEstadoId === ruta.id ||
                            ruta.estado === "aprobada"
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1 text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          Aprobar
                        </button>

                        <button
                          onClick={() =>
                            handleCambiarEstadoRapido(ruta.id, "rechazada")
                          }
                          disabled={
                            actualizandoEstadoId === ruta.id ||
                            ruta.estado === "rechazada"
                          }
                          className="rounded-lg bg-rose-600 px-3 py-1 text-white hover:bg-rose-700 disabled:opacity-60"
                        >
                          Rechazar
                        </button>

                        <button
                          onClick={() => handleEliminar(ruta.id)}
                          disabled={actualizandoEstadoId === ruta.id}
                          className="rounded-lg bg-red-600 px-3 py-1 text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={esSupervisor ? 5 : 4}
                  className="px-4 py-6 text-center text-slate-500"
                >
                  No hay rutas disponibles para este usuario.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}