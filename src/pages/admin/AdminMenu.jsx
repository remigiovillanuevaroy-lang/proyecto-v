
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { useAuth } from '../../auth/AuthContext';
import { apiFetch } from '../../lib/api';

const API_URL = 'http://127.0.0.1:8000/api/platos';

const FORMULARIO_VACIO = {
  nombre: '',
  categoria: 'platos',
  precio: '',
  descripcion: ''
};

const AdminMenuRow = React.memo(function AdminMenuRow({
  item,
  onToggle,
  onEdit,
  onVisibilityToggle,
  canEdit,
  canMarkAvailability
}) {
  return (
    <tr>
      <td>
        <strong>{item.nombre}</strong>
        <br />
        <small style={{ color: 'var(--text-muted)' }}>
          {item.descripcion?.slice(0, 40) || 'Sin descripción'}
          {item.descripcion?.length > 40 ? '...' : ''}
        </small>
      </td>

      <td>
        <span style={{
          textTransform: 'capitalize',
          fontSize: '11px',
          background: '#25252b',
          padding: '3px 8px',
          borderRadius: '4px'
        }}>
          {item.categoria}
        </span>
      </td>

      <td style={{
        color: 'var(--gold-secondary)',
        fontWeight: 'bold'
      }}>
        S/ {Number(item.precio).toFixed(2)}
      </td>

      <td>
        {canEdit || (canMarkAvailability && item.disponible) ? (
          <button
            type="button"
            onClick={() => onToggle(item)}
            style={{
              background: item.disponible
                ? 'rgba(72,187,120,0.15)'
                : 'rgba(229,62,62,0.15)',
              color: item.disponible ? '#48bb78' : '#f56565',
              border: 'none',
              padding: '3px 8px',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '11px'
            }}
          >
            {canEdit
              ? item.disponible ? '● Activo' : '○ Agotado'
              : 'Marcar agotado'}
          </button>
        ) : (
          <span style={{ color: item.disponible ? '#48bb78' : '#f56565', fontSize: '11px' }}>
            {item.disponible ? '● Activo' : '○ Agotado'}
          </span>
        )}
      </td>

      <td>
        {canEdit && (
          <>
            <button
              type="button"
              onClick={() => onEdit(item)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--gold-light)',
                cursor: 'pointer',
                fontSize: '12px',
                marginRight: '8px'
              }}
              title="Editar producto"
            >
              ✎ Editar
            </button>

            <button
              type="button"
              onClick={() => onVisibilityToggle(item)}
              style={{
                background: 'transparent',
                border: 'none',
                color: item.activo ? '#f6ad55' : '#48bb78',
                cursor: 'pointer',
                fontSize: '12px'
              }}
              title={item.activo ? 'Ocultar del catálogo' : 'Mostrar en catálogo'}
            >
              {item.activo ? '◉ Ocultar' : '○ Mostrar'}
            </button>
          </>
        )}
      </td>
    </tr>
  );
});

export default function AdminMenu() {
  const { can, canSpecial } = useAuth();
  const canEdit = can('catalogo_menu', 'edit');
  const canCreate = can('catalogo_menu', 'create');
  const canMarkDishes = canSpecial('catalogo.marcar_agotado.platos');
  const canMarkDrinks = canSpecial('catalogo.marcar_agotado.bebidas');
  const [items, setItems] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('todas');

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const [nuevoPlato, setNuevoPlato] = useState(FORMULARIO_VACIO);
  const [platoEditando, setPlatoEditando] = useState(null);

  // Obtener productos desde Laravel
  const cargarProductos = useCallback(async () => {
    try {
      setCargando(true);
      setError('');

      const respuesta = await apiFetch(API_URL);

      if (!respuesta.ok) {
        throw new Error('No se pudieron cargar los productos.');
      }

      const datos = await respuesta.json();
      setItems(datos);
    } catch (err) {
      console.error('Error al cargar productos:', err);
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarProductos();
  }, [cargarProductos]);

  // Registrar un producto
  const handleAgregar = useCallback(async (e) => {
    e.preventDefault();

    try {
      setGuardando(true);
      setError('');
      setMensaje('');

      const datos = {
        categoria_id: nuevoPlato.categoria === 'platos' ? 1 : 2,
        nombre: nuevoPlato.nombre.trim(),
        categoria: nuevoPlato.categoria,
        tipo: nuevoPlato.categoria === 'platos' ? 'comedor' : 'bebida',
        precio: Number(nuevoPlato.precio),
        descripcion: nuevoPlato.descripcion.trim() || null,
        disponible: true,
        activo: true
      };

      const respuesta = await apiFetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(datos)
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.message ||
          Object.values(resultado.errors || {}).flat().join(' ') ||
          'No se pudo registrar el producto.'
        );
      }

      setItems((anteriores) => [resultado, ...anteriores]);
      setNuevoPlato({ ...FORMULARIO_VACIO });
      setMensaje('Producto registrado correctamente.');
    } catch (err) {
      console.error('Error al registrar producto:', err);
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }, [nuevoPlato]);

  // Abrir formulario de edición
  const iniciarEdicion = useCallback((item) => {
    setPlatoEditando({
      id: item.id,
      nombre: item.nombre,
      categoria: item.categoria,
      precio: String(item.precio),
      descripcion: item.descripcion || ''
    });

    setError('');
    setMensaje('');
  }, []);

  // Cancelar edición
  const cancelarEdicion = useCallback(() => {
    setPlatoEditando(null);
  }, []);

  // Guardar modificaciones en Laravel
  const guardarEdicion = useCallback(async (e) => {
    e.preventDefault();

    if (!platoEditando) return;

    try {
      setGuardando(true);
      setError('');
      setMensaje('');

      const datos = {
        categoria_id: platoEditando.categoria === 'platos' ? 1 : 2,
        nombre: platoEditando.nombre.trim(),
        categoria: platoEditando.categoria,
        tipo: platoEditando.categoria === 'platos' ? 'comedor' : 'bebida',
        precio: Number(platoEditando.precio),
        descripcion: platoEditando.descripcion.trim() || null
      };

      const respuesta = await apiFetch(`${API_URL}/${platoEditando.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(datos)
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.message ||
          Object.values(resultado.errors || {}).flat().join(' ') ||
          'No se pudo actualizar el producto.'
        );
      }

      setItems((anteriores) =>
        anteriores.map((it) =>
          it.id === resultado.id ? resultado : it
        )
      );

      setPlatoEditando(null);
      setMensaje('Producto actualizado correctamente.');
    } catch (err) {
      console.error('Error al editar producto:', err);
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }, [platoEditando]);

  // Cambiar disponibilidad
  const alternarDisponibilidad = useCallback(async (item) => {
    try {
      setError('');
      setMensaje('');

      const puedeEditarCatalogo = can('catalogo_menu', 'edit');
      const respuesta = await apiFetch(
        puedeEditarCatalogo
          ? `${API_URL}/${item.id}`
          : `${API_URL}/${item.id}/disponibilidad`,
        {
          method: puedeEditarCatalogo ? 'PATCH' : 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            disponible: puedeEditarCatalogo ? !item.disponible : false
          })
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.message || 'No se pudo actualizar el producto.'
        );
      }

      setItems((anteriores) =>
        anteriores.map((it) =>
          it.id === item.id ? resultado : it
        )
      );

      setMensaje('Disponibilidad actualizada correctamente.');
    } catch (err) {
      console.error('Error al actualizar disponibilidad:', err);
      setError(err.message);
    }
  }, [can]);

  // Mostrar u ocultar el producto sin eliminarlo
  const alternarVisibilidad = useCallback(async (item) => {
    try {
      setError('');
      setMensaje('');

      const respuesta = await apiFetch(`${API_URL}/${item.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          activo: !item.activo
        })
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.message || 'No se pudo eliminar el producto.'
        );
      }

      setItems((anteriores) =>
        anteriores.map((it) =>
          it.id === item.id ? resultado : it
        )
      );

      setMensaje(
        resultado.activo
          ? 'Producto mostrado en el catálogo.'
          : 'Producto ocultado del catálogo.'
      );
    } catch (err) {
      console.error('Error al cambiar la visibilidad del producto:', err);
      setError(err.message);
    }
  }, []);

  const handleBusqueda = useCallback((event) => {
    setBusqueda(event.target.value);
  }, []);

  const handleCategoriaFiltro = useCallback((event) => {
    setCategoriaFiltro(event.target.value);
  }, []);

  // Buscar y filtrar
  const itemsFiltrados = useMemo(() => {
    const termino = busqueda.toLowerCase();

    return items.filter((it) => {
      const coincideNombre = it.nombre.toLowerCase().includes(termino);
      const coincideCat =
        categoriaFiltro === 'todas' ||
        it.categoria === categoriaFiltro;
      const coincideEstacion = canEdit
        || (!canMarkDishes && !canMarkDrinks)
        || (it.categoria === 'platos' && canMarkDishes)
        || (it.categoria === 'bebidas' && canMarkDrinks);

    return coincideNombre && coincideCat && coincideEstacion;
    });
  }, [items, busqueda, categoriaFiltro, canEdit, canMarkDishes, canMarkDrinks]);

  return (
    <AdminLayout title="Catálogo y Menú">

      {/* Mensajes */}
      {error && (
        <div style={{
          background: 'rgba(229,62,62,0.15)',
          color: '#f56565',
          padding: '12px',
          borderRadius: '6px',
          marginBottom: '15px'
        }}>
          {error}
        </div>
      )}

      {mensaje && (
        <div style={{
          background: 'rgba(72,187,120,0.15)',
          color: '#48bb78',
          padding: '12px',
          borderRadius: '6px',
          marginBottom: '15px'
        }}>
          {mensaje}
        </div>
      )}

      {/* Búsqueda y filtros */}
      <div style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-dark)',
        borderRadius: '6px',
        padding: '16px 20px',
        marginBottom: '20px',
        display: 'flex',
        justifyContent: 'space-between',
        gap: '15px',
        flexWrap: 'wrap'
      }}>
        <div style={{
          display: 'flex',
          gap: '10px',
          flex: 1,
          minWidth: '280px'
        }}>
          <input
            type="text"
            className="form-control-dark"
            placeholder="Buscar plato o bebida por nombre..."
            value={busqueda}
            onChange={handleBusqueda}
          />

          <select
            className="form-control-dark"
            style={{ width: '160px' }}
            value={categoriaFiltro}
            onChange={handleCategoriaFiltro}
          >
            <option value="todas">Todas las categorías</option>
            <option value="platos">Platos</option>
            <option value="bebidas">Bebidas</option>
          </select>
        </div>

        <span style={{
          color: 'var(--gold-light)',
          alignSelf: 'center',
          fontSize: '13px'
        }}>
          Total registros: {itemsFiltrados.length}
        </span>
      </div>

      {/* Tabla y formularios */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '2fr 1fr',
        gap: '20px'
      }}>

        {/* Tabla de productos */}
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-dark)',
          borderRadius: '6px',
          overflow: 'auto'
        }}>
          <table className="mpp-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Categoría</th>
                <th>Precio</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {cargando ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '25px' }}>
                    Cargando productos...
                  </td>
                </tr>
              ) : itemsFiltrados.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '25px' }}>
                    No se encontraron productos.
                  </td>
                </tr>
              ) : (
                itemsFiltrados.map((it) => (
                  <AdminMenuRow
                    key={it.id}
                    item={it}
                    onToggle={alternarDisponibilidad}
                    onEdit={iniciarEdicion}
                    onVisibilityToggle={alternarVisibilidad}
                    canEdit={canEdit}
                    canMarkAvailability={it.categoria === 'bebidas' ? canMarkDrinks : canMarkDishes}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Formulario de registro o edición */}
        {(canCreate || canEdit) && <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-gold)',
          borderRadius: '6px',
          padding: '20px',
          height: 'fit-content'
        }}>
          <h4 style={{
            margin: '0 0 16px',
            color: '#fff',
            fontSize: '16px'
          }}>
            {platoEditando
              ? '✎ Editar Producto'
              : '+ Registrar Nuevo Plato / Bebida'}
          </h4>

          {(platoEditando ? canEdit : canCreate) ? (
            <form onSubmit={platoEditando ? guardarEdicion : handleAgregar}>

            <div className="form-group-custom" style={{ marginBottom: '12px' }}>
              <label>Nombre del Producto</label>

              <input
                type="text"
                className="form-control-dark"
                placeholder="Ej. Arroz Chaufa Especial"
                value={platoEditando ? platoEditando.nombre : nuevoPlato.nombre}
                onChange={(e) => {
                  if (platoEditando) {
                    setPlatoEditando({
                      ...platoEditando,
                      nombre: e.target.value
                    });
                  } else {
                    setNuevoPlato({
                      ...nuevoPlato,
                      nombre: e.target.value
                    });
                  }
                }}
                required
              />
            </div>

            <div className="form-group-custom" style={{ marginBottom: '12px' }}>
              <label>Categoría</label>

              <select
                className="form-control-dark"
                value={platoEditando ? platoEditando.categoria : nuevoPlato.categoria}
                onChange={(e) => {
                  if (platoEditando) {
                    setPlatoEditando({
                      ...platoEditando,
                      categoria: e.target.value
                    });
                  } else {
                    setNuevoPlato({
                      ...nuevoPlato,
                      categoria: e.target.value
                    });
                  }
                }}
              >
                <option value="platos">Platos Criollos / Marinos</option>
                <option value="bebidas">Bebidas / Coctelería</option>
              </select>
            </div>

            <div className="form-group-custom" style={{ marginBottom: '12px' }}>
              <label>Precio de Venta (S/)</label>

              <input
                type="number"
                min="0"
                step="0.01"
                className="form-control-dark"
                placeholder="Ej. 38.00"
                value={platoEditando ? platoEditando.precio : nuevoPlato.precio}
                onChange={(e) => {
                  if (platoEditando) {
                    setPlatoEditando({
                      ...platoEditando,
                      precio: e.target.value
                    });
                  } else {
                    setNuevoPlato({
                      ...nuevoPlato,
                      precio: e.target.value
                    });
                  }
                }}
                required
              />
            </div>

            <div className="form-group-custom" style={{ marginBottom: '16px' }}>
              <label>Descripción corta</label>

              <textarea
                rows="3"
                className="form-control-dark"
                placeholder="Ingredientes clave o preparación..."
                value={platoEditando ? platoEditando.descripcion : nuevoPlato.descripcion}
                onChange={(e) => {
                  if (platoEditando) {
                    setPlatoEditando({
                      ...platoEditando,
                      descripcion: e.target.value
                    });
                  } else {
                    setNuevoPlato({
                      ...nuevoPlato,
                      descripcion: e.target.value
                    });
                  }
                }}
              />
            </div>

            <button
              type="submit"
              className="btn-gold"
              disabled={guardando}
              style={{
                width: '100%',
                padding: '10px',
                opacity: guardando ? 0.6 : 1
              }}
            >
              {guardando
                ? 'Guardando...'
                : platoEditando
                  ? 'Guardar Cambios'
                  : 'Guardar en Catálogo'}
            </button>

            {platoEditando && (
              <button
                type="button"
                onClick={cancelarEdicion}
                disabled={guardando}
                style={{
                  width: '100%',
                  padding: '10px',
                  marginTop: '10px',
                  background: 'transparent',
                  color: '#aaa',
                  border: '1px solid var(--border-dark)',
                  borderRadius: '4px',
                  cursor: 'pointer'
                }}
              >
                Cancelar Edición
              </button>
            )}

            </form>
          ) : (
            <p style={{ color: '#aaa', fontSize: '13px', margin: 0 }}>
              Selecciona un producto para editarlo.
            </p>
          )}
        </div>}
      </div>
    </AdminLayout>
  );
}
