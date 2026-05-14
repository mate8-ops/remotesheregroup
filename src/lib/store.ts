// Lightweight client-side store for products, jobs, applications, inquiries & settings.
// Persists to localStorage so the admin panel can manage content without a backend.

export const PRODUCT_CATEGORIES = [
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
  description: string;
  category: ProductCategory;
  image?: string;
  /** External product page or hosted payment link (e.g. Stripe payment link, Gumroad, etc.) */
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
const PRODUCTS_SEEDED_KEY = "rpg_products_seeded_v2";
const JOBS_KEY = "rpg_jobs_v1";
const INQUIRIES_KEY = "rpg_inquiries_v1";
const APPLICATIONS_KEY = "rpg_applications_v1";
const SETTINGS_KEY = "rpg_settings_v1";

const DEFAULT_PRODUCTS: Omit<Product, "id">[] = [
  // Apparel
  { name: "RemoteSphere Logo Tee", price: 28, category: "Apparel", description: "Soft cotton crewneck with embroidered logo. Unisex fit.", image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80" },
  { name: "Work-From-Anywhere Hoodie", price: 58, category: "Apparel", description: "Heavyweight fleece hoodie with kangaroo pocket.", image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=80" },
  // Accessories
  { name: "Canvas Laptop Sleeve", price: 34, category: "Accessories", description: "Padded 14\" sleeve with magnetic flap closure.", image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80" },
  { name: "Everyday Tote Bag", price: 22, category: "Accessories", description: "Heavy-duty canvas tote with reinforced straps.", image: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=800&q=80" },
  // Tech & Gadgets
  { name: "Wireless Charging Pad", price: 39, category: "Tech & Gadgets", description: "Qi-certified 15W fast charger with anti-slip surface.", image: "https://images.unsplash.com/photo-1591290619762-877e0d6e2c20?w=800&q=80" },
  { name: "Noise-Cancelling Headphones", price: 149, category: "Tech & Gadgets", description: "Over-ear ANC headphones with 30-hour battery.", image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80" },
  // Home Office
  { name: "Adjustable Laptop Stand", price: 49, category: "Home Office", description: "Aluminum stand with 6 height settings, foldable.", image: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=800&q=80" },
  { name: "Ergonomic Desk Chair", price: 289, category: "Home Office", description: "Mesh-back chair with lumbar support and 4D armrests.", image: "https://images.unsplash.com/photo-1580480055273-228ff5388ef8?w=800&q=80" },
  // Stationery
  { name: "Hardcover Productivity Journal", price: 24, category: "Stationery", description: "Dotted A5 journal, 240 pages, lay-flat binding.", image: "https://images.unsplash.com/photo-1531346878377-a5be20888e57?w=800&q=80" },
  { name: "Premium Gel Pen Set (6-pack)", price: 18, category: "Stationery", description: "Smooth-flow black ink pens, 0.5mm tip.", image: "https://images.unsplash.com/photo-1583485088034-697b5bc36b92?w=800&q=80" },
  // Gift Cards
  { name: "Digital Gift Card — $25", price: 25, category: "Gift Cards", description: "Delivered by email. Redeemable on any RemoteSphere product.", image: "https://images.unsplash.com/photo-1607344645866-009c320b63e0?w=800&q=80" },
  { name: "Digital Gift Card — $100", price: 100, category: "Gift Cards", description: "Delivered by email. Redeemable on any RemoteSphere product.", image: "https://images.unsplash.com/photo-1513885535751-8b9238bd345a?w=800&q=80" },
];

function ensureSeededProducts() {
  if (typeof window === "undefined") return;
  const existing = read<Product>(PRODUCTS_KEY);
  // Seed once per version OR whenever the catalog is empty (e.g. previous
  // empty-seed bug, or first-ever visit). Admin deletions persist as long as
  // at least one product remains.
  if (localStorage.getItem(PRODUCTS_SEEDED_KEY) && existing.length > 0) return;
  const seeded: Product[] = DEFAULT_PRODUCTS.map((p) => ({ ...p, id: crypto.randomUUID() }));
  localStorage.setItem(PRODUCTS_KEY, JSON.stringify([...seeded, ...existing]));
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
    return read<Product>(PRODUCTS_KEY);
  },
  get: (id: string) => {
    ensureSeededProducts();
    return read<Product>(PRODUCTS_KEY).find((p) => p.id === id);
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

export const ADMIN_ACCESS_KEY = "0001";
export const ADMIN_SESSION_KEY = "rpg_admin_session";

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
