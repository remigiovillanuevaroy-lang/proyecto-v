import React, { useCallback } from 'react';

function DishCard({ item, image }) {
  const ocultarImagen = useCallback((event) => {
    event.currentTarget.style.display = 'none';
  }, []);

  return (
    <div className="dish-card-compact">
      <h3 className="dish-image-title">{item.nombre}</h3>
      <img src={image} alt={item.nombre} onError={ocultarImagen} />
      <div className="dish-price-badge">
        <span className="price-currency">S/</span>
        <span className="price-amount">
          {Number(item.precio).toFixed(2)}
        </span>
      </div>
    </div>
  );
}

export default React.memo(DishCard);
