import { createContext, useEffect, useRef, useState } from "react";
import {
  addProductToCart,
  loadCartFromStorage,
  removeProductFromCart,
  saveCartToStorage,
} from "@/lib/cart";

export const CartContext = createContext({});

export function CartContextProvider({ children }) {
  const ls = typeof window !== "undefined" ? window.localStorage : null;
  const [cartProducts, setCartProducts] = useState([]);
  const hydrated = useRef(false);

  useEffect(() => {
    setCartProducts(loadCartFromStorage(ls));
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    saveCartToStorage(ls, cartProducts);
  }, [cartProducts]);

  function addProduct(productId) {
    setCartProducts((prev) => addProductToCart(prev, productId));
  }

  function removeProduct(productId) {
    setCartProducts((prev) => removeProductFromCart(prev, productId));
  }

  function clearCart() {
    setCartProducts([]);
    saveCartToStorage(ls, []);
  }

  return (
    <CartContext.Provider
      value={{ cartProducts, setCartProducts, addProduct, removeProduct, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}
