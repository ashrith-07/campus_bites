'use client';
import { createContext, useState, useContext, useEffect, useCallback, useMemo, useRef } from 'react';

const CartContext = createContext();
const STORAGE_KEY = 'cart';
const MAX_PER_ITEM = 20; // matches the backend limit

const readCart = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter((i) => i && i.id && i.quantity > 0) : [];
  } catch {
    return [];
  }
};

const maxFor = (item) => Math.min(MAX_PER_ITEM, Number.isFinite(item.stock) ? item.stock : MAX_PER_ITEM);

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [showCart, setShowCart] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  // Messages about items whose price/availability changed since they were added.
  const [cartNotices, setCartNotices] = useState([]);

  useEffect(() => {
    setCart(readCart());
    setHydrated(true);
  }, []);

  const cartRef = useRef(cart);
  cartRef.current = cart;

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      /* storage unavailable */
    }
  }, [cart, hydrated]);

  // All updates use the functional form so rapid clicks never lose changes
  // (the old version read a stale `cart` and dropped quantity updates).
  const addToCart = useCallback((item, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        const next = Math.min(existing.quantity + quantity, maxFor({ ...existing, ...item }));
        return prev.map((c) => (c.id === item.id ? { ...c, quantity: next } : c));
      }
      return [
        ...prev,
        {
          id: item.id,
          name: item.name,
          price: Number(item.price),
          imageUrl: item.imageUrl,
          isEmoji: item.isEmoji,
          description: item.description,
          category: item.category,
          stock: item.stock,
          quantity: Math.min(quantity, maxFor(item)),
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((itemId, newQuantity) => {
    setCart((prev) =>
      newQuantity <= 0
        ? prev.filter((c) => c.id !== itemId)
        : prev.map((c) => (c.id === itemId ? { ...c, quantity: Math.min(newQuantity, maxFor(c)) } : c)),
    );
  }, []);

  const removeFromCart = useCallback((itemId) => {
    setCart((prev) => prev.filter((c) => c.id !== itemId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  // Reconciles the saved cart with the live menu: updates prices and stock,
  // drops items that were removed, and records a notice for each change.
  const syncWithMenu = useCallback((menuItems) => {
    const byId = new Map(menuItems.map((m) => [m.id, m]));
    const prev = cartRef.current;
    {
      const notices = [];
      const next = [];
      for (const line of prev) {
        const live = byId.get(line.id);
        if (!live || live.isAvailable === false || live.stock <= 0) {
          notices.push(`${line.name} is no longer available and was removed from your cart.`);
          continue;
        }
        const price = Number(live.price);
        if (price !== Number(line.price)) {
          notices.push(`${line.name} is now ₹${price.toFixed(2)}.`);
        }
        const quantity = Math.min(line.quantity, maxFor(live));
        if (quantity < line.quantity) {
          notices.push(`Only ${quantity} × ${line.name} left in stock. Quantity updated.`);
        }
        next.push({ ...line, name: live.name, price, stock: live.stock, imageUrl: live.imageUrl ?? line.imageUrl, quantity });
      }
      if (notices.length) {
        setCartNotices(notices);
        setCart(next);
      }
    }
  }, []);

  const dismissCartNotices = useCallback(() => setCartNotices([]), []);

  const value = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    return {
      cart,
      hydrated,
      showCart,
      setShowCart,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      syncWithMenu,
      cartNotices,
      dismissCartNotices,
      getCartTotal: () => subtotal,
      getCartCount: () => cart.reduce((count, item) => count + item.quantity, 0),
    };
  }, [cart, hydrated, showCart, addToCart, updateQuantity, removeFromCart, clearCart, syncWithMenu, cartNotices, dismissCartNotices]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within CartProvider');
  }
  return context;
};
