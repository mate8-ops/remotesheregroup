// Hybrid store: products and job applications live in Lovable Cloud so they
// sync across devices. Jobs, inquiries, settings and admin session helpers
// remain client-side. The product/application APIs keep their synchronous
// `.list()` surface (backed by an in-memory cache) so existing callers don't
// need to change — writes are fire-and-forget against Supabase and the UI
// re-renders via the existing `rpg:store-update` event after the refresh.

import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

export const PRODUCT_CATEGORIES = [
  "Motorcycles",
  "Apparel",
  "Accessories",
  "Tech & Gadgets",
  "Home Office",
  "Stationery",
  "Custom Dolls & Masks",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export type Product = {
  id: string;
  name: string;
  price: number;
  /** Optional sale price. When set, this is the price charged to shoppers; `price` is shown crossed out. */
  discountPrice?: number | null;
  description?: string;
  category?: ProductCategory;
  image?: string;
  images?: string[];
  videos?: string[];
  stock?: number | null;
  url?: string;
  /** Hidden products remain visible to admins but are not shown to shoppers. */
  isActive?: boolean;
  createdBy?: string | null;
};

/** Effective price shoppers pay: discount price if set & lower, else regular price. */
export function effectivePrice(p: { price: number; discountPrice?: number | null }) {
  const d = p.discountPrice;
  return d != null && d >= 0 && d < p.price ? d : p.price;
}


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

export type AppDocument = {
  name: string;
  /** Path in the `application-docs` bucket. */
  path: string;
  /** MIME or coarse "image" | "pdf" | "doc". */
  kind: string;
  size?: number;
};

export type ApplicationStatus =
  | "submitted"
  | "under_review"
  | "interview"
  | "accepted"
  | "rejected";

export type Application = {
  id: string;
  userId?: string | null;
  roleId: string;
  roleTitle: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  createdAt: string;
  status: ApplicationStatus;
  adminNote?: string | null;
  documents: AppDocument[];
  cityState?: string;
  country?: string;
  workSchedule?: string;
  startDate?: string;
  desiredSalary?: string;
  hasRemoteExperience?: string;
  recentEmployer?: string;
  jobTitle?: string;
  yearsExperience?: string;
  relevantSkills?: string;
  hasInternetAndComputer?: string;
  legallyAuthorized?: string;
  /** @deprecated kept for backwards compatibility */
  resumeName?: string;
  /** @deprecated kept for backwards compatibility */
  idName?: string;
  agreedNoGuarantee?: boolean;
  agreedAccurate?: boolean;
};

export type Settings = { shopEnabled: boolean };

const JOBS_KEY = "rpg_jobs_v1";
const INQUIRIES_KEY = "rpg_inquiries_v1";
const SETTINGS_KEY = "rpg_settings_v1";

function emit() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("rpg:store-update"));
}

function read<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch { return []; }
}
function write<T>(key: string, items: T[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(items));
  emit();
}

// ============= PRODUCTS (cloud) =============
const PRODUCTS_CACHE_KEY = "rpg_products_cache_v1";

function readCachedProducts(): Product[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PRODUCTS_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Product[]) : [];
  } catch { return []; }
}
function writeCachedProducts(items: Product[]) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify(items)); } catch {}
}

let productsCache: Product[] = readCachedProducts();
let productsLoaded = productsCache.length > 0;
let productsLoading: Promise<void> | null = null;
let productsError: string | null = null;
let productsNextRetryAt = 0;

// NOTE: `image` is intentionally excluded — it can be megabytes of base64
// per row and makes the list query time out. Thumbnails are lazy-fetched
// per visible card via `useProductImage()` below.
const PRODUCT_LIST_COLUMNS =
  "id,name,price_cents,discount_price_cents,description,category,stock,url,is_active,created_by,created_at";

async function doLoadProducts() {
  try {
    const { data, error } = await supabase
      .from("products")
      .select(PRODUCT_LIST_COLUMNS)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (error) {
      console.error("[products] load", error);
      productsError = error.message || "Failed to load products";
      productsNextRetryAt = Date.now() + 45_000;
      emit();
      return;
    }
    productsError = null;
    productsNextRetryAt = 0;
    productsCache = (data ?? []).map(rowToProduct);
    productsLoaded = true;
    writeCachedProducts(productsCache);
    emit();
  } catch (e: any) {
    console.error("[products] load exception", e);
    productsError = e?.message || "Network error loading products";
    productsNextRetryAt = Date.now() + 45_000;
    emit();
  }
}

async function loadProductsOnce(force = false) {
  if (productsLoading) return productsLoading;
  if (!force && productsNextRetryAt > Date.now()) return;
  productsLoading = doLoadProducts().finally(() => { productsLoading = null; });
  return productsLoading;
}

// Kick off a background fetch + realtime subscription on the client.
if (typeof window !== "undefined") {
  void loadProductsOnce();

  // Realtime: re-fetch on any change so all open clients stay in sync.
  try {
    supabase
      .channel("products-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => { void loadProductsOnce(true); },
      )
      .subscribe();
  } catch (e) {
    console.warn("[products] realtime subscribe failed", e);
  }
}

// ----- Lazy product image loader -----
// The list query no longer fetches the (possibly huge base64) `image` column.
// Cards call useProductImage(id) which batches requests across the tick and
// caches results so each image is fetched exactly once per session.
const imageCache = new Map<string, string | null>();
const imageWaiters = new Map<string, ((v: string | null) => void)[]>();
let imageQueue = new Set<string>();
let imageFlushTimer: ReturnType<typeof setTimeout> | null = null;

async function flushImageQueue() {
  imageFlushTimer = null;
  const ids = Array.from(imageQueue);
  imageQueue = new Set();
  if (!ids.length) return;
  // chunk to keep response sizes sane
  const CHUNK = 12;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const slice = ids.slice(i, i + CHUNK);
    try {
      const { data, error } = await supabase
        .from("products")
        .select("id,image")
        .in("id", slice);
      if (error) throw error;
      const got = new Map<string, string | null>();
      (data ?? []).forEach((r: any) => got.set(r.id, r.image ?? null));
      for (const id of slice) {
        const v = got.has(id) ? got.get(id)! : null;
        imageCache.set(id, v);
        const ws = imageWaiters.get(id);
        imageWaiters.delete(id);
        ws?.forEach((fn) => fn(v));
      }
    } catch (e) {
      console.warn("[products] image batch failed", e);
      for (const id of slice) {
        const ws = imageWaiters.get(id);
        imageWaiters.delete(id);
        ws?.forEach((fn) => fn(null));
      }
    }
  }
}

function requestImage(id: string): Promise<string | null> {
  if (imageCache.has(id)) return Promise.resolve(imageCache.get(id)!);
  return new Promise((resolve) => {
    const arr = imageWaiters.get(id) ?? [];
    arr.push(resolve);
    imageWaiters.set(id, arr);
    imageQueue.add(id);
    if (!imageFlushTimer) imageFlushTimer = setTimeout(flushImageQueue, 60);
  });
}

export function useProductImage(id: string | undefined): string | null | undefined {
  const [src, setSrc] = useState<string | null | undefined>(() =>
    id && imageCache.has(id) ? imageCache.get(id)! : undefined,
  );
  useEffect(() => {
    if (!id) { setSrc(null); return; }
    if (imageCache.has(id)) { setSrc(imageCache.get(id)!); return; }
    let cancelled = false;
    setSrc(undefined);
    requestImage(id).then((v) => { if (!cancelled) setSrc(v); });
    return () => { cancelled = true; };
  }, [id]);
  return src;
}




function rowToProduct(r: any): Product {
  return {
    id: r.id,
    name: r.name,
    price: (r.price_cents ?? 0) / 100,
    discountPrice: r.discount_price_cents == null ? null : r.discount_price_cents / 100,
    description: r.description ?? undefined,
    category: (r.category ?? undefined) as ProductCategory | undefined,
    image: r.image ?? undefined,
    images: r.images ?? [],
    videos: r.videos ?? [],
    stock: r.stock,
    url: r.url ?? undefined,
    isActive: r.is_active ?? true,
    createdBy: r.created_by ?? null,
  };

}

function safeMediaUrl(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed || trimmed.startsWith("data:")) return null;
  return trimmed;
}

function safeMediaList(values: string[] | undefined): string[] {
  return (values ?? []).map(safeMediaUrl).filter((v): v is string => Boolean(v));
}

function productToRow(p: Partial<Omit<Product, "id">>) {
  const row: Record<string, any> = {};
  if (p.name !== undefined) row.name = p.name;
  if (p.price !== undefined) row.price_cents = Math.round((p.price || 0) * 100);
  if (p.discountPrice !== undefined)
    row.discount_price_cents = p.discountPrice == null ? null : Math.round(p.discountPrice * 100);
  if (p.description !== undefined) row.description = p.description ?? null;
  if (p.category !== undefined) row.category = p.category ?? null;
  if (p.image !== undefined) row.image = safeMediaUrl(p.image);
  if (p.images !== undefined) row.images = safeMediaList(p.images);
  if (p.videos !== undefined) row.videos = safeMediaList(p.videos);
  if (p.stock !== undefined) row.stock = p.stock;
  if (p.url !== undefined) row.url = p.url ?? null;
  if (p.isActive !== undefined) row.is_active = p.isActive;
  return row;
}

async function refreshProducts() {
  return loadProductsOnce(true);
}


async function fetchFullProduct(id: string): Promise<Product | undefined> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) { console.error("[products] getFull", error); return undefined; }
  return data ? rowToProduct(data) : undefined;
}

export type DeletedProduct = Product & { deletedAt: string };

async function listDeletedProductsImpl(): Promise<DeletedProduct[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });
  if (error) { console.error("[products] listDeleted", error); return []; }
  return (data ?? []).map((r: any) => ({ ...rowToProduct(r), deletedAt: r.deleted_at as string }));
}

function ensureProductsLoaded() {
  if (productsLoaded || productsLoading || typeof window === "undefined") return;
  void loadProductsOnce();
}

export const productsStore = {
  list: (): Product[] => {
    ensureProductsLoaded();
    return productsCache;
  },
  get: (id: string) => {
    ensureProductsLoaded();
    return productsCache.find((p) => p.id === id);
  },
  isLoading: () => !productsLoaded && (productsLoading != null || productsCache.length === 0),
  lastError: () => productsError,
  refresh: () => refreshProducts(),
  getFull: (id: string) => fetchFullProduct(id),
  add: async (p: Omit<Product, "id">) => {
    const { data: u } = await supabase.auth.getUser();
    const row = { ...productToRow(p), created_by: u.user?.id ?? null };
    const { error } = await supabase.from("products").insert(row as any);
    if (error) { console.error("[products] add", error); throw error; }
    await refreshProducts();
  },
  update: async (id: string, patch: Partial<Omit<Product, "id">>) => {
    const { error } = await supabase.from("products").update(productToRow(patch) as any).eq("id", id);
    if (error) { console.error("[products] update", error); throw error; }
    await refreshProducts();
  },
  remove: async (id: string) => {
    const { error } = await supabase.from("products").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    if (error) { console.error("[products] remove", error); throw error; }
    await refreshProducts();
  },
  listDeleted: () => listDeletedProductsImpl(),
  restore: async (id: string) => {
    const { error } = await supabase.from("products").update({ deleted_at: null } as any).eq("id", id);
    if (error) { console.error("[products] restore", error); throw error; }
    await refreshProducts();
  },
  purge: async (id: string) => {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) { console.error("[products] purge", error); throw error; }
  },
};


// ============= APPLICATIONS (cloud) =============
let appsCache: Application[] = [];
let appsLoaded = false;
let appsLoading: Promise<void> | null = null;
let appsNextRetryAt = 0;

function rowToApp(r: any): Application {
  return {
    id: r.id,
    userId: r.user_id,
    roleId: r.role_id ?? "",
    roleTitle: r.role_title,
    name: r.name,
    email: r.email,
    phone: r.phone ?? "",
    message: r.message ?? "",
    createdAt: r.created_at,
    status: (r.status ?? "submitted") as ApplicationStatus,
    adminNote: r.admin_note,
    documents: Array.isArray(r.documents) ? (r.documents as AppDocument[]) : [],
    cityState: r.city_state ?? undefined,
    country: r.country ?? undefined,
    workSchedule: r.work_schedule ?? undefined,
    startDate: r.start_date ?? undefined,
    desiredSalary: r.desired_salary ?? undefined,
    hasRemoteExperience: r.has_remote_experience ?? undefined,
    recentEmployer: r.recent_employer ?? undefined,
    jobTitle: r.job_title ?? undefined,
    yearsExperience: r.years_experience ?? undefined,
    relevantSkills: r.relevant_skills ?? undefined,
    hasInternetAndComputer: r.has_internet_and_computer ?? undefined,
    legallyAuthorized: r.legally_authorized ?? undefined,
    agreedNoGuarantee: r.agreed_no_guarantee ?? undefined,
    agreedAccurate: r.agreed_accurate ?? undefined,
  };
}

async function doRefreshApplications() {
  const { data, error } = await supabase
    .from("applications")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[applications] refresh", error);
    appsNextRetryAt = Date.now() + 45_000;
    return;
  }
  appsNextRetryAt = 0;
  appsCache = (data ?? []).map(rowToApp);
  appsLoaded = true;
  emit();
}

async function refreshApplications(force = true) {
  if (appsLoading) return appsLoading;
  if (!force && appsNextRetryAt > Date.now()) return;
  appsLoading = doRefreshApplications().finally(() => { appsLoading = null; });
  return appsLoading;
}

export type DeletedApplication = Application & { deletedAt: string };

async function listDeletedApplicationsImpl(): Promise<DeletedApplication[]> {
  const { data, error } = await supabase
    .from("applications")
    .select("*")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });
  if (error) { console.error("[applications] listDeleted", error); return []; }
  return (data ?? []).map((r: any) => ({ ...rowToApp(r), deletedAt: r.deleted_at as string }));
}
function ensureAppsLoaded() {
  if (appsLoaded || appsLoading || typeof window === "undefined") return;
  void refreshApplications(false);
}

export type NewApplicationInput = Omit<Application, "id" | "createdAt" | "status" | "adminNote" | "documents" | "userId"> & {
  userId?: string | null;
  documents?: AppDocument[];
};

export const applicationsStore = {
  list: (): Application[] => {
    ensureAppsLoaded();
    return appsCache;
  },
  refresh: () => refreshApplications(),
  add: async (a: NewApplicationInput) => {
    const row = {
      user_id: a.userId ?? null,
      role_id: a.roleId,
      role_title: a.roleTitle,
      name: a.name,
      email: a.email,
      phone: a.phone,
      message: a.message,
      city_state: a.cityState ?? null,
      country: a.country ?? null,
      work_schedule: a.workSchedule ?? null,
      start_date: a.startDate ?? null,
      desired_salary: a.desiredSalary ?? null,
      has_remote_experience: a.hasRemoteExperience ?? null,
      recent_employer: a.recentEmployer ?? null,
      job_title: a.jobTitle ?? null,
      years_experience: a.yearsExperience ?? null,
      relevant_skills: a.relevantSkills ?? null,
      has_internet_and_computer: a.hasInternetAndComputer ?? null,
      legally_authorized: a.legallyAuthorized ?? null,
      agreed_no_guarantee: a.agreedNoGuarantee ?? false,
      agreed_accurate: a.agreedAccurate ?? false,
      documents: (a.documents ?? []) as any,
    };
    const id = crypto.randomUUID();
    const { error } = await supabase.from("applications").insert({ ...row, id });
    if (error) { console.error("[applications] add", error); throw error; }
    await refreshApplications();
    return id;
  },
  updateStatus: async (id: string, status: ApplicationStatus, adminNote?: string | null) => {
    const patch: Record<string, any> = { status };
    if (adminNote !== undefined) patch.admin_note = adminNote;
    const { error } = await supabase.from("applications").update(patch as any).eq("id", id);
    if (error) { console.error("[applications] updateStatus", error); throw error; }
    await refreshApplications();
  },
  remove: async (id: string) => {
    // Soft-delete to recycle bin.
    const { error } = await supabase.from("applications").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    if (error) { console.error("[applications] remove", error); throw error; }
    await refreshApplications();
  },
  listDeleted: () => listDeletedApplicationsImpl(),
  restore: async (id: string) => {
    const { error } = await supabase.from("applications").update({ deleted_at: null } as any).eq("id", id);
    if (error) { console.error("[applications] restore", error); throw error; }
    await refreshApplications();
  },
  purge: async (id: string) => {
    const { error } = await supabase.from("applications").delete().eq("id", id);
    if (error) { console.error("[applications] purge", error); throw error; }
  },
};

// Subscribe to auth changes so caches reload as the right role.
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange(() => {
    productsLoaded = false;
    appsLoaded = false;
    if (window.location.pathname.startsWith("/shop") || window.location.pathname.startsWith("/uradmin")) {
      ensureProductsLoaded();
    }
    if (window.location.pathname.startsWith("/applications") || window.location.pathname.startsWith("/uradmin")) {
      ensureAppsLoaded();
    }
  });

  // Silent background refresh — keeps data fresh without unmounting the page.
  const silentRefresh = () => {
    if (document.hidden) return;
    if (productsLoaded || window.location.pathname.startsWith("/shop") || window.location.pathname.startsWith("/uradmin")) {
      void loadProductsOnce(false);
    }
    if (appsLoaded || window.location.pathname.startsWith("/applications") || window.location.pathname.startsWith("/uradmin")) {
      void refreshApplications(false);
    }
  };
  // Refresh when the tab regains focus / becomes visible.
  window.addEventListener("focus", silentRefresh);
  document.addEventListener("visibilitychange", silentRefresh);
  // And every 30s while the tab is open & visible.
  setInterval(silentRefresh, 30_000);
}

// ============= JOBS (local) =============
export const jobsStore = {
  list: () => read<Job>(JOBS_KEY),
  add: (j: Omit<Job, "id">) => {
    const items = read<Job>(JOBS_KEY);
    items.unshift({ ...j, id: crypto.randomUUID() });
    write(JOBS_KEY, items);
  },
  update: (id: string, patch: Partial<Omit<Job, "id">>) => {
    write(JOBS_KEY, read<Job>(JOBS_KEY).map((j) => (j.id === id ? { ...j, ...patch } : j)));
  },
  remove: (id: string) => {
    write(JOBS_KEY, read<Job>(JOBS_KEY).filter((j) => j.id !== id));
  },
};

// ============= INQUIRIES (local) =============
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

// ============= SETTINGS =============
const DEFAULT_SETTINGS: Settings = { shopEnabled: true };
export const settingsStore = {
  get: (): Settings => {
    if (typeof window === "undefined") return DEFAULT_SETTINGS;
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Settings) } : DEFAULT_SETTINGS;
    } catch { return DEFAULT_SETTINGS; }
  },
  set: (patch: Partial<Settings>) => {
    if (typeof window === "undefined") return;
    const next = { ...settingsStore.get(), ...patch };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    emit();
  },
};

// ============= ADMIN SESSION =============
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
/** @deprecated */
export const ADMIN_ACCESS_KEY = "0001";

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
