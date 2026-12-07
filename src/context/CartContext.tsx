import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  ReactNode,
} from 'react';
import { fetchProducts } from '../utils/api';

interface Product {
  id: number | string;
  name?: string;
  price?: number;
  image?: string;
  [key: string]: any;
}

export interface CartItem extends Product {
  quantity: number;
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (id: number | string) => void;
  clearCart: () => void;
  cartCount: number;
  cleanupDeletedProducts: () => Promise<void>;
  removeEntireItem: (id: number | string) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const localData = localStorage.getItem('cart');
      const parsed = localData ? JSON.parse(localData) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          item.id !== undefined &&
          item.id !== null,
      );
    } catch {
      return [];
    }
  });

  const cartItemsRef = useRef(cartItems);
  cartItemsRef.current = cartItems;

  useEffect(() => {
    try {
      localStorage.setItem('cart', JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  const cleanupDeletedProducts = useCallback(async (signal?: AbortSignal) => {
    if (cartItemsRef.current.length === 0) return;

    try {
      const existingProducts = await fetchProducts({ signal });
      if (!Array.isArray(existingProducts)) return;

      const existingIds = new Set(existingProducts.map((p: any) => String(p.id)));

      setCartItems((prevItems) => {
        if (prevItems.length === 0) return prevItems;
        const validCartItems = prevItems.filter((item) =>
          existingIds.has(String(item.id)),
        );
        return validCartItems.length !== prevItems.length ? validCartItems : prevItems;
      });
    } catch {
      // Preserve cart items on network/API failure
    }
  }, []);

  useEffect(() => {
    if (cartItems.length === 0) return;
    const controller = new AbortController();
    cleanupDeletedProducts(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addToCart = useCallback((product: Product, quantity: number = 1) => {
    setCartItems((prevItems) => {
      const existingItem = prevItems.find((item) => item.id === product.id);
      if (existingItem) {
        return prevItems.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }
      return [...prevItems, { ...product, quantity }];
    });
  }, []);

  const removeFromCart = useCallback((id: number | string) => {
    setCartItems((prevItems) =>
      prevItems
        .map((item) => {
          if (item.id === id) {
            if (item.quantity > 1) {
              return { ...item, quantity: item.quantity - 1 };
            }
            return null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[],
    );
  }, []);

  const removeEntireItem = useCallback((id: number | string) => {
    setCartItems((prevItems) => prevItems.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const cartCount = useMemo(
    () => cartItems.reduce((acc, item) => acc + (item.quantity || 0), 0),
    [cartItems],
  );

  const value = useMemo(
    () => ({
      cartItems,
      addToCart,
      removeFromCart,
      clearCart,
      cartCount,
      cleanupDeletedProducts: () => cleanupDeletedProducts(),
      removeEntireItem,
    }),
    [
      cartItems,
      addToCart,
      removeFromCart,
      clearCart,
      cartCount,
      cleanupDeletedProducts,
      removeEntireItem,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
