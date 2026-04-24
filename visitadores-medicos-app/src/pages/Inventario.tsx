import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";

type Producto = {
  id: string;
  nombre?: string;
  codigo?: string;
  categoria?: string;
  activo?: boolean;
};

type InventarioItem = {
  id: string;
  productoId?: string;
  productoNombre?: string;
  stockTotal?: number;
  stockDisponible?: number;
  stockReservado?: number;
  activo?: boolean;
};

type FormularioInventario = {
  productoId: string;
  stockTotal: number;
  stockDisponible: number;
  stockReservado: number;
  activo: boolean;
};

const formularioInicial: FormularioInventario = {
  productoId: "",
  stockTotal: 0,
  stockDisponible: 0,
  stockReservado: 0,
  activo: true,
};

export default function Inventario() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [inventario, setInventario] = useState<InventarioItem[]>([]);
  const [formulario, setFormulario] = useState<FormularioInventario>(formularioInicial);

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [inventarioEditandoId, setInventarioEditandoId] = useState<string | null>(null);

  const textoSeguro = (valor: unknown) => {
    return String(valor ?? "").toLowerCase();
  };

  const numeroSeguro = (valor: unknown) => {
    const numero = Number(valor ?? 0);
    return Number.isNaN(numero) ? 0 : numero;
  };

  const cargarDatos = async () => {
    setLoading(true);

    try {
      const [productosSnap, inventarioSnap] = await Promise.all([
        getDocs(collection(db, "productos")),
        getDocs(collection(db, "inventario")),
      ]);

      const productosLista: Producto[] = productosSnap.docs
        .map((item) => ({
          id: item.id,
          ...(item.data() as Omit<Producto, "id">),
        }))
        .filter((producto) => producto.activo !== false);

      const inventarioLista: InventarioItem[] = inventarioSnap.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<InventarioItem, "id">),
      }));

      setProductos(productosLista);
      setInventario(inventarioLista);
    } catch (error) {
      console.error("Error cargando inventario:", error);
      alert("No se pudo cargar el inventario.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const limpiarFormulario = () => {
    setFormulario(formularioInicial);
    setModoEdicion(false);
    setInventarioEditandoId(null);
    setMostrarFormulario(false);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    if (
      name === "stockTotal" ||
      name === "stockDisponible" ||
      name === "stockReservado"
    ) {
      setFormulario((prev) => ({
        ...prev,
        [name]: numeroSeguro(value),
      }));
      return;
    }

    if (name === "activo") {
      setFormulario((prev) => ({
        ...prev,
        activo: value === "true",
      }));
      return;
    }

    setFormulario((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const validarFormulario = () => {
    if (!formulario.productoId) {
      alert("Seleccione un producto.");
      return false;
    }

    if (formulario.stockTotal < 0 || formulario.stockDisponible < 0 || formulario.stockReservado < 0) {
      alert("Los valores de stock no pueden ser negativos.");
      return false;
    }

    if (formulario.stockDisponible + formulario.stockReservado > formulario.stockTotal) {
      alert("La suma de stock disponible y stock reservado no puede superar el stock total.");
      return false;
    }

    const existeProducto = inventario.some(
      (item) =>
        item.productoId === formulario.productoId &&
        item.id !== inventarioEditandoId
    );

    if (existeProducto) {
      alert("Este producto ya tiene un registro de inventario.");
      return false;
    }

    return true;
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validarFormulario()) return;

    const producto = productos.find((p) => p.id === formulario.productoId);

    if (!producto) {
      alert("Producto no válido.");
      return;
    }

    setGuardando(true);

    try {
      const datosInventario = {
        productoId: formulario.productoId,
        productoNombre: producto.nombre ?? "Producto sin nombre",
        stockTotal: formulario.stockTotal,
        stockDisponible: formulario.stockDisponible,
        stockReservado: formulario.stockReservado,
        activo: formulario.activo,
      };

      if (modoEdicion && inventarioEditandoId) {
        await updateDoc(doc(db, "inventario", inventarioEditandoId), datosInventario);
      } else {
        await addDoc(collection(db, "inventario"), datosInventario);
      }

      limpiarFormulario();
      await cargarDatos();
    } catch (error) {
      console.error("Error guardando inventario:", error);
      alert("No se pudo guardar el inventario.");
    } finally {
      setGuardando(false);
    }
  };

  const handleEditar = (item: InventarioItem) => {
    setFormulario({
      productoId: item.productoId ?? "",
      stockTotal: numeroSeguro(item.stockTotal),
      stockDisponible: numeroSeguro(item.stockDisponible),
      stockReservado: numeroSeguro(item.stockReservado),
      activo: item.activo !== false,
    });

    setModoEdicion(true);
    setInventarioEditandoId(item.id);
    setMostrarFormulario(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEliminar = async (id: string) => {
    const confirmar = window.confirm("¿Desea eliminar este registro de inventario?");
    if (!confirmar) return;

    try {
      await deleteDoc(doc(db, "inventario", id));

      if (inventarioEditandoId === id) {
        limpiarFormulario();
      }

      await cargarDatos();
    } catch (error) {
      console.error("Error eliminando inventario:", error);
      alert("No se pudo eliminar el registro.");
    }
  };

  const inventarioFiltrado = useMemo(() => {
    const texto = textoSeguro(busqueda).trim();

    return inventario.filter((item) => {
      const productoNombre = textoSeguro(item.productoNombre);
      const productoId = textoSeguro(item.productoId);

      const coincideBusqueda =
        productoNombre.includes(texto) || productoId.includes(texto);

      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "activos" && item.activo !== false) ||
        (filtroEstado === "inactivos" && item.activo === false);

      return coincideBusqueda && coincideEstado;
    });
  }, [inventario, busqueda, filtroEstado]);

  const getEstadoStock = (item: InventarioItem) => {
    const total = numeroSeguro(item.stockTotal);
    const disponible = numeroSeguro(item.stockDisponible);

    if (item.activo === false) return "Inactivo";
    if (total === 0 || disponible === 0) return "Sin stock";
    if (disponible <= 5) return "Bajo";
    return "OK";
  };

  const getEstadoStockClass = (item: InventarioItem) => {
    const estado = getEstadoStock(item);

    if (estado === "OK") return "bg-emerald-100 text-emerald-700 border border-emerald-200";
    if (estado === "Bajo") return "bg-amber-100 text-amber-700 border border-amber-200";
    if (estado === "Sin stock") return "bg-red-100 text-red-700 border border-red-200";
    return "bg-slate-100 text-slate-600 border border-slate-200";
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-slate-600">Cargando inventario...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Inventario
          </h1>
          <p className="text-slate-600">
            Control de stock total, disponible y reservado por producto.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (mostrarFormulario) {
              limpiarFormulario();
            } else {
              setMostrarFormulario(true);
            }
          }}
          className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
        >
          {mostrarFormulario ? "Cerrar formulario" : "Agregar inventario"}
        </button>
      </div>

      {mostrarFormulario && (
        <form
          onSubmit={handleGuardar}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm md:grid-cols-2"
        >
          <select
            name="productoId"
            value={formulario.productoId}
            onChange={handleChange}
            disabled={modoEdicion}
            className="rounded-xl border border-slate-300 p-3 outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
          >
            <option value="">Seleccione producto</option>
            {productos.map((producto) => (
              <option key={producto.id} value={producto.id}>
                {producto.nombre ?? "Producto sin nombre"}
              </option>
            ))}
          </select>

          <select
            name="activo"
            value={String(formulario.activo)}
            onChange={handleChange}
            className="rounded-xl border border-slate-300 p-3 outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="true">Activo</option>
            <option value="false">Inactivo</option>
          </select>

          <input
            type="number"
            name="stockTotal"
            placeholder="Stock total"
            value={formulario.stockTotal}
            onChange={handleChange}
            className="rounded-xl border border-slate-300 p-3 outline-none focus:ring-2 focus:ring-blue-500"
          />

          <input
            type="number"
            name="stockDisponible"
            placeholder="Stock disponible"
            value={formulario.stockDisponible}
            onChange={handleChange}
            className="rounded-xl border border-slate-300 p-3 outline-none focus:ring-2 focus:ring-blue-500"
          />

          <input
            type="number"
            name="stockReservado"
            placeholder="Stock reservado"
            value={formulario.stockReservado}
            onChange={handleChange}
            className="rounded-xl border border-slate-300 p-3 outline-none focus:ring-2 focus:ring-blue-500 md:col-span-2"
          />

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 md:col-span-2">
            <p className="text-sm text-slate-600">
              Validación: disponible + reservado no debe superar el stock total.
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {formulario.stockDisponible} + {formulario.stockReservado} / {formulario.stockTotal}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row md:col-span-2">
            <button
              type="submit"
              disabled={guardando}
              className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {guardando
                ? modoEdicion
                  ? "Actualizando..."
                  : "Guardando..."
                : modoEdicion
                ? "Actualizar inventario"
                : "Guardar inventario"}
            </button>

            <button
              type="button"
              onClick={limpiarFormulario}
              className="rounded-xl bg-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-300"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2">
        <input
          type="text"
          placeholder="Buscar producto..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="rounded-xl border border-slate-300 p-3 outline-none focus:ring-2 focus:ring-blue-500"
        />

        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="rounded-xl border border-slate-300 p-3 outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="todos">Todos los estados</option>
          <option value="activos">Solo activos</option>
          <option value="inactivos">Solo inactivos</option>
        </select>
      </div>

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
        Total mostrados:{" "}
        <span className="font-bold">{inventarioFiltrado.length}</span>
      </div>

      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left text-slate-700">
            <tr>
              <th className="px-4 py-3">Producto</th>
              <th className="px-4 py-3">Stock total</th>
              <th className="px-4 py-3">Disponible</th>
              <th className="px-4 py-3">Reservado</th>
              <th className="px-4 py-3">Estado stock</th>
              <th className="px-4 py-3">Activo</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>

          <tbody>
            {inventarioFiltrado.length > 0 ? (
              inventarioFiltrado.map((item) => (
                <tr key={item.id} className="border-t border-slate-200">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {item.productoNombre ?? "Producto sin nombre"}
                  </td>
                  <td className="px-4 py-3">{numeroSeguro(item.stockTotal)}</td>
                  <td className="px-4 py-3">{numeroSeguro(item.stockDisponible)}</td>
                  <td className="px-4 py-3">{numeroSeguro(item.stockReservado)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getEstadoStockClass(item)}`}>
                      {getEstadoStock(item)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {item.activo !== false ? "Activo" : "Inactivo"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditar(item)}
                        className="rounded-lg bg-amber-500 px-3 py-1 text-white hover:bg-amber-600"
                      >
                        Editar
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEliminar(item.id)}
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
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                  No hay registros de inventario con los filtros actuales.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-4 md:hidden">
        {inventarioFiltrado.length > 0 ? (
          inventarioFiltrado.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">
                    {item.productoNombre ?? "Producto sin nombre"}
                  </h3>
                  <p className="text-sm text-slate-500">Inventario</p>
                </div>

                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getEstadoStockClass(item)}`}>
                  {getEstadoStock(item)}
                </span>
              </div>

              <div className="mt-4 space-y-1 text-sm text-slate-700">
                <p>
                  <strong>Stock total:</strong> {numeroSeguro(item.stockTotal)}
                </p>
                <p>
                  <strong>Disponible:</strong> {numeroSeguro(item.stockDisponible)}
                </p>
                <p>
                  <strong>Reservado:</strong> {numeroSeguro(item.stockReservado)}
                </p>
                <p>
                  <strong>Estado:</strong>{" "}
                  {item.activo !== false ? "Activo" : "Inactivo"}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleEditar(item)}
                  className="rounded-xl bg-amber-500 px-3 py-2 text-white hover:bg-amber-600"
                >
                  Editar
                </button>

                <button
                  type="button"
                  onClick={() => handleEliminar(item.id)}
                  className="rounded-xl bg-red-600 px-3 py-2 text-white hover:bg-red-700"
                >
                  Eliminar
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-slate-500">
            No hay registros de inventario con los filtros actuales.
          </div>
        )}
      </div>
    </div>
  );
}