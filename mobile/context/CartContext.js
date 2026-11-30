import React, { createContext, useContext, useState } from 'react';

const CartContext = createContext();

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);

  const addToCart = (figure) => {
    setItems((prev) => {
      const existing = prev.find((i) => i._id === figure._id);
      if (existing) {
        return prev.map((i) =>
          i._id === figure._id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { ...figure, qty: 1 }];
    });
  };

  const updateQty = (id, delta) => {
    setItems((prev) =>
      prev
        .map((i) => (i._id === id ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const clearCart = () => setItems([]);

  const totalCount = items.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = items.reduce((sum, i) => sum + Number(i.price || 0) * i.qty, 0);

  return (
    <CartContext.Provider
      value={{ items, addToCart, updateQty, clearCart, totalCount, subtotal }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);