import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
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

  it('difiere las imágenes no prioritarias', () => {
    const originalIntersectionObserver = global.IntersectionObserver;
    global.IntersectionObserver = jest.fn(() => ({
      observe: jest.fn(),
      disconnect: jest.fn(),
    }));

    render(
      <DishCard
        item={{ nombre: 'Ceviche', precio: 35 }}
        image="/ceviche.jpg"
      />
    );

    const image = screen.getByRole('img', { name: 'Ceviche' });
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('fetchpriority', 'low');
    expect(image).not.toHaveAttribute('src');

    if (originalIntersectionObserver) {
      global.IntersectionObserver = originalIntersectionObserver;
    } else {
      delete global.IntersectionObserver;
    }
  });

  it('carga la imagen cuando se acerca al viewport', () => {
    const originalIntersectionObserver = global.IntersectionObserver;
    const observerInstances = [];
    global.IntersectionObserver = jest.fn((callback) => {
      const observer = {
        observe: jest.fn(),
        disconnect: jest.fn(),
        callback,
      };
      observerInstances.push(observer);
      return observer;
    });

    render(
      <DishCard
        item={{ nombre: 'Ceviche', precio: 35 }}
        image="/ceviche.jpg"
      />
    );

    const image = screen.getByRole('img', { name: 'Ceviche' });
    expect(image).not.toHaveAttribute('src');
    act(() => observerInstances[0].callback([{ isIntersecting: true }]));
    expect(image).toHaveAttribute('src', '/ceviche.jpg');

    if (originalIntersectionObserver) {
      global.IntersectionObserver = originalIntersectionObserver;
    } else {
      delete global.IntersectionObserver;
    }
  });

  it('prioriza la primera imagen visible', () => {
    render(
      <DishCard
        item={{ nombre: 'Ceviche', precio: 35 }}
        image="/ceviche.jpg"
        priority
      />
    );

    const image = screen.getByRole('img', { name: 'Ceviche' });
    expect(image).toHaveAttribute('loading', 'eager');
    expect(image).toHaveAttribute('fetchpriority', 'high');
    expect(image).toHaveAttribute('decoding', 'async');
    expect(image).toHaveAttribute('src', '/ceviche.jpg');
  });
});
