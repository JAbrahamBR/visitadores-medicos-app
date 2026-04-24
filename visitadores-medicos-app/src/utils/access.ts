export type RolUsuario = "superadmin" | "admin" | "visitador" | "bodeguero";

export type PermisosUsuario = {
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

export function obtenerPermisosPorRol(rol: RolUsuario): PermisosUsuario {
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
      return {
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
  }
}

export function getRolLabel(rol?: string) {
  switch (rol) {
    case "superadmin":
      return "Super Administrador";
    case "admin":
      return "Administrador";
    case "visitador":
      return "Visitador";
    case "bodeguero":
      return "Bodeguero";
    default:
      return "Sin rol";
  }
}