import { useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { db } from "../lib/firebase";

type Medico = {
  id: string;
  nombre: string;
  especialidad: string;
  clinica: string;
  direccion: string;
  horarioAtencion: string;
  numeroColegiado: string;
  categoria: string;
  telefono: string;
  activo: boolean;
  latitud?: number | null;
  longitud?: number | null;
};

type FormularioMedico = Omit<Medico, "id">;

const formularioInicial: FormularioMedico = {
  nombre: "",
  especialidad: "",
  clinica: "",
  direccion: "",
  horarioAtencion: "",
  numeroColegiado: "",
  categoria: "A",
  telefono: "",
  activo: true,
  latitud: null,
  longitud: null,
};

export default function Medicos() {
  const [medicos, setMedicos] = useState<Medico[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [capturandoUbicacion, setCapturandoUbicacion] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [medicoEditandoId, setMedicoEditandoId] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<FormularioMedico>(formularioInicial);

  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("todas");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  const cargarMedicos = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "medicos"));
      const lista: Medico[] = querySnapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<Medico, "id">),
      }));
      setMedicos(lista);
    } catch (error) {
      console.error("Error al cargar médicos:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarMedicos();
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    if (name === "activo") {
      setFormulario((prev) => ({
        ...prev,
        activo: value === "true",
      }));
      return;
    }

    if (name === "latitud" || name === "longitud") {
      setFormulario((prev) => ({
        ...prev,
        [name]: value.trim() === "" ? null : Number(value),
      }));
      return;
    }

    setFormulario((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const obtenerDireccionDesdeCoordenadas = async (lat: number, lon: number) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`,
        {
          headers: {
            Accept: "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error("No se pudo obtener la dirección");
      }

      const data = await response.json();
      return data.display_name || "";
    } catch (error) {
      console.error("Error obteniendo dirección:", error);
      return "";
    }
  };

  const handleCapturarUbicacion = () => {
    if (!navigator.geolocation) {
      alert("Este navegador no soporta geolocalización.");
      return;
    }

    setCapturandoUbicacion(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;

          const direccionDetectada = await obtenerDireccionDesdeCoordenadas(lat, lon);

          setFormulario((prev) => ({
            ...prev,
            latitud: lat,
            longitud: lon,
            direccion: direccionDetectada || prev.direccion,
          }));
        } catch (error) {
          console.error("Error procesando la ubicación:", error);
          alert("Se capturó la ubicación, pero no se pudo obtener la dirección.");
        } finally {
          setCapturandoUbicacion(false);
        }
      },
      (error) => {
        console.error("Error obteniendo ubicación:", error);
        alert("No se pudo obtener la ubicación. Verifique permisos y conexión.");
        setCapturandoUbicacion(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const abrirUbicacionEnGoogleMaps = (medico: Medico) => {
    if (medico.latitud == null || medico.longitud == null) {
      alert("Este médico no tiene ubicación registrada.");
      return;
    }

    const url = `https://www.google.com/maps?q=${medico.latitud},${medico.longitud}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const limpiarFormulario = () => {
    setFormulario(formularioInicial);
    setMostrarFormulario(false);
    setModoEdicion(false);
    setMedicoEditandoId(null);
  };

  const validarFormulario = () => {
    if (
      !formulario.nombre.trim() ||
      !formulario.especialidad.trim() ||
      !formulario.clinica.trim() ||
      !formulario.numeroColegiado.trim()
    ) {
      alert("Complete los campos obligatorios.");
      return false;
    }

    if (formulario.latitud !== null && Number.isNaN(formulario.latitud)) {
      alert("La latitud no es válida.");
      return false;
    }

    if (formulario.longitud !== null && Number.isNaN(formulario.longitud)) {
      alert("La longitud no es válida.");
      return false;
    }

    return true;
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validarFormulario()) return;

    setGuardando(true);

    try {
      if (modoEdicion && medicoEditandoId) {
        await updateDoc(doc(db, "medicos", medicoEditandoId), formulario);
      } else {
        await addDoc(collection(db, "medicos"), formulario);
      }

      limpiarFormulario();
      setLoading(true);
      await cargarMedicos();
    } catch (error) {
      console.error("Error al guardar médico:", error);
      alert("No se pudo guardar el médico.");
    } finally {
      setGuardando(false);
    }
  };

  const handleEditar = (medico: Medico) => {
    setFormulario({
      nombre: medico.nombre,
      especialidad: medico.especialidad,
      clinica: medico.clinica,
      direccion: medico.direccion,
      horarioAtencion: medico.horarioAtencion,
      numeroColegiado: medico.numeroColegiado,
      categoria: medico.categoria,
      telefono: medico.telefono,
      activo: medico.activo,
      latitud: medico.latitud ?? null,
      longitud: medico.longitud ?? null,
    });

    setMostrarFormulario(true);
    setModoEdicion(true);
    setMedicoEditandoId(medico.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEliminar = async (id: string) => {
    const confirmar = window.confirm("¿Desea eliminar este médico?");
    if (!confirmar) return;

    try {
      await deleteDoc(doc(db, "medicos", id));
      setLoading(true);
      await cargarMedicos();
    } catch (error) {
      console.error("Error al eliminar médico:", error);
      alert("No se pudo eliminar el médico.");
    }
  };

  const medicosFiltrados = useMemo(() => {
    return medicos.filter((medico) => {
      const texto = busqueda.toLowerCase();

      const coincideBusqueda =
        medico.nombre.toLowerCase().includes(texto) ||
        medico.especialidad.toLowerCase().includes(texto) ||
        medico.clinica.toLowerCase().includes(texto) ||
        medico.direccion.toLowerCase().includes(texto);

      const coincideCategoria =
        filtroCategoria === "todas" || medico.categoria === filtroCategoria;

      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "activos" && medico.activo) ||
        (filtroEstado === "inactivos" && !medico.activo);

      return coincideBusqueda && coincideCategoria && coincideEstado;
    });
  }, [medicos, busqueda, filtroCategoria, filtroEstado]);

  if (loading) {
    return <p className="p-6">Cargando médicos...</p>;
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Médicos</h1>
          <p className="text-slate-600">
            Gestión de médicos registrados en el sistema.
          </p>
        </div>

        <button
          onClick={() => {
            if (mostrarFormulario) {
              limpiarFormulario();
            } else {
              setMostrarFormulario(true);
            }
          }}
          className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
        >
          {mostrarFormulario ? "Cerrar formulario" : "Agregar médico"}
        </button>
      </div>

      {mostrarFormulario && (
        <form
          onSubmit={handleGuardar}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2"
        >
          <input
            type="text"
            name="nombre"
            placeholder="Nombre completo"
            value={formulario.nombre}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 p-3"
          />

          <input
            type="text"
            name="especialidad"
            placeholder="Especialidad"
            value={formulario.especialidad}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 p-3"
          />

          <input
            type="text"
            name="clinica"
            placeholder="Clínica"
            value={formulario.clinica}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 p-3"
          />

          <input
            type="text"
            name="numeroColegiado"
            placeholder="Número de colegiado"
            value={formulario.numeroColegiado}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 p-3"
          />

          <input
            type="text"
            name="horarioAtencion"
            placeholder="Horario de atención"
            value={formulario.horarioAtencion}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 p-3"
          />

          <input
            type="text"
            name="telefono"
            placeholder="Teléfono"
            value={formulario.telefono}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 p-3"
          />

          <select
            name="categoria"
            value={formulario.categoria}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 p-3"
          >
            <option value="A">Categoría A</option>
            <option value="B">Categoría B</option>
            <option value="C">Categoría C</option>
          </select>

          <select
            name="activo"
            value={String(formulario.activo)}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 p-3"
          >
            <option value="true">Activo</option>
            <option value="false">Inactivo</option>
          </select>

          <div className="md:col-span-2">
            <textarea
              name="direccion"
              placeholder="Dirección"
              value={formulario.direccion}
              onChange={handleChange}
              className="min-h-[100px] w-full rounded-lg border border-slate-300 p-3"
            />
            <p className="mt-1 text-xs text-slate-500">
              La dirección se llena automáticamente al capturar ubicación, pero puede editarse manualmente.
            </p>
          </div>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">
                  Ubicación del médico o clínica
                </h3>
                <p className="text-sm text-slate-600">
                  Capture la ubicación para llenar latitud, longitud y dirección automáticamente.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCapturarUbicacion}
                disabled={capturandoUbicacion}
                className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {capturandoUbicacion ? "Capturando..." : "Capturar ubicación"}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <input
                type="number"
                step="any"
                name="latitud"
                placeholder="Latitud del médico o clínica"
                value={formulario.latitud ?? ""}
                onChange={handleChange}
                className="rounded-lg border border-slate-300 p-3"
              />

              <input
                type="number"
                step="any"
                name="longitud"
                placeholder="Longitud del médico o clínica"
                value={formulario.longitud ?? ""}
                onChange={handleChange}
                className="rounded-lg border border-slate-300 p-3"
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs font-medium text-slate-500">Latitud actual</p>
                <p className="mt-1 text-sm text-slate-900">
                  {formulario.latitud ?? "No capturada"}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs font-medium text-slate-500">Longitud actual</p>
                <p className="mt-1 text-sm text-slate-900">
                  {formulario.longitud ?? "No capturada"}
                </p>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={guardando}
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {guardando
                ? modoEdicion
                  ? "Actualizando..."
                  : "Guardando..."
                : modoEdicion
                ? "Actualizar médico"
                : "Guardar médico"}
            </button>

            <button
              type="button"
              onClick={limpiarFormulario}
              className="rounded-lg bg-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-300"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-3">
        <input
          type="text"
          placeholder="Buscar por nombre, especialidad, clínica o dirección"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="rounded-lg border border-slate-300 p-3"
        />

        <select
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
          className="rounded-lg border border-slate-300 p-3"
        >
          <option value="todas">Todas las categorías</option>
          <option value="A">Categoría A</option>
          <option value="B">Categoría B</option>
          <option value="C">Categoría C</option>
        </select>

        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="rounded-lg border border-slate-300 p-3"
        >
          <option value="todos">Todos los estados</option>
          <option value="activos">Solo activos</option>
          <option value="inactivos">Solo inactivos</option>
        </select>
      </div>

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
        Total mostrados: <span className="font-bold">{medicosFiltrados.length}</span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Especialidad</th>
              <th className="px-4 py-3">Clínica</th>
              <th className="px-4 py-3">Dirección</th>
              <th className="px-4 py-3">Categoría</th>
              <th className="px-4 py-3">Teléfono</th>
              <th className="px-4 py-3">Ubicación</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {medicosFiltrados.length > 0 ? (
              medicosFiltrados.map((medico) => (
                <tr key={medico.id} className="border-t border-slate-200">
                  <td className="px-4 py-3">{medico.nombre}</td>
                  <td className="px-4 py-3">{medico.especialidad}</td>
                  <td className="px-4 py-3">{medico.clinica}</td>
                  <td className="px-4 py-3 max-w-[320px] whitespace-pre-wrap">
                    {medico.direccion}
                  </td>
                  <td className="px-4 py-3">{medico.categoria}</td>
                  <td className="px-4 py-3">{medico.telefono}</td>
                  <td className="px-4 py-3">
                    {medico.latitud != null && medico.longitud != null ? (
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                        Configurada
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                        Pendiente
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {medico.activo ? "Activo" : "Inactivo"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => abrirUbicacionEnGoogleMaps(medico)}
                        className="rounded-lg bg-indigo-600 px-3 py-1 text-white hover:bg-indigo-700"
                      >
                        Ver mapa
                      </button>

                      <button
                        onClick={() => handleEditar(medico)}
                        className="rounded-lg bg-amber-500 px-3 py-1 text-white hover:bg-amber-600"
                      >
                        Editar
                      </button>

                      <button
                        onClick={() => handleEliminar(medico.id)}
                        className="rounded-lg bg-red-600 px-3 py-1 text-white hover:bg-red-700"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                  No hay médicos registrados con los filtros actuales.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}