import { z } from "zod";
import type { ProductCategory } from "@/lib/store";

export const GITHUB_PRODUCT_CATEGORIES = [
  "Motorcycles",
  "Apparel",
  "Accessories",
  "Tech & Gadgets",
  "Home Office",
  "Stationery",
  "Custom Dolls & Masks",
] as const satisfies readonly ProductCategory[];

const categorySchema = z.enum(GITHUB_PRODUCT_CATEGORIES);
const priceInput = z.union([z.number(), z.string()]).optional();
const stockInput = z.union([z.number(), z.string()]).nullish();
const mediaInput = z.string().trim().min(1).max(2048);

const rawGithubProductSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(5000).optional(),
  price: priceInput,
  priceCents: z.number().int().nonnegative().max(100_000_000).optional(),
  discountPrice: priceInput,
  discountPriceCents: z.number().int().nonnegative().max(100_000_000).optional(),
  compareAtPrice: priceInput,
  category: z.string().trim().min(1).max(100).optional(),
  stock: stockInput,
  image: mediaInput.optional(),
  images: z.array(mediaInput).max(12).optional(),
  videos: z.array(mediaInput).max(6).optional(),
  url: mediaInput.optional(),
}).passthrough().refine((product) => Boolean(product.name || product.title), {
  message: "Each product needs a name or title.",
});

const httpUrlSchema = z.string().max(2048).refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}, "Must be an HTTP or HTTPS URL");

export const githubProductDraftSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().max(5000),
  price: z.number().nonnegative().max(1_000_000),
  discountPrice: z.number().nonnegative().max(1_000_000).nullable(),
  category: categorySchema.nullable(),
  stock: z.number().int().nonnegative().max(1_000_000).nullable(),
  image: httpUrlSchema.nullable(),
  images: z.array(httpUrlSchema).max(12),
  videos: z.array(httpUrlSchema).max(6),
  url: httpUrlSchema.nullable(),
});

export type GithubProductDraft = z.infer<typeof githubProductDraftSchema>;

function parseDollars(value: number | string | undefined, label: string): number | null {
  if (value === undefined || (typeof value === "string" && !value.trim())) return null;
  const amount = typeof value === "number"
    ? value
    : Number(value.replace(/[$,\s]/g, ""));
  if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000) {
    throw new Error(`${label} must be a positive amount no greater than $1,000,000.`);
  }
  return amount;
}

function parseStock(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return null;
  const stock = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) {
    throw new Error("Stock must be a whole number from 0 to 1,000,000.");
  }
  return stock;
}

function normalizeCategory(value: string | undefined): ProductCategory | null {
  if (!value) return null;
  if ((GITHUB_PRODUCT_CATEGORIES as readonly string[]).includes(value)) {
    return value as ProductCategory;
  }
  if (/doll|mask|reborn|silicone|newborn|infant|toddler|limited edition|play-grade/i.test(value)) {
    return "Custom Dolls & Masks";
  }
  if (/clothing|accessor/i.test(value)) return "Accessories";
  return null;
}

function absoluteHttpUrl(value: string): string {
  return httpUrlSchema.parse(value);
}

export type GithubMediaResolver = (value: string) => string;

export function parseGithubRawMediaUrl(value: string): { owner: string; repo: string; ref: string; path: string } | null {
  try {
    const url = new URL(value);
    if (url.hostname !== "raw.githubusercontent.com") return null;
    const [owner, repo, ref, ...pathParts] = url.pathname.split("/").slice(1).map(decodeURIComponent);
    const path = pathParts.join("/");
    if (!owner || !repo || !ref || !path) return null;
    return { owner, repo, ref, path };
  } catch {
    return null;
  }
}

const IGNORED_JSON_DIRS = /(^|\/)(\.lovable|\.github|\.vscode|node_modules|drizzle|dist|build)\//i;
const IGNORED_JSON_FILES = /^(package(-lock)?|tsconfig(\.[^/]+)?|jsconfig|components|metadata|vercel|netlify|biome|deno|firebase-[^/]+|\.eslintrc|\.prettierrc)\.json$/i;
const PRIORITY_JSON_PATTERN = /(product|catalog|catalogue|doll|item|inventory|store|shop|merch)/i;

/** Filters repository paths to likely product JSON files, prioritizing catalog-like names. */
export function filterGithubCatalogJsonPaths(paths: string[]): string[] {
  const candidates = paths.filter((path) => {
    if (!path.toLowerCase().endsWith(".json")) return false;
    if (IGNORED_JSON_DIRS.test(path)) return false;
    const fileName = path.split("/").pop() ?? path;
    if (IGNORED_JSON_FILES.test(fileName)) return false;
    return true;
  });
  return [...new Set(candidates)].sort((a, b) => {
    const aPriority = PRIORITY_JSON_PATTERN.test(a) ? 0 : 1;
    const bPriority = PRIORITY_JSON_PATTERN.test(b) ? 0 : 1;
    return aPriority !== bPriority ? aPriority - bPriority : a.localeCompare(b);
  }).slice(0, 100);
}

/**
 * Accepts either a JSON array or { "products": [...] } and converts it to the
 * single review/import shape used by the admin UI and server function.
 */
export function parseGithubProducts(
  input: unknown,
  resolveMedia: GithubMediaResolver = absoluteHttpUrl,
): GithubProductDraft[] {
  const candidate = Array.isArray(input)
    ? input
    : input && typeof input === "object" && Array.isArray((input as { products?: unknown }).products)
      ? (input as { products: unknown[] }).products
      : null;
  if (!candidate) throw new Error("The JSON file must contain a product array or a products array.");
  const rawProducts = z.array(rawGithubProductSchema).min(1).max(500).parse(candidate);

  return rawProducts.map((product, index) => {
    const productName = product.name ?? product.title ?? "Unnamed product";
    try {
      const sellingPrice = product.priceCents !== undefined
        ? product.priceCents / 100
        : parseDollars(product.price, "Price") ?? 0;
      const compareAtPrice = parseDollars(product.compareAtPrice, "Compare-at price");
      const hasCompareAtDiscount = compareAtPrice !== null && compareAtPrice > sellingPrice;
      const discountPrice = hasCompareAtDiscount
        ? sellingPrice
        : product.discountPriceCents !== undefined
          ? product.discountPriceCents / 100
          : parseDollars(product.discountPrice, "Discount price");
      const sourceImages = (product.images ?? []).map((value) => absoluteHttpUrl(resolveMedia(value)));
      const mainImage = product.image
        ? absoluteHttpUrl(resolveMedia(product.image))
        : sourceImages[0] ?? null;
      const galleryImages = product.image ? sourceImages : sourceImages.slice(1);

      return githubProductDraftSchema.parse({
        name: productName,
        description: product.description ?? "",
        price: hasCompareAtDiscount ? compareAtPrice : sellingPrice,
        discountPrice,
        category: normalizeCategory(product.category),
        stock: parseStock(product.stock),
        image: mainImage,
        images: galleryImages,
        videos: (product.videos ?? []).map((value) => absoluteHttpUrl(resolveMedia(value))),
        url: product.url ? absoluteHttpUrl(product.url) : null,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Invalid product data";
      throw new Error(`Product ${index + 1} (${productName}): ${reason}`);
    }
  });
}

export type ImportedProductRow = {
  name: string;
  description: string;
  price_cents: number;
  discount_price_cents: number | null;
  category: ProductCategory | null;
  stock: number | null;
  image: string | null;
  images: string[];
  videos: string[];
  url: string | null;
  is_active: true;
  created_by: string;
};

/** Skips duplicate names case-insensitively and publishes approved imports. */
export function prepareGithubProductImport(
  products: GithubProductDraft[],
  existingNames: Iterable<string>,
  userId: string,
): { rows: ImportedProductRow[]; skippedNames: string[] } {
  const seen = new Set([...existingNames].map((name) => name.trim().toLocaleLowerCase()));
  const rows: ImportedProductRow[] = [];
  const skippedNames: string[] = [];

  for (const product of products) {
    const normalizedName = product.name.trim().toLocaleLowerCase();
    if (seen.has(normalizedName)) {
      skippedNames.push(product.name);
      continue;
    }
    seen.add(normalizedName);
    rows.push({
      name: product.name,
      description: product.description,
      price_cents: Math.round(product.price * 100),
      discount_price_cents: product.discountPrice === null ? null : Math.round(product.discountPrice * 100),
      category: product.category,
      stock: product.stock,
      image: product.image,
      images: product.images,
      videos: product.videos,
      url: product.url,
      is_active: true,
      created_by: userId,
    });
  }

  return { rows, skippedNames };
}
