// Lightweight client-side store for products, jobs, applications, inquiries & settings.
// Persists to localStorage so the admin panel can manage content without a backend.

export const PRODUCT_CATEGORIES = [
  "Motorcycles",
  "Apparel",
  "Accessories",
  "Tech & Gadgets",
  "Home Office",
  "Stationery",
  "Gift Cards",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export type Product = {
  id: string;
  name: string;
  price: number;
  description?: string;
  category?: ProductCategory;
  /** Primary image (kept for backward compatibility) */
  image?: string;
  /** Additional gallery images */
  images?: string[];
  /** Gallery videos (mp4 / webm URLs) */
  videos?: string[];
  /** Available stock; undefined or null = unlimited */
  stock?: number | null;
  /** External product page or hosted payment link */
  url?: string;
};

export type Job = {
  id: string;
  title: string;
  blurb: string;
  type: string;
  image?: string;
};

export type Inquiry = {
  id: string;
  productId: string;
  productName: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
};

export type Application = {
  id: string;
  roleId: string;
  roleTitle: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  createdAt: string;
  // Personal
  cityState?: string;
  country?: string;
  // Position
  workSchedule?: string;
  startDate?: string;
  desiredSalary?: string;
  // Experience
  hasRemoteExperience?: string;
  recentEmployer?: string;
  jobTitle?: string;
  yearsExperience?: string;
  relevantSkills?: string;
  // Additional
  hasInternetAndComputer?: string;
  legallyAuthorized?: string;
  // Documents (file names only — files not uploaded without backend)
  resumeName?: string;
  idName?: string;
  // Agreements
  agreedNoGuarantee?: boolean;
  agreedAccurate?: boolean;
};

export type Settings = {
  shopEnabled: boolean;
};

const PRODUCTS_KEY = "rpg_products_v1";
const PRODUCTS_SEEDED_KEY = "rpg_products_seeded_v6_empty";
const PRODUCTS_PURGE_KEY = "rpg_products_purged_v1";
const JOBS_KEY = "rpg_jobs_v1";
const INQUIRIES_KEY = "rpg_inquiries_v1";
const APPLICATIONS_KEY = "rpg_applications_v1";
const SETTINGS_KEY = "rpg_settings_v1";

function productArt(label: string, accent: string, icon: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f8fafc"/><stop offset="1" stop-color="${accent}"/></linearGradient><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="24" stdDeviation="24" flood-color="#0f172a" flood-opacity=".22"/></filter></defs><rect width="900" height="900" rx="64" fill="url(#g)"/><circle cx="720" cy="160" r="92" fill="#ffffff" opacity=".35"/><circle cx="172" cy="730" r="126" fill="#0f172a" opacity=".08"/><rect x="150" y="190" width="600" height="520" rx="48" fill="#ffffff" opacity=".82" filter="url(#s)"/><text x="450" y="450" text-anchor="middle" dominant-baseline="central" font-size="220">${icon}</text><text x="450" y="650" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="44" font-weight="800" fill="#0f172a">${label}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

import motoBlueSupermoto from "@/assets/moto-blue-supermoto.jpg";
import motoYamahaR1 from "@/assets/moto-yamaha-r1.jpg";
import motoKtmPurple from "@/assets/moto-ktm-purple.jpg";

const DEFAULT_PRODUCTS: Product[] = [
  { id: "seed-moto-husq-blue", name: "Husqvarna Supermoto — Midnight Blue", price: 9499, category: "Motorcycles", description: "Custom Husqvarna supermoto build with anodized blue wheels, Akrapovič exhaust, and street-tuned suspension.", image: motoBlueSupermoto },
  { id: "seed-moto-yamaha-r1", name: "Yamaha YZF-R1 — Neon Edition", price: 18999, category: "Motorcycles", description: "Yamaha R1 superbike with matte black bodywork and high-visibility neon yellow wheels. Track-ready geometry.", image: motoYamahaR1 },
  { id: "seed-moto-ktm-purple", name: "KTM 690 SMC — Purple Reign", price: 11299, category: "Motorcycles", description: "Single-cylinder KTM supermoto with custom purple graphics kit, Akrapovič slip-on, and LED accent lighting.", image: motoKtmPurple },
  { id: "seed-apparel-tee", name: "Remote Sphere Group Logo Tee", price: 28, category: "Apparel", description: "Soft cotton crewneck with embroidered logo. Unisex fit.", image: productArt("Logo Tee", "#7dd3fc", "👕") },
  { id: "seed-apparel-hoodie", name: "Work-From-Anywhere Hoodie", price: 58, category: "Apparel", description: "Heavyweight fleece hoodie with kangaroo pocket.", image: productArt("Hoodie", "#a78bfa", "🧥") },
  { id: "seed-accessories-sleeve", name: "Canvas Laptop Sleeve", price: 34, category: "Accessories", description: "Padded 14\" sleeve with magnetic flap closure.", image: productArt("Laptop Sleeve", "#fda4af", "💼") },
  { id: "seed-accessories-tote", name: "Everyday Tote Bag", price: 22, category: "Accessories", description: "Heavy-duty canvas tote with reinforced straps.", image: productArt("Tote Bag", "#86efac", "🛍️") },
  { id: "seed-tech-charger", name: "Wireless Charging Pad", price: 39, category: "Tech & Gadgets", description: "Qi-certified 15W fast charger with anti-slip surface.", image: productArt("Charging Pad", "#67e8f9", "🔋") },
  { id: "seed-tech-headphones", name: "Noise-Cancelling Headphones", price: 149, category: "Tech & Gadgets", description: "Over-ear ANC headphones with 30-hour battery.", image: productArt("Headphones", "#93c5fd", "🎧") },
  { id: "seed-office-stand", name: "Adjustable Laptop Stand", price: 49, category: "Home Office", description: "Aluminum stand with 6 height settings, foldable.", image: productArt("Laptop Stand", "#fde68a", "💻") },
  { id: "seed-office-chair", name: "Ergonomic Desk Chair", price: 289, category: "Home Office", description: "Mesh-back chair with lumbar support and 4D armrests.", image: productArt("Desk Chair", "#c4b5fd", "🪑") },
  { id: "seed-stationery-journal", name: "Hardcover Productivity Journal", price: 24, category: "Stationery", description: "Dotted A5 journal, 240 pages, lay-flat binding.", image: productArt("Journal", "#fdba74", "📓") },
  { id: "seed-stationery-pens", name: "Premium Gel Pen Set (6-pack)", price: 18, category: "Stationery", description: "Smooth-flow black ink pens, 0.5mm tip.", image: productArt("Gel Pens", "#f0abfc", "🖊️") },
  { id: "seed-gift-25", name: "Digital Gift Card — $25", price: 25, category: "Gift Cards", description: "Delivered by email. Redeemable on any Remote Sphere Group product.", image: productArt("$25 Gift Card", "#bef264", "🎁") },
  { id: "seed-gift-100", name: "Digital Gift Card — $100", price: 100, category: "Gift Cards", description: "Delivered by email. Redeemable on any Remote Sphere Group product.", image: productArt("$100 Gift Card", "#fca5a5", "💳") },
];

function ensureSeededProducts() {
  if (typeof window === "undefined") return;
  const existing = read<Product>(PRODUCTS_KEY);
  const seedIds = new Set(DEFAULT_PRODUCTS.map((p) => p.id));
  const seedKeys = new Set(DEFAULT_PRODUCTS.map((p) => `${p.category}:${p.name}`.toLowerCase()));
  const cleaned = existing.filter((p) => !seedIds.has(p.id) && !seedKeys.has(`${p.category}:${p.name}`.toLowerCase()));
  const hasEveryCategory = PRODUCT_CATEGORIES.every((category) => existing.some((p) => p.category === category));
  const hasVisibleImages = existing.some((p) => Boolean(p.image));

  if (localStorage.getItem(PRODUCTS_SEEDED_KEY) && existing.length > 0 && hasEveryCategory && hasVisibleImages) return;

  localStorage.setItem(PRODUCTS_KEY, JSON.stringify([...DEFAULT_PRODUCTS, ...cleaned]));
  localStorage.setItem(PRODUCTS_SEEDED_KEY, "1");
  window.dispatchEvent(new Event("rpg:store-update"));
}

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
  list: () => {
    ensureSeededProducts();
    const items = read<Product>(PRODUCTS_KEY);
    return items.length > 0 ? items : DEFAULT_PRODUCTS;
  },
  get: (id: string) => {
    ensureSeededProducts();
    return read<Product>(PRODUCTS_KEY).find((p) => p.id === id) ?? DEFAULT_PRODUCTS.find((p) => p.id === id);
  },
  add: (p: Omit<Product, "id">) => {
    const items = read<Product>(PRODUCTS_KEY);
    items.unshift({ ...p, id: crypto.randomUUID() });
    write(PRODUCTS_KEY, items);
  },
  update: (id: string, patch: Partial<Omit<Product, "id">>) => {
    write(
      PRODUCTS_KEY,
      read<Product>(PRODUCTS_KEY).map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );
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
  update: (id: string, patch: Partial<Omit<Job, "id">>) => {
    write(
      JOBS_KEY,
      read<Job>(JOBS_KEY).map((j) => (j.id === id ? { ...j, ...patch } : j)),
    );
  },
  remove: (id: string) => {
    write(JOBS_KEY, read<Job>(JOBS_KEY).filter((j) => j.id !== id));
  },
};

export const inquiriesStore = {
  list: () => read<Inquiry>(INQUIRIES_KEY),
  add: (i: Omit<Inquiry, "id" | "createdAt">) => {
    const items = read<Inquiry>(INQUIRIES_KEY);
    items.unshift({ ...i, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
    write(INQUIRIES_KEY, items);
  },
  remove: (id: string) => {
    write(INQUIRIES_KEY, read<Inquiry>(INQUIRIES_KEY).filter((i) => i.id !== id));
  },
};

export const applicationsStore = {
  list: () => read<Application>(APPLICATIONS_KEY),
  add: (a: Omit<Application, "id" | "createdAt">) => {
    const items = read<Application>(APPLICATIONS_KEY);
    items.unshift({ ...a, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
    write(APPLICATIONS_KEY, items);
  },
  remove: (id: string) => {
    write(APPLICATIONS_KEY, read<Application>(APPLICATIONS_KEY).filter((a) => a.id !== id));
  },
};

const DEFAULT_SETTINGS: Settings = { shopEnabled: true };

export const settingsStore = {
  get: (): Settings => {
    if (typeof window === "undefined") return DEFAULT_SETTINGS;
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Settings) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },
  set: (patch: Partial<Settings>) => {
    if (typeof window === "undefined") return;
    const next = { ...settingsStore.get(), ...patch };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("rpg:store-update"));
  },
};

// Admin access key is stored in the database; the verified value is cached
// in sessionStorage after the admin successfully authenticates.
export const ADMIN_SESSION_KEY = "rpg_admin_session";
const ADMIN_KEY_STORAGE = "rpg_admin_key";

export function setAdminKey(k: string) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ADMIN_KEY_STORAGE, k);
  sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
}
export function getAdminKey(): string {
  if (typeof window === "undefined") return "";
  return sessionStorage.getItem(ADMIN_KEY_STORAGE) ?? "";
}
export function clearAdminKey() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(ADMIN_KEY_STORAGE);
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
}

/** @deprecated Use getAdminKey() — kept only for legacy imports. */
export const ADMIN_ACCESS_KEY = "0001";

// Shared default jobs so /apply can show them in the role selector.
export const DEFAULT_JOB_OPTIONS: { id: string; title: string }[] = [
  { id: "d1", title: "Remote Customer Support Representative" },
  { id: "d2", title: "Virtual Assistant" },
  { id: "d3", title: "Data Entry Specialist" },
  { id: "d4", title: "Remote Administrative Assistant" },
  { id: "d5", title: "Online Sales Representative" },
  { id: "d6", title: "Customer Service Agent" },
  { id: "d7", title: "Client Support Specialist" },
  { id: "d8", title: "Social Media Assistant" },
  { id: "d9", title: "Email Support Representative" },
  { id: "d10", title: "Remote Operations Coordinator" },
  { id: "d11", title: "Appointment Setter" },
  { id: "d12", title: "Live Chat Support Agent" },
  { id: "d13", title: "Marketing Assistant" },
  { id: "d14", title: "Content Moderator" },
  { id: "d15", title: "Remote Recruiter" },
  { id: "d16", title: "CRM Support Assistant" },
  { id: "d17", title: "Technical Support Representative" },
  { id: "d18", title: "Project Coordinator" },
  { id: "d19", title: "Business Support Associate" },
  { id: "d20", title: "Remote Account Assistant" },
];
