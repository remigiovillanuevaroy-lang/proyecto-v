import React, { useCallback, useEffect, useRef, useState } from 'react';

function DishCard({ item, image, priority = false }) {
  const imageRef = useRef(null);
  const [visible, setVisible] = useState(priority);

  useEffect(() => {
    if (priority) {
      return undefined;
    }

    const imageElement = imageRef.current;
    if (!imageElement) {
      return undefined;
    }

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '200px' });

    observer.observe(imageElement);
    return () => observer.disconnect();
  }, [priority]);

  const ocultarImagen = useCallback((event) => {
    event.currentTarget.style.display = 'none';
  }, []);

  return (
    <div className="dish-card-compact">
      <h3 className="dish-image-title">{item.nombre}</h3>
      <img
        ref={imageRef}
        src={visible ? image : undefined}
        alt={item.nombre}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'low'}
        decoding="async"
        onError={ocultarImagen}
      />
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
