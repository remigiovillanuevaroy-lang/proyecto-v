
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import DishCard from '../components/DishCard';

const API_URL = 'http://127.0.0.1:8000/api/platos';

// La carta usa copias comprimidas; los originales se conservan en src/img.
const imagenes = import.meta.glob('../img/optimized/carta*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

// Buscar la imagen correspondiente por su nombre
const obtenerImagen = (nombre) => {
  if (!nombre) return '';

  return imagenes[`../img/optimized/${nombre}`] || '';
};

export default function Carta() {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const obtenerPlatos = async () => {
      try {
        const respuesta = await fetch(API_URL);

        if (!respuesta.ok) {
          throw new Error('No se pudo obtener la carta.');
        }

        const datos = await respuesta.json();

        setProductos(
          datos.filter(
            (item) => item.activo && item.disponible
          )
        );
      } catch (err) {
        console.error('Error al cargar la carta:', err);
        setError(
          'No se pudo conectar con el servidor. Inténtalo más tarde.'
        );
      } finally {
        setCargando(false);
      }
    };

    obtenerPlatos();
  }, []);

  const bebidas = useMemo(
    () => productos.filter((item) => item.categoria === 'bebidas'),
    [productos]
  );

  const platos = useMemo(
    () => productos.filter((item) => item.categoria === 'platos'),
    [productos]
  );

  const renderProductos = useCallback((items, priorizarPrimero = false) => (
    <div className="carta-grid">
      {items.map((item, index) => (
        <DishCard
          key={item.id}
          item={item}
          image={obtenerImagen(item.imagen)}
          priority={priorizarPrimero && index === 0}
        />
      ))}
    </div>
  ), []);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Navbar />

      <main className="carta-container">
        <div
          className="peru-flag"
          role="img"
          aria-label="Bandera del Perú"
        />

        <h1
          style={{
            textAlign: 'center',
            fontSize: '38px',
            color: '#fff',
            marginBottom: '25px',
          }}
        >
          Nuestra Carta
        </h1>

        {cargando && (
          <p style={{ color: '#fff', textAlign: 'center' }}>
            Cargando carta...
          </p>
        )}

        {error && (
          <p style={{ color: '#ff6b6b', textAlign: 'center' }}>
            {error}
          </p>
        )}

        {!cargando && !error && (
          <>
            <h2 className="carta-section-header">
              BEBIDAS
            </h2>

            {bebidas.length > 0
              ? renderProductos(bebidas, true)
              : (
                <p style={{ color: '#fff' }}>
                  No hay bebidas disponibles.
                </p>
              )}

            <h2 className="carta-section-header">
              PLATOS
            </h2>

            {platos.length > 0
              ? renderProductos(platos, bebidas.length === 0)
              : (
                <p style={{ color: '#fff' }}>
                  No hay platos disponibles.
                </p>
              )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
