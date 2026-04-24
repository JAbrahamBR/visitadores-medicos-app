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
import { useAuthUser } from "../hooks/useAuthUser";
import "./Visitas.css";

type Medico = {
  id: string;
  nombre?: string;
  activo?: boolean;
  latitud?: number | null;
  longitud?: number | null;
};

type Producto = {
  id: string;
  nombre: string;
  codigo: string;
  categoria: string;
  descripcion?: string;
  precio?: number;
  activo: boolean;
};

type ItemPedidoTemporal = {
  productoId: string;
  productoNombre: string;
  cantidadSolicitada: number;
};

type ResultadoVisita = "completada" | "no_realizada";

type EstadoValidacionUbicacion =
  | "valida"
  | "fuera_de_rango"
  | "sin_gps"
  | "medico_sin_coordenadas"
  | "excepcion_autorizada";

type EstadoVisita = "pendiente" | "en_proceso" | "finalizada";

type Visita = {
  id: string;
  fecha?: string;
  medicoId?: string;
  medicoNombre?: string;
  visitadorId?: string;
  visitadorNombre?: string;
  resultado?: ResultadoVisita;
  comentarios?: string;
  createdAt?: string;
  latitud?: number | null;
  longitud?: number | null;
  ubicacionCapturada?: boolean;
  distanciaMetros?: number | null;
  ubicacionValida?: boolean | null;
  estadoValidacionUbicacion?: EstadoValidacionUbicacion;
  motivoExcepcionUbicacion?: string;
  gpsAccuracy?: number | null;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  checkInLatitud?: number | null;
  checkInLongitud?: number | null;
  checkOutLatitud?: number | null;
  checkOutLongitud?: number | null;
  duracionMinutos?: number | null;
  estadoVisita?: EstadoVisita;
  tienePedido?: boolean;
  itemsPedido?: ItemPedidoTemporal[];
};

const RADIO_VALIDO_METROS = 150;
const GPS_ACCURACY_MAXIMA_METROS = 50;

function getFechaHoy() {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function getResultadoLabel(resultado?: ResultadoVisita) {
  switch (resultado) {
    case "completada":
      return "Completada";
    case "no_realizada":
      return "No realizada";
    default:
      return "Sin dato";
  }
}

function getResultadoBadgeClass(resultado?: ResultadoVisita) {
  switch (resultado) {
    case "completada":
      return "badge badge-success";
    case "no_realizada":
      return "badge badge-danger";
    default:
      return "badge badge-neutral";
  }
}

function getEstadoVisitaBadgeClass(estado?: EstadoVisita) {
  switch (estado) {
    case "finalizada":
      return "badge badge-success";
    case "en_proceso":
      return "badge badge-info";
    case "pendiente":
    default:
      return "badge badge-warning";
  }
}

function getEstadoValidacionLabel(estado?: EstadoValidacionUbicacion) {
  switch (estado) {
    case "valida":
      return "Válida";
    case "fuera_de_rango":
      return "Fuera de rango";
    case "sin_gps":
      return "Sin GPS";
    case "medico_sin_coordenadas":
      return "Médico sin coordenadas";
    case "excepcion_autorizada":
      return "Excepción autorizada";
    default:
      return "Pendiente";
  }
}

function getEstadoValidacionClass(estado?: EstadoValidacionUbicacion) {
  switch (estado) {
    case "valida":
      return "badge badge-success";
    case "excepcion_autorizada":
      return "badge badge-warning";
    case "fuera_de_rango":
      return "badge badge-danger";
    case "sin_gps":
    case "medico_sin_coordenadas":
    default:
      return "badge badge-neutral";
  }
}

function calcularDistanciaMetros(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const toRad = (valor: number) => (valor * Math.PI) / 180;
  const R = 6371000;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

function calcularDuracionMinutos(inicio: string, fin: string) {
  const inicioDate = new Date(inicio).getTime();
  const finDate = new Date(fin).getTime();
  return Math.max(0, Math.round((finDate - inicioDate) / 60000));
}

function obtenerEstadoValidacionUbicacion(params: {
  medicoSeleccionado?: Medico;
  latitud: number | null;
  longitud: number | null;
  ubicacionCapturada: boolean;
  distanciaActualMetros: number | null;
  radioValido: number;
  motivoExcepcionUbicacion: string;
}): EstadoValidacionUbicacion {
  const {
    medicoSeleccionado,
    latitud,
    longitud,
    ubicacionCapturada,
    distanciaActualMetros,
    radioValido,
    motivoExcepcionUbicacion,
  } = params;

  if (!ubicacionCapturada || latitud == null || longitud == null) {
    return "sin_gps";
  }

  if (
    !medicoSeleccionado ||
    medicoSeleccionado.latitud == null ||
    medicoSeleccionado.longitud == null
  ) {
    return "medico_sin_coordenadas";
  }

  if (distanciaActualMetros == null) {
    return "sin_gps";
  }

  if (distanciaActualMetros <= radioValido) {
    return "valida";
  }

  if (motivoExcepcionUbicacion.trim()) {
    return "excepcion_autorizada";
  }

  return "fuera_de_rango";
}

export default function Visitas() {
  const { userData, loading: loadingUser } = useAuthUser();

  const [medicos, setMedicos] = useState<Medico[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [visitas, setVisitas] = useState<Visita[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [capturandoUbicacion, setCapturandoUbicacion] = useState(false);

  const [fecha, setFecha] = useState(getFechaHoy());
  const [medicoId, setMedicoId] = useState("");
  const [resultado, setResultado] = useState<ResultadoVisita>("completada");
  const [comentarios, setComentarios] = useState("");

  const [latitud, setLatitud] = useState<number | null>(null);
  const [longitud, setLongitud] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [ubicacionCapturada, setUbicacionCapturada] = useState(false);

  const [motivoExcepcionUbicacion, setMotivoExcepcionUbicacion] = useState("");

  const [tienePedido, setTienePedido] = useState(false);
  const [productoPedidoId, setProductoPedidoId] = useState("");
  const [cantidadPedido, setCantidadPedido] = useState(1);
  const [itemsPedido, setItemsPedido] = useState<ItemPedidoTemporal[]>([]);

  const [modoEdicion, setModoEdicion] = useState(false);
  const [visitaEditandoId, setVisitaEditandoId] = useState<string | null>(null);

  const [filtroFecha, setFiltroFecha] = useState("");
  const [filtroResultado, setFiltroResultado] = useState("todos");
  const [busqueda, setBusqueda] = useState("");

  const esSupervisor =
  userData?.rol === "superadmin" || userData?.rol === "admin";

  const cargarDatos = async () => {
    try {
      const [medicosSnap, visitasSnap, productosSnap] = await Promise.all([
        getDocs(collection(db, "medicos")),
        getDocs(collection(db, "visitas")),
        getDocs(collection(db, "productos")),
      ]);

      const medicosLista: Medico[] = medicosSnap.docs
        .map((item) => ({
          id: item.id,
          ...(item.data() as Omit<Medico, "id">),
        }))
        .filter((medico) => medico.activo === true);

      const visitasLista: Visita[] = visitasSnap.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<Visita, "id">),
      }));

      const productosLista: Producto[] = productosSnap.docs
        .map((item) => ({
          id: item.id,
          ...(item.data() as Omit<Producto, "id">),
        }))
        .filter((producto) => producto.activo === true);

      setMedicos(medicosLista);
      setProductos(productosLista);

      if (esSupervisor) {
        setVisitas(visitasLista);
      } else {
        setVisitas(
          visitasLista.filter((visita) => visita.visitadorId === userData?.id)
        );
      }
    } catch (error) {
      console.error("Error cargando visitas:", error);
      alert("No se pudo cargar la información de visitas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userData) {
      cargarDatos();
    }
  }, [userData]);

  const medicoSeleccionado = useMemo(
    () => medicos.find((m) => m.id === medicoId),
    [medicos, medicoId]
  );

  const distanciaActualMetros = useMemo(() => {
    if (
      !medicoSeleccionado ||
      latitud === null ||
      longitud === null ||
      medicoSeleccionado.latitud == null ||
      medicoSeleccionado.longitud == null
    ) {
      return null;
    }

    return calcularDistanciaMetros(
      latitud,
      longitud,
      medicoSeleccionado.latitud,
      medicoSeleccionado.longitud
    );
  }, [medicoSeleccionado, latitud, longitud]);

  const estadoValidacionUbicacion = useMemo(() => {
    return obtenerEstadoValidacionUbicacion({
      medicoSeleccionado,
      latitud,
      longitud,
      ubicacionCapturada,
      distanciaActualMetros,
      radioValido: RADIO_VALIDO_METROS,
      motivoExcepcionUbicacion,
    });
  }, [
    medicoSeleccionado,
    latitud,
    longitud,
    ubicacionCapturada,
    distanciaActualMetros,
    motivoExcepcionUbicacion,
  ]);

  const ubicacionActualValida = useMemo(() => {
    return (
      estadoValidacionUbicacion === "valida" ||
      estadoValidacionUbicacion === "excepcion_autorizada"
    );
  }, [estadoValidacionUbicacion]);

  const visitasFiltradas = useMemo(() => {
    return visitas.filter((visita) => {
      const coincideFecha = !filtroFecha || visita.fecha === filtroFecha;
      const coincideResultado =
        filtroResultado === "todos" || visita.resultado === filtroResultado;

      const texto = busqueda.toLowerCase().trim();
      const coincideBusqueda =
        !texto ||
        (visita.medicoNombre ?? "").toLowerCase().includes(texto) ||
        (visita.visitadorNombre ?? "").toLowerCase().includes(texto) ||
        (visita.comentarios ?? "").toLowerCase().includes(texto);

      return coincideFecha && coincideResultado && coincideBusqueda;
    });
  }, [visitas, filtroFecha, filtroResultado, busqueda]);

  const limpiarPedido = () => {
    setTienePedido(false);
    setProductoPedidoId("");
    setCantidadPedido(1);
    setItemsPedido([]);
  };

  const limpiarFormulario = () => {
    setFecha(getFechaHoy());
    setMedicoId("");
    setResultado("completada");
    setComentarios("");
    setLatitud(null);
    setLongitud(null);
    setGpsAccuracy(null);
    setUbicacionCapturada(false);
    setMotivoExcepcionUbicacion("");
    limpiarPedido();
    setModoEdicion(false);
    setVisitaEditandoId(null);
  };

  const handleCapturarUbicacion = () => {
    if (!navigator.geolocation) {
      alert("Este navegador no soporta geolocalización.");
      return;
    }

    setCapturandoUbicacion(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitud(position.coords.latitude);
        setLongitud(position.coords.longitude);
        setGpsAccuracy(position.coords.accuracy);
        setUbicacionCapturada(true);
        setCapturandoUbicacion(false);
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

  const handleAgregarProductoPedido = () => {
    if (!productoPedidoId) {
      alert("Seleccione un producto.");
      return;
    }

    if (!cantidadPedido || cantidadPedido <= 0) {
      alert("La cantidad debe ser mayor que cero.");
      return;
    }

    const productoSeleccionado = productos.find((p) => p.id === productoPedidoId);

    if (!productoSeleccionado) {
      alert("Producto no encontrado.");
      return;
    }

    const yaExiste = itemsPedido.some(
      (item) => item.productoId === productoPedidoId
    );

    if (yaExiste) {
      alert("Ese producto ya fue agregado al pedido.");
      return;
    }

    const nuevoItem: ItemPedidoTemporal = {
      productoId: productoSeleccionado.id,
      productoNombre: productoSeleccionado.nombre,
      cantidadSolicitada: cantidadPedido,
    };

    setItemsPedido((prev) => [...prev, nuevoItem]);
    setProductoPedidoId("");
    setCantidadPedido(1);
  };

  const handleEliminarItemPedido = (productoId: string) => {
    setItemsPedido((prev) =>
      prev.filter((item) => item.productoId !== productoId)
    );
  };

  const reservarInventarioPedido = async () => {
    if (!tienePedido || itemsPedido.length === 0) return;

    for (const item of itemsPedido) {
      const inventarioSnap = await getDocs(
        query(collection(db, "inventario"), where("productoId", "==", item.productoId))
      );

      if (inventarioSnap.empty) {
        throw new Error(`El producto ${item.productoNombre} no tiene inventario registrado.`);
      }

      const inventarioDoc = inventarioSnap.docs[0];
      const data = inventarioDoc.data();

      const stockDisponible = Number(data.stockDisponible ?? 0);

      if (item.cantidadSolicitada > stockDisponible) {
        throw new Error(
          `Stock insuficiente para ${item.productoNombre}. Disponible: ${stockDisponible}.`
        );
      }
    }

    for (const item of itemsPedido) {
      const inventarioSnap = await getDocs(
        query(collection(db, "inventario"), where("productoId", "==", item.productoId))
      );

      const inventarioDoc = inventarioSnap.docs[0];
      const data = inventarioDoc.data();

      await updateDoc(doc(db, "inventario", inventarioDoc.id), {
        stockDisponible: Number(data.stockDisponible ?? 0) - item.cantidadSolicitada,
        stockReservado: Number(data.stockReservado ?? 0) + item.cantidadSolicitada,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const liberarInventarioPedidoAnterior = async (visitaAnterior: Visita) => {
    if (!visitaAnterior.tienePedido || !visitaAnterior.itemsPedido?.length) return;

    for (const item of visitaAnterior.itemsPedido) {
      const inventarioSnap = await getDocs(
        query(collection(db, "inventario"), where("productoId", "==", item.productoId))
      );

      if (inventarioSnap.empty) continue;

      const inventarioDoc = inventarioSnap.docs[0];
      const data = inventarioDoc.data();

      await updateDoc(doc(db, "inventario", inventarioDoc.id), {
        stockDisponible: Number(data.stockDisponible ?? 0) + item.cantidadSolicitada,
        stockReservado: Math.max(
          0,
          Number(data.stockReservado ?? 0) - item.cantidadSolicitada
        ),
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fecha) {
      alert("Debe seleccionar una fecha.");
      return;
    }

    if (!medicoSeleccionado) {
      alert("Debe seleccionar un médico.");
      return;
    }

    if (!userData?.id || !userData?.nombre) {
      alert("No se pudo identificar el usuario autenticado.");
      return;
    }

    if (!ubicacionCapturada) {
      alert("Debe capturar la ubicación antes de guardar la visita.");
      return;
    }

    if (
      medicoSeleccionado.latitud == null ||
      medicoSeleccionado.longitud == null
    ) {
      alert("El médico seleccionado no tiene coordenadas registradas.");
      return;
    }

    if (
      gpsAccuracy !== null &&
      gpsAccuracy > GPS_ACCURACY_MAXIMA_METROS &&
      !motivoExcepcionUbicacion.trim()
    ) {
      alert(
        `La precisión del GPS es baja (${Math.round(
          gpsAccuracy
        )} m). Capture nuevamente o registre un motivo de excepción.`
      );
      return;
    }

    if (
      estadoValidacionUbicacion === "fuera_de_rango" &&
      !motivoExcepcionUbicacion.trim()
    ) {
      alert(
        "La visita está fuera del rango permitido. Debe ingresar un motivo de excepción."
      );
      return;
    }

    if (tienePedido && itemsPedido.length === 0) {
      alert("Marcó que hay pedido, pero no ha agregado productos.");
      return;
    }

    setGuardando(true);

    try {
      const visitaAnterior =
        modoEdicion && visitaEditandoId
          ? visitas.find((v) => v.id === visitaEditandoId)
          : undefined;

      if (modoEdicion && visitaAnterior) {
        await liberarInventarioPedidoAnterior(visitaAnterior);
      }

      await reservarInventarioPedido();

      const estadoVisitaActual =
        modoEdicion && visitaAnterior?.estadoVisita
          ? visitaAnterior.estadoVisita
          : ("pendiente" as EstadoVisita);

      const datosVisita = {
        fecha,
        medicoId,
        medicoNombre: medicoSeleccionado.nombre ?? "Sin nombre",
        visitadorId: userData.id,
        visitadorNombre: userData.nombre,
        resultado,
        comentarios: comentarios.trim(),
        createdAt: new Date().toISOString(),
        latitud: latitud ?? null,
        longitud: longitud ?? null,
        gpsAccuracy: gpsAccuracy ?? null,
        ubicacionCapturada,
        distanciaMetros: distanciaActualMetros,
        ubicacionValida: ubicacionActualValida,
        estadoValidacionUbicacion,
        motivoExcepcionUbicacion: motivoExcepcionUbicacion.trim(),
        estadoVisita: estadoVisitaActual,
        tienePedido,
        itemsPedido: tienePedido ? itemsPedido : [],
      };

      if (modoEdicion && visitaEditandoId) {
        await updateDoc(doc(db, "visitas", visitaEditandoId), datosVisita);
      } else {
        await addDoc(collection(db, "visitas"), datosVisita);
      }

      limpiarFormulario();
      await cargarDatos();
      alert("Visita guardada correctamente.");
    } catch (error) {
      console.error("Error guardando visita:", error);
      alert(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la visita."
      );
    } finally {
      setGuardando(false);
    }
  };

  const handleEditar = (visita: Visita) => {
    setFecha(visita.fecha ?? getFechaHoy());
    setMedicoId(visita.medicoId ?? "");
    setResultado(visita.resultado ?? "completada");
    setComentarios(visita.comentarios ?? "");
    setLatitud(visita.latitud ?? null);
    setLongitud(visita.longitud ?? null);
    setGpsAccuracy(visita.gpsAccuracy ?? null);
    setUbicacionCapturada(visita.ubicacionCapturada ?? false);
    setMotivoExcepcionUbicacion(visita.motivoExcepcionUbicacion ?? "");
    setTienePedido(visita.tienePedido ?? false);
    setItemsPedido(visita.itemsPedido ?? []);
    setProductoPedidoId("");
    setCantidadPedido(1);
    setModoEdicion(true);
    setVisitaEditandoId(visita.id);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEliminar = async (id: string) => {
    const confirmar = window.confirm("¿Desea eliminar esta visita?");
    if (!confirmar) return;

    try {
      const visitaAEliminar = visitas.find((v) => v.id === id);

      if (visitaAEliminar) {
        await liberarInventarioPedidoAnterior(visitaAEliminar);
      }

      await deleteDoc(doc(db, "visitas", id));

      if (visitaEditandoId === id) {
        limpiarFormulario();
      }

      await cargarDatos();
    } catch (error) {
      console.error("Error eliminando visita:", error);
      alert("No se pudo eliminar la visita.");
    }
  };

  const handleCheckIn = async (visitaId: string) => {
    if (!navigator.geolocation) {
      alert("Este navegador no soporta geolocalización.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          await updateDoc(doc(db, "visitas", visitaId), {
            checkInAt: new Date().toISOString(),
            checkInLatitud: position.coords.latitude,
            checkInLongitud: position.coords.longitude,
            estadoVisita: "en_proceso",
          });

          await cargarDatos();
        } catch (error) {
          console.error("Error en check-in:", error);
          alert("No se pudo realizar el check-in.");
        }
      },
      (error) => {
        console.error(error);
        alert("No se pudo obtener la ubicación para check-in.");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const handleCheckOut = async (visita: Visita) => {
    if (!navigator.geolocation) {
      alert("Este navegador no soporta geolocalización.");
      return;
    }

    if (!visita.checkInAt) {
      alert("La visita no tiene check-in registrado.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const checkOutAt = new Date().toISOString();

          await updateDoc(doc(db, "visitas", visita.id), {
            checkOutAt,
            checkOutLatitud: position.coords.latitude,
            checkOutLongitud: position.coords.longitude,
            duracionMinutos: calcularDuracionMinutos(
              visita.checkInAt!,
              checkOutAt
            ),
            estadoVisita: "finalizada",
          });

          await cargarDatos();
        } catch (error) {
          console.error("Error en check-out:", error);
          alert("No se pudo realizar el check-out.");
        }
      },
      (error) => {
        console.error(error);
        alert("No se pudo obtener la ubicación para check-out.");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  if (loading || loadingUser) {
    return <div className="visitas-loading">Cargando visitas...</div>;
  }

  if (!userData) {
    return (
      <div className="visitas-user-error">
        <h1 className="visitas-user-error-title">Usuario no encontrado</h1>
        <p className="visitas-user-error-text">
          No se pudo cargar la información del usuario autenticado.
        </p>
      </div>
    );
  }

  return (
    <div className="visitas-page">
      <div className="visitas-header">
        <h1 className="visitas-title">Visitas</h1>
        <p className="visitas-subtitle">
          Registro, seguimiento y validación geográfica de visitas médicas.
        </p>
      </div>

      {!esSupervisor && (
        <form onSubmit={handleGuardar} className="visitas-card">
          <h2 className="visitas-form-title">
            {modoEdicion ? "Editar visita" : "Registrar visita"}
          </h2>

          <div className="visitas-grid-two">
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="visitas-input"
            />

            <select
              value={medicoId}
              onChange={(e) => setMedicoId(e.target.value)}
              className="visitas-input"
            >
              <option value="">Seleccione médico</option>
              {medicos.map((medico) => (
                <option key={medico.id} value={medico.id}>
                  {medico.nombre ?? "Sin nombre"}
                </option>
              ))}
            </select>
          </div>

          <select
            value={resultado}
            onChange={(e) => setResultado(e.target.value as ResultadoVisita)}
            className="visitas-input"
          >
            <option value="completada">Completada</option>
            <option value="no_realizada">No realizada</option>
          </select>

          <textarea
            placeholder="Comentarios"
            value={comentarios}
            onChange={(e) => setComentarios(e.target.value)}
            className="visitas-textarea"
          />

          <div className="visitas-section">
            <div className="visitas-checkbox-row">
              <input
                id="tienePedido"
                type="checkbox"
                checked={tienePedido}
                onChange={(e) => {
                  setTienePedido(e.target.checked);
                  if (!e.target.checked) {
                    limpiarPedido();
                  } else {
                    setTienePedido(true);
                  }
                }}
                className="visitas-checkbox"
              />
              <label htmlFor="tienePedido" className="visitas-section-title">
                ¿El médico solicitó productos?
              </label>
            </div>

            {tienePedido && (
              <div className="visitas-order-wrap">
                <p className="visitas-section-text">
                  Agregue los productos solicitados durante la visita.
                </p>

                <div className="visitas-grid-three">
                  <select
                    value={productoPedidoId}
                    onChange={(e) => setProductoPedidoId(e.target.value)}
                    className="visitas-input"
                  >
                    <option value="">Seleccione producto</option>
                    {productos.map((producto) => (
                      <option key={producto.id} value={producto.id}>
                        {producto.nombre} ({producto.codigo})
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min={1}
                    value={cantidadPedido}
                    onChange={(e) => setCantidadPedido(Number(e.target.value))}
                    className="visitas-input"
                    placeholder="Cantidad"
                  />

                  <button
                    type="button"
                    onClick={handleAgregarProductoPedido}
                    className="visitas-button visitas-button-indigo"
                  >
                    Agregar producto
                  </button>
                </div>

                <div className="visitas-table-wrap">
                  <table className="visitas-table">
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th>Cantidad</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {itemsPedido.length > 0 ? (
                        itemsPedido.map((item) => (
                          <tr key={item.productoId}>
                            <td>{item.productoNombre}</td>
                            <td>{item.cantidadSolicitada}</td>
                            <td>
                              <button
                                type="button"
                                onClick={() =>
                                  handleEliminarItemPedido(item.productoId)
                                }
                                className="visitas-button visitas-button-sm visitas-button-danger"
                              >
                                Quitar
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="visitas-empty-cell">
                            No hay productos agregados al pedido.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="visitas-section">
            <div className="visitas-section-head">
              <div>
                <h3 className="visitas-section-title">Ubicación GPS</h3>
                <p className="visitas-section-text">
                  Capture su ubicación actual antes de guardar la visita.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCapturarUbicacion}
                disabled={capturandoUbicacion}
                className="visitas-button visitas-button-success"
              >
                {capturandoUbicacion ? "Capturando..." : "Capturar ubicación"}
              </button>
            </div>

            <div className="visitas-metrics-grid">
              <div className="visitas-metric-card">
                <p className="visitas-metric-label">Latitud</p>
                <p className="visitas-metric-value">
                  {latitud !== null ? latitud : "No capturada"}
                </p>
              </div>

              <div className="visitas-metric-card">
                <p className="visitas-metric-label">Longitud</p>
                <p className="visitas-metric-value">
                  {longitud !== null ? longitud : "No capturada"}
                </p>
              </div>

              <div className="visitas-metric-card">
                <p className="visitas-metric-label">Precisión GPS</p>
                <p className="visitas-metric-value">
                  {gpsAccuracy !== null
                    ? `${Math.round(gpsAccuracy)} m`
                    : "No disponible"}
                </p>
              </div>

              <div className="visitas-metric-card">
                <p className="visitas-metric-label">Estado GPS</p>
                <p className="visitas-metric-value">
                  {ubicacionCapturada ? "Ubicación capturada" : "Pendiente"}
                </p>
              </div>
            </div>

            <div className="visitas-grid-two">
              <div className="visitas-metric-card">
                <p className="visitas-metric-label">Distancia al médico</p>
                <p className="visitas-metric-value">
                  {distanciaActualMetros !== null
                    ? `${distanciaActualMetros} metros`
                    : "No calculada"}
                </p>
              </div>

              <div className="visitas-metric-card">
                <p className="visitas-metric-label">Validación</p>
                <p className="visitas-metric-value">
                  <span
                    className={getEstadoValidacionClass(
                      estadoValidacionUbicacion
                    )}
                  >
                    {getEstadoValidacionLabel(estadoValidacionUbicacion)}
                  </span>
                </p>
              </div>
            </div>

            {gpsAccuracy !== null &&
              gpsAccuracy > GPS_ACCURACY_MAXIMA_METROS && (
                <div className="visitas-alert visitas-alert-warning">
                  La precisión del GPS es baja ({Math.round(gpsAccuracy)} m).
                  Puede volver a capturar la ubicación o registrar una
                  excepción.
                </div>
              )}

            {estadoValidacionUbicacion === "fuera_de_rango" && (
              <div className="visitas-alert-box visitas-alert-warning">
                <p className="visitas-alert-title">
                  La visita está fuera del rango permitido.
                </p>
                <textarea
                  placeholder="Ingrese motivo de excepción para permitir el registro"
                  value={motivoExcepcionUbicacion}
                  onChange={(e) => setMotivoExcepcionUbicacion(e.target.value)}
                  className="visitas-textarea visits-textarea-sm"
                />
              </div>
            )}

            {gpsAccuracy !== null &&
              gpsAccuracy > GPS_ACCURACY_MAXIMA_METROS &&
              !motivoExcepcionUbicacion.trim() && (
                <div className="visitas-alert-box visitas-alert-warning">
                  <p className="visitas-alert-title">
                    Si decide continuar con esta precisión, documente el motivo.
                  </p>
                  <textarea
                    placeholder="Motivo de excepción por precisión baja del GPS"
                    value={motivoExcepcionUbicacion}
                    onChange={(e) => setMotivoExcepcionUbicacion(e.target.value)}
                    className="visitas-textarea visits-textarea-sm"
                  />
                </div>
              )}
          </div>

          <div className="visitas-actions">
            <button
              type="submit"
              disabled={guardando}
              className="visitas-button visitas-button-primary"
            >
              {guardando
                ? modoEdicion
                  ? "Actualizando..."
                  : "Guardando..."
                : modoEdicion
                ? "Actualizar visita"
                : "Guardar visita"}
            </button>

            <button
              type="button"
              onClick={limpiarFormulario}
              className="visitas-button visitas-button-light"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {esSupervisor && (
        <div className="visitas-supervisor-box">
          Como supervisor, puede consultar todas las visitas y validar si se
          realizaron dentro del radio permitido.
        </div>
      )}

      <div className="visitas-filters">
        <input
          type="date"
          value={filtroFecha}
          onChange={(e) => setFiltroFecha(e.target.value)}
          className="visitas-input"
        />

        <select
          value={filtroResultado}
          onChange={(e) => setFiltroResultado(e.target.value)}
          className="visitas-input"
        >
          <option value="todos">Todos los resultados</option>
          <option value="completada">Completada</option>
          <option value="no_realizada">No realizada</option>
        </select>

        <input
          type="text"
          placeholder="Buscar por médico, visitador o comentario"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="visitas-input"
        />
      </div>

      <div className="visitas-summary">
        Total mostradas: <span>{visitasFiltradas.length}</span>
      </div>

      <div className="visitas-table-wrap">
        <table className="visitas-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Médico</th>
              <th>Visitador</th>
              <th>Resultado</th>
              <th>Pedido</th>
              <th>Ubicación</th>
              <th>Validación GPS</th>
              <th>Estado visita</th>
              <th>Duración</th>
              <th>Comentarios</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visitasFiltradas.length > 0 ? (
              visitasFiltradas.map((visita) => (
                <tr key={visita.id}>
                  <td>{visita.fecha ?? "-"}</td>
                  <td>{visita.medicoNombre ?? "-"}</td>
                  <td>{visita.visitadorNombre ?? "-"}</td>
                  <td>
                    <span className={getResultadoBadgeClass(visita.resultado)}>
                      {getResultadoLabel(visita.resultado)}
                    </span>
                  </td>
                  <td>
                    {visita.tienePedido ? (
                      <div className="visitas-order-cell">
                        <span className="badge badge-info">
                          {visita.itemsPedido?.length ?? 0} producto(s)
                        </span>
                        {visita.itemsPedido && visita.itemsPedido.length > 0 && (
                          <ul className="visitas-order-list">
                            {visita.itemsPedido.map((item) => (
                              <li key={`${visita.id}-${item.productoId}`}>
                                {item.productoNombre} x {item.cantidadSolicitada}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ) : (
                      <span className="badge badge-neutral">Sin pedido</span>
                    )}
                  </td>
                  <td>
                    <div className="visitas-mini-info">
                      <div>
                        Distancia:{" "}
                        <strong>
                          {visita.distanciaMetros != null
                            ? `${visita.distanciaMetros} m`
                            : "-"}
                        </strong>
                      </div>
                      <div>
                        Precisión:{" "}
                        <strong>
                          {visita.gpsAccuracy != null
                            ? `${Math.round(visita.gpsAccuracy)} m`
                            : "-"}
                        </strong>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="visitas-validation-cell">
                      <span
                        className={getEstadoValidacionClass(
                          visita.estadoValidacionUbicacion
                        )}
                      >
                        {getEstadoValidacionLabel(
                          visita.estadoValidacionUbicacion
                        )}
                      </span>

                      {visita.motivoExcepcionUbicacion && (
                        <p className="visitas-exception-text">
                          {visita.motivoExcepcionUbicacion}
                        </p>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className={getEstadoVisitaBadgeClass(visita.estadoVisita)}>
                      {visita.estadoVisita ?? "pendiente"}
                    </span>
                  </td>
                  <td>
                    {visita.duracionMinutos != null
                      ? `${visita.duracionMinutos} min`
                      : "-"}
                  </td>
                  <td>
                    <div className="visitas-comments-cell">
                      {visita.comentarios?.trim() || "-"}
                    </div>
                  </td>
                  <td>
                    <div className="visitas-row-actions">
                      {!esSupervisor && !visita.checkInAt && (
                        <button
                          onClick={() => handleCheckIn(visita.id)}
                          className="visitas-button visitas-button-sm visitas-button-primary"
                        >
                          Check-in
                        </button>
                      )}

                      {!esSupervisor &&
                        visita.checkInAt &&
                        !visita.checkOutAt && (
                          <button
                            onClick={() => handleCheckOut(visita)}
                            className="visitas-button visitas-button-sm visitas-button-success"
                          >
                            Check-out
                          </button>
                        )}

                      {!esSupervisor && (
                        <>
                          <button
                            onClick={() => handleEditar(visita)}
                            className="visitas-button visitas-button-sm visitas-button-warning"
                          >
                            Editar
                          </button>

                          <button
                            onClick={() => handleEliminar(visita.id)}
                            className="visitas-button visitas-button-sm visitas-button-danger"
                          >
                            Eliminar
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={11} className="visitas-empty-cell">
                  No hay visitas registradas con los filtros actuales.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}