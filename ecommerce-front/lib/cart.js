export function addProductToCart(cart, productId) {
  return [...cart, productId];
}

export function removeProductFromCart(cart, productId) {
  const pos = cart.indexOf(productId);
  if (pos === -1) return cart;
  return cart.filter((_, index) => index !== pos);
}

export function loadCartFromStorage(storage) {
  if (!storage) return [];
  const raw = storage.getItem("cart");
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCartToStorage(storage, cart) {
  if (!storage) return;
  if (cart.length > 0) {
    storage.setItem("cart", JSON.stringify(cart));
  } else {
    storage.removeItem("cart");
  }
}

export function calculateCartTotal(cartIds, products, shippingFee = 0) {
  let subtotal = 0;
  for (const id of cartIds) {
    const prod = products.find((p) => String(p._id) === String(id));
    if (prod) {
      subtotal += Number(prod.price) || 0;
    }
  }
  return subtotal + (Number(shippingFee) || 0);
}
