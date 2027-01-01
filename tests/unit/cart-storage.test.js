import { describe, expect, it } from "vitest";
import {
  addProductToCart,
  calculateCartTotal,
  loadCartFromStorage,
  removeProductFromCart,
  saveCartToStorage,
} from "@/lib/cart";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

describe("Cart storage and calculation helpers", () => {
  it("adds duplicate product IDs to track quantity", () => {
    let cart = [];
    cart = addProductToCart(cart, "p1");
    cart = addProductToCart(cart, "p1");
    cart = addProductToCart(cart, "p2");
    expect(cart).toEqual(["p1", "p1", "p2"]);
  });

  it("removes only one occurrence when decrementing quantity", () => {
    const updated = removeProductFromCart(["p1", "p1", "p2"], "p1");
    expect(updated).toEqual(["p1", "p2"]);
  });

  it("leaves cart unchanged when removing an absent product", () => {
    const cart = ["p1"];
    expect(removeProductFromCart(cart, "missing")).toEqual(["p1"]);
  });

  it("removes cart key from localStorage when last item is removed", () => {
    const ls = createMemoryStorage();
    saveCartToStorage(ls, ["p1"]);
    expect(loadCartFromStorage(ls)).toEqual(["p1"]);

    const empty = removeProductFromCart(["p1"], "p1");
    saveCartToStorage(ls, empty);
    expect(ls.getItem("cart")).toBeNull();
    expect(loadCartFromStorage(ls)).toEqual([]);
  });

  it("handles corrupted JSON in localStorage gracefully", () => {
    const ls = createMemoryStorage();
    ls.setItem("cart", "{bad json");
    expect(loadCartFromStorage(ls)).toEqual([]);
  });

  it("calculates subtotal and shipping fee accurately", () => {
    const products = [
      { _id: "p1", price: 1000 },
      { _id: "p2", price: 250 },
    ];
    expect(calculateCartTotal(["p1", "p1", "p2"], products, 300)).toBe(2550);
  });
});
