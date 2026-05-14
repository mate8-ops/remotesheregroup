import type { Product } from "./store";

export type CartItem = { productId: string; name: string; price: number; image?: string; qty: number };

const KEY = (uid: string) => `rpg_cart_${uid}`;
const EVT = "rpg:cart-update";

function read(uid: string): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY(uid));
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function write(uid: string, items: CartItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY(uid), JSON.stringify(items));
  window.dispatchEvent(new Event(EVT));
}

export const cart = {
  EVT,
  list: (uid: string) => read(uid),
  count: (uid: string) => read(uid).reduce((n, i) => n + i.qty, 0),
  total: (uid: string) => read(uid).reduce((n, i) => n + i.qty * i.price, 0),
  add: (uid: string, p: Product, qty = 1) => {
    const items = read(uid);
    const existing = items.find((i) => i.productId === p.id);
    if (existing) existing.qty += qty;
    else items.push({ productId: p.id, name: p.name, price: p.price, image: p.image, qty });
    write(uid, items);
  },
  setQty: (uid: string, productId: string, qty: number) => {
    const items = read(uid)
      .map((i) => (i.productId === productId ? { ...i, qty } : i))
      .filter((i) => i.qty > 0);
    write(uid, items);
  },
  remove: (uid: string, productId: string) => {
    write(uid, read(uid).filter((i) => i.productId !== productId));
  },
  clear: (uid: string) => write(uid, []),
};
