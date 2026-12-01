import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import DishCard from '../components/DishCard';

describe('DishCard', () => {
  it('muestra el nombre, la imagen y el precio formateado', () => {
    render(
      <DishCard
        item={{ nombre: 'Ceviche', precio: '35' }}
        image="/ceviche.jpg"
      />
    );

    expect(screen.getByRole('heading', { name: 'Ceviche' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ceviche' })).toHaveAttribute('src', '/ceviche.jpg');
    expect(screen.getByText('35.00')).toBeInTheDocument();
  });

  it('oculta la imagen si el recurso no carga', () => {
    render(
      <DishCard
        item={{ nombre: 'Ceviche', precio: 35 }}
        image="/missing.jpg"
      />
    );

    const image = screen.getByRole('img', { name: 'Ceviche' });
    fireEvent.error(image);

    expect(image).toHaveStyle({ display: 'none' });
  });
});
