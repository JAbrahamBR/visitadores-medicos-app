import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import PrivateRoute from "./components/PrivateRoute";
import ProtectedRoute from "./components/ProtectedRoute";
import Medicos from "./pages/Medicos";
import Rutas from "./pages/Rutas";
import Visitas from "./pages/Visitas";
import Productos from "./pages/Productos";
import Inventario from "./pages/Inventario";
import Usuarios from "./pages/Usuarios";
import MainLayout from "./layouts/MainLayout";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />

        <Route
          element={
            <PrivateRoute>
              <MainLayout />
            </PrivateRoute>
          }
        >
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute permission="dashboard">
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/medicos"
            element={
              <ProtectedRoute permission="medicos">
                <Medicos />
              </ProtectedRoute>
            }
          />

          <Route
            path="/rutas"
            element={
              <ProtectedRoute permission="rutas">
                <Rutas />
              </ProtectedRoute>
            }
          />

          <Route
            path="/visitas"
            element={
              <ProtectedRoute permission="visitas">
                <Visitas />
              </ProtectedRoute>
            }
          />

          <Route
            path="/productos"
            element={
              <ProtectedRoute permission="productos">
                <Productos />
              </ProtectedRoute>
            }
          />

          <Route
            path="/inventario"
            element={
              <ProtectedRoute permission="inventario">
                <Inventario />
              </ProtectedRoute>
            }
          />

          <Route
            path="/usuarios"
            element={
              <ProtectedRoute permission="usuarios">
                <Usuarios />
              </ProtectedRoute>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;