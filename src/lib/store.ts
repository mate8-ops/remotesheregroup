// Lightweight client-side store for products & job listings.
// Persists to localStorage so the admin panel can manage content without a backend.

export type Product = {
  id: string;
  name: string;
  price: number;
  description: string;
  image?: string;
};

export type Job = {
  id: string;
  title: string;
  blurb: string;
  type: string;
  image?: string;
};

const PRODUCTS_KEY = "rpg_products_v1";
const JOBS_KEY = "rpg_jobs_v1";

function read<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function write<T>(key: string, items: T[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(items));
  window.dispatchEvent(new Event("rpg:store-update"));
}

export const productsStore = {
  list: () => read<Product>(PRODUCTS_KEY),
  add: (p: Omit<Product, "id">) => {
    const items = read<Product>(PRODUCTS_KEY);
    items.unshift({ ...p, id: crypto.randomUUID() });
    write(PRODUCTS_KEY, items);
  },
  remove: (id: string) => {
    write(PRODUCTS_KEY, read<Product>(PRODUCTS_KEY).filter((p) => p.id !== id));
  },
};

export const jobsStore = {
  list: () => read<Job>(JOBS_KEY),
  add: (j: Omit<Job, "id">) => {
    const items = read<Job>(JOBS_KEY);
    items.unshift({ ...j, id: crypto.randomUUID() });
    write(JOBS_KEY, items);
  },
  remove: (id: string) => {
    write(JOBS_KEY, read<Job>(JOBS_KEY).filter((j) => j.id !== id));
  },
};

export const ADMIN_ACCESS_KEY = "0001";
export const ADMIN_SESSION_KEY = "rpg_admin_session";
