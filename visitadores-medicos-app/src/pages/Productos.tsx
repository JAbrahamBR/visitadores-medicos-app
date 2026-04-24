import { useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";

type Producto = {
  id: string;
  nombre: string;
  codigo: string;
  categoria: string;
  descripcion?: string;
  precio?: number;
  activo: boolean;
  createdAt?: string;
};

type FormProducto = Omit<Producto, "id" | "createdAt">;

const initialForm: FormProducto = {
  nombre: "",
  codigo: "",
  categoria: "",
  descripcion: "",
  precio: 0,
  activo: true,
};

export default function Productos() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState<FormProducto>(initialForm);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");

  const cargarProductos = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "productos"));
      const lista: Producto[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Producto, "id">),
      }));
      setProductos(lista);
    } catch (e) {
      console.error(e);
      alert("Error cargando productos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarProductos();
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    if (name === "precio") {
      setForm((prev) => ({ ...prev, precio: Number(value) }));
      return;
    }

    if (name === "activo") {
      setForm((prev) => ({ ...prev, activo: value === "true" }));
      return;
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const limpiar = () => {
    setForm(initialForm);
    setEditandoId(null);
  };

  const validar = () => {
    if (!form.nombre.trim()) {
      alert("Nombre requerido");
      return false;
    }

    if (!form.codigo.trim()) {
      alert("Código requerido");
      return false;
    }

    if (!form.categoria.trim()) {
      alert("Categoría requerida");
      return false;
    }

    return true;
  };

  const codigoExiste = async (codigo: string) => {
    const q = query(collection(db, "productos"), where("codigo", "==", codigo));
    const snap = await getDocs(q);

    if (editandoId) {
      return snap.docs.some((d) => d.id !== editandoId);
    }

    return !snap.empty;
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validar()) return;

    setGuardando(true);

    try {
      const existe = await codigoExiste(form.codigo);

      if (existe) {
        alert("Ya existe un producto con ese código");
        setGuardando(false);
        return;
      }

      if (editandoId) {
        await updateDoc(doc(db, "productos", editandoId), form);
      } else {
        await addDoc(collection(db, "productos"), {
          ...form,
          createdAt: new Date().toISOString(),
        });
      }

      limpiar();
      await cargarProductos();
    } catch (e) {
      console.error(e);
      alert("Error guardando producto");
    } finally {
      setGuardando(false);
    }
  };

  const handleEditar = (p: Producto) => {
    setForm({
      nombre: p.nombre,
      codigo: p.codigo,
      categoria: p.categoria,
      descripcion: p.descripcion || "",
      precio: p.precio || 0,
      activo: p.activo,
    });

    setEditandoId(p.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEliminar = async (id: string) => {
    if (!confirm("¿Eliminar producto?")) return;

    try {
      await deleteDoc(doc(db, "productos", id));
      await cargarProductos();
    } catch (e) {
      console.error(e);
      alert("Error eliminando producto");
    }
  };

  const filtrados = useMemo(() => {
    return productos.filter((p) => {
      const texto = `${p.nombre} ${p.codigo} ${p.categoria}`.toLowerCase();
      return texto.includes(busqueda.toLowerCase());
    });
  }, [productos, busqueda]);

  if (loading) {
    return (
      <div className="p-4 sm:p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <p className="text-slate-600">Cargando productos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Productos
          </h1>
          <p className="text-slate-500">
            Gestión de productos registrados en el sistema
          </p>
        </div>
      </div>

      <form
        onSubmit={handleGuardar}
        className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-6 space-y-4"
      >
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {editandoId ? "Editar producto" : "Nuevo producto"}
          </h2>
          <p className="text-sm text-slate-500">
            Complete la información requerida del producto.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            name="nombre"
            value={form.nombre}
            onChange={handleChange}
            placeholder="Nombre"
            className="w-full border border-slate-300 p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
          />

          <input
            name="codigo"
            value={form.codigo}
            onChange={handleChange}
            placeholder="Código"
            className="w-full border border-slate-300 p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
          />

          <input
            name="categoria"
            value={form.categoria}
            onChange={handleChange}
            placeholder="Categoría"
            className="w-full border border-slate-300 p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
          />

          <input
            type="number"
            name="precio"
            value={form.precio}
            onChange={handleChange}
            placeholder="Precio"
            className="w-full border border-slate-300 p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <textarea
          name="descripcion"
          value={form.descripcion}
          onChange={handleChange}
          placeholder="Descripción"
          className="w-full border border-slate-300 p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 min-h-[90px]"
        />

        <select
          name="activo"
          value={String(form.activo)}
          onChange={handleChange}
          className="w-full sm:w-64 border border-slate-300 p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="true">Activo</option>
          <option value="false">Inactivo</option>
        </select>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="submit"
            disabled={guardando}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-5 py-2.5 rounded-xl font-medium"
          >
            {guardando ? "Guardando..." : editandoId ? "Actualizar" : "Guardar"}
          </button>

          <button
            type="button"
            onClick={limpiar}
            className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-5 py-2.5 rounded-xl font-medium"
          >
            Limpiar
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, código o categoría..."
          className="w-full border border-slate-300 p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="hidden md:block bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="p-4 text-left">Nombre</th>
              <th className="p-4 text-left">Código</th>
              <th className="p-4 text-left">Categoría</th>
              <th className="p-4 text-left">Precio</th>
              <th className="p-4 text-left">Estado</th>
              <th className="p-4 text-left">Acciones</th>
            </tr>
          </thead>

          <tbody>
            {filtrados.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-500">
                  No se encontraron productos.
                </td>
              </tr>
            ) : (
              filtrados.map((p) => (
                <tr key={p.id} className="border-t border-slate-200">
                  <td className="p-4 font-medium text-slate-900">{p.nombre}</td>
                  <td className="p-4">{p.codigo}</td>
                  <td className="p-4">{p.categoria}</td>
                  <td className="p-4">Q {Number(p.precio || 0).toFixed(2)}</td>
                  <td className="p-4">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        p.activo
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {p.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEditar(p)}
                        className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg"
                      >
                        Editar
                      </button>

                      <button
                        onClick={() => handleEliminar(p.id)}
                        className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="md:hidden space-y-4">
        {filtrados.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center text-slate-500">
            No se encontraron productos.
          </div>
        ) : (
          filtrados.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">{p.nombre}</h3>
                  <p className="text-sm text-slate-500">{p.codigo}</p>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    p.activo
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {p.activo ? "Activo" : "Inactivo"}
                </span>
              </div>

              <div className="text-sm text-slate-700 space-y-1">
                <p>
                  <strong>Categoría:</strong> {p.categoria}
                </p>
                <p>
                  <strong>Precio:</strong> Q {Number(p.precio || 0).toFixed(2)}
                </p>
                {p.descripcion && (
                  <p>
                    <strong>Descripción:</strong> {p.descripcion}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  onClick={() => handleEditar(p)}
                  className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-2 rounded-xl"
                >
                  Editar
                </button>

                <button
                  onClick={() => handleEliminar(p.id)}
                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-xl"
                >
                  Eliminar
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}