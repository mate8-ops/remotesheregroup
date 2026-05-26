import { effectivePrice, type Product } from "./store";

export type CartItem = { productId: string; name: string; price: number; image?: string; qty: number };

// Single shared key so the cart persists across login/logout until the
// shopper explicitly removes items. Legacy per-user keys are migrated below.
const KEY = "rpg_cart";
const LEGACY_PREFIX = "rpg_cart_";
const EVT = "rpg:cart-update";

function migrateLegacy() {
  if (typeof window === "undefined") return;
  try {
    if (localStorage.getItem(KEY)) return;
    const merged: CartItem[] = [];
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(LEGACY_PREFIX) || k === KEY) continue;
      try {
        const items = JSON.parse(localStorage.getItem(k) || "[]") as CartItem[];
        for (const it of items) {
          const ex = merged.find((m) => m.productId === it.productId);
          if (ex) ex.qty += it.qty;
          else merged.push(it);
        }
      } catch {}
      toRemove.push(k);
    }
    if (merged.length) localStorage.setItem(KEY, JSON.stringify(merged));
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
}

function read(_uid?: string): CartItem[] {
  if (typeof window === "undefined") return [];
  migrateLegacy();
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function write(_uid: string | undefined, items: CartItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(items));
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
    else items.push({ productId: p.id, name: p.name, price: effectivePrice(p), image: p.image, qty });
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
