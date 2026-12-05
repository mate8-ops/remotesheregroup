import { describe, expect, it } from "vitest";
import {
  filterGithubCatalogJsonPaths,
  parseGithubProducts,
  parseGithubRawMediaUrl,
  prepareGithubProductImport,
} from "@/lib/github-products";

describe("GitHub product imports", () => {
  it("normalizes prices, stock, and repository media for review", () => {
    const [product] = parseGithubProducts({
      products: [{
        name: "Reborn Doll — Test",
        description: "A review sample",
        price: "$24.50",
        discountPriceCents: 1999,
        category: "Custom Dolls & Masks",
        stock: "4",
        image: "images/doll.jpg",
      }],
    }, (value) => `https://raw.githubusercontent.com/owner/repo/main/${value}`);

    expect(product).toMatchObject({
      price: 24.5,
      discountPrice: 19.99,
      stock: 4,
      image: "https://raw.githubusercontent.com/owner/repo/main/images/doll.jpg",
    });
  });

  it("supports title, compareAtPrice, doll categories, and gallery thumbnails", () => {
    const [product] = parseGithubProducts([{
      title: "Beautiful Baby Alanna",
      price: 119.99,
      compareAtPrice: 149.99,
      category: "Toddler Dolls",
      images: ["one.jpg", "two.jpg", "three.jpg"],
    }], (value) => `https://raw.githubusercontent.com/owner/repo/main/${value}`);

    expect(product).toMatchObject({
      name: "Beautiful Baby Alanna",
      price: 149.99,
      discountPrice: 119.99,
      category: "Custom Dolls & Masks",
      image: "https://raw.githubusercontent.com/owner/repo/main/one.jpg",
      images: [
        "https://raw.githubusercontent.com/owner/repo/main/two.jpg",
        "https://raw.githubusercontent.com/owner/repo/main/three.jpg",
      ],
    });
  });

  it("publishes selected products immediately and skips duplicate names", () => {
    const products = parseGithubProducts([
      { name: "Doll One", price: 10 },
      { name: "doll two", price: 20 },
      { name: "DOLL TWO", price: 20 },
    ]);
    const result = prepareGithubProductImport(products, ["DOLL ONE"], "admin-user-id");

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      name: "doll two",
      price_cents: 2000,
      is_active: true,
      created_by: "admin-user-id",
    });
    expect(result.skippedNames).toEqual(["Doll One", "DOLL TWO"]);
  });

  it("recognizes only raw GitHub media URLs for storage copying", () => {
    expect(parseGithubRawMediaUrl("https://raw.githubusercontent.com/owner/repo/main/images/doll.jpg")).toEqual({
      owner: "owner",
      repo: "repo",
      ref: "main",
      path: "images/doll.jpg",
    });
    expect(parseGithubRawMediaUrl("https://example.com/doll.jpg")).toBeNull();
  });

  it("rejects files containing more than 500 products", () => {
    const products = Array.from({ length: 501 }, (_, index) => ({ name: `Product ${index}` }));
    expect(() => parseGithubProducts(products)).toThrow();
  });

  it("detects catalog JSON files and excludes config or migration JSON files", () => {
    expect(filterGithubCatalogJsonPaths([
      "package.json",
      "tsconfig.json",
      "components.json",
      "firebase-applet-config.json",
      ".lovable/project.json",
      "drizzle/migrations/meta/0000_snapshot.json",
      "data/other.json",
      "src/atelier/github-catalog.json",
    ])).toEqual([
      "src/atelier/github-catalog.json",
      "data/other.json",
    ]);
  });
});
