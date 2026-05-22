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

const DEFAULT_PRODUCTS: Product[] = [];

function ensureSeededProducts() {
  if (typeof window === "undefined") return;
  // One-time purge of legacy demo/seed products.
  if (!localStorage.getItem(PRODUCTS_PURGE_KEY)) {
    const existing = read<Product>(PRODUCTS_KEY);
    const cleaned = existing.filter((p) => !p.id.startsWith("seed-"));
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(cleaned));
    localStorage.setItem(PRODUCTS_PURGE_KEY, "1");
    localStorage.setItem(PRODUCTS_SEEDED_KEY, "1");
    window.dispatchEvent(new Event("rpg:store-update"));
  }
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
