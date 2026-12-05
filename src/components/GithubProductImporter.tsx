import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Download, Github, LoaderCircle, PackageOpen } from "lucide-react";
import { toast } from "sonner";
import {
  fetchGithubProducts,
  importGithubProducts,
  listGithubRepositories,
} from "@/lib/github-products.functions";
import type { GithubProductDraft } from "@/lib/github-products";

type Repository = {
  name: string;
  fullName: string;
  owner: string;
  defaultBranch: string;
  private: boolean;
};

type ReviewProduct = {
  key: string;
  product: GithubProductDraft;
};

export function GithubProductImporter({ onImported }: { onImported: () => void | Promise<void> }) {
  const listRepositories = useServerFn(listGithubRepositories);
  const fetchProducts = useServerFn(fetchGithubProducts);
  const importProducts = useServerFn(importGithubProducts);
  const [open, setOpen] = useState(false);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [accountLogin, setAccountLogin] = useState("");
  const [repositoryName, setRepositoryName] = useState("");
  const [path, setPath] = useState("products.json");
  const [products, setProducts] = useState<ReviewProduct[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<"repositories" | "fetch" | "import" | null>(null);
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);

  const repository = repositories.find((item) => item.fullName === repositoryName);
  const selectedCount = selected.size;
  const allSelected = products.length > 0 && selectedCount === products.length;
  const selectedProducts = useMemo(
    () => products.filter((item) => selected.has(item.key)).map((item) => item.product),
    [products, selected],
  );

  const loadRepositories = async () => {
    setBusy("repositories");
    setError(null);
    try {
      const result = await listRepositories();
      setRepositories(result.repositories);
      setAccountLogin(result.account.login);
      setRepositoryName((current) => current || result.repositories[0]?.fullName || "");
      if (!result.repositories.length) setError("No repositories were found in the connected GitHub account.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load GitHub repositories.");
    } finally {
      setBusy(null);
    }
  };

  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next && !repositories.length && busy !== "repositories") void loadRepositories();
  };

  const reviewProducts = async () => {
    if (!repository || !path.trim() || busy) return;
    setBusy("fetch");
    setError(null);
    setProducts([]);
    setSelected(new Set());
    try {
      const result = await fetchProducts({
        data: {
          owner: repository.owner,
          repo: repository.name,
          path: path.trim(),
          ref: repository.defaultBranch,
        },
      });
      const reviewItems = result.products.map((product, index) => ({
        key: `${index}:${product.name}`,
        product,
      }));
      setProducts(reviewItems);
      setSelected(new Set(reviewItems.map((item) => item.key)));
      toast.success(`Fetched ${reviewItems.length} products for review.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not fetch the product file.");
    } finally {
      setBusy(null);
    }
  };

  const toggleProduct = (key: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const importSelected = async () => {
    if (!selectedProducts.length || busy) return;
    setBusy("import");
    setError(null);
    setImportProgress({ done: 0, total: selectedProducts.length });
    let imported = 0;
    let mediaCopied = 0;
    const skippedNames: string[] = [];
    try {
      const chunkSize = 5;
      for (let index = 0; index < selectedProducts.length; index += chunkSize) {
        const chunk = selectedProducts.slice(index, index + chunkSize);
        const result = await importProducts({ data: { products: chunk } });
        imported += result.imported;
        mediaCopied += result.mediaCopied;
        skippedNames.push(...result.skippedNames);
        setImportProgress({ done: Math.min(index + chunkSize, selectedProducts.length), total: selectedProducts.length });
      }
      await onImported();
      toast.success(`Published ${imported} products (${mediaCopied} media files copied)${skippedNames.length ? `; skipped ${skippedNames.length} duplicates` : ""}.`);
      setProducts([]);
      setSelected(new Set());
      setOpen(false);
    } catch (cause) {
      await onImported();
      const reason = cause instanceof Error ? cause.message : "Could not import the selected products.";
      setError(`${reason}${imported ? ` ${imported} products were published before the interruption; retrying will skip them.` : ""}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={toggleOpen}
        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-xs font-bold hover:bg-muted"
        aria-expanded={open}
      >
        <Github className="size-4" aria-hidden="true" />
        {open ? "Close GitHub importer" : "Fetch products from GitHub"}
      </button>

      {open && (
        <div className="mt-3 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-5">
          <div>
            <h3 className="font-bold">Review GitHub products</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Choose a JSON file containing an array of products. Selected imports appear in the shop immediately.
            </p>
            {accountLogin && (
              <p className="mt-2 text-xs font-semibold text-accent">Connected GitHub account: @{accountLogin}</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <label className="space-y-1.5 text-xs font-semibold">
              <span>Repository</span>
              <select
                value={repositoryName}
                onChange={(event) => setRepositoryName(event.target.value)}
                disabled={busy !== null || !repositories.length}
                className="w-full px-3 py-2.5 rounded-lg bg-background border border-border"
                aria-label="GitHub repository"
              >
                {!repositories.length && <option value="">No repositories loaded</option>}
                {repositories.map((item) => (
                  <option key={item.fullName} value={item.fullName}>
                    {item.fullName}{item.private ? " (private)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 text-xs font-semibold">
              <span>JSON file path</span>
              <input
                value={path}
                onChange={(event) => setPath(event.target.value)}
                placeholder="products.json"
                maxLength={500}
                className="w-full px-3 py-2.5 rounded-lg bg-background border border-border"
              />
            </label>
            <button
              type="button"
              onClick={() => void reviewProducts()}
              disabled={!repository || !path.trim() || busy !== null}
              className="self-end inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
            >
              {busy === "fetch" ? <LoaderCircle className="size-4 animate-spin" /> : <PackageOpen className="size-4" />}
              {busy === "fetch" ? "Fetching…" : "Fetch for review"}
            </button>
          </div>

          <p className="text-xs text-muted-foreground">
            Supported fields: name, description, price (or priceCents), discountPrice, category, stock, image, images, videos, and url. Relative image paths are loaded from the same repository branch.
          </p>

          {error && (
            <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
              {!repositories.length && (
                <button type="button" onClick={() => void loadRepositories()} className="ml-2 font-bold underline">Retry</button>
              )}
            </div>
          )}
          {busy === "repositories" && <p className="text-sm text-muted-foreground">Loading your repositories…</p>}

          {products.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
                <p className="text-sm font-semibold" role="status">
                  {selectedCount} of {products.length} selected
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected(new Set(products.map((item) => item.key)))}
                    disabled={allSelected}
                    className="px-3 py-2 rounded-lg border border-border text-xs font-bold hover:bg-muted disabled:opacity-50"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(new Set())}
                    disabled={!selectedCount}
                    className="px-3 py-2 rounded-lg border border-border text-xs font-bold hover:bg-muted disabled:opacity-50"
                  >
                    Clear selection
                  </button>
                  <button
                    type="button"
                    onClick={() => void importSelected()}
                    disabled={!selectedCount || busy !== null}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
                  >
                    {busy === "import" ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
                    {busy === "import" ? `Importing ${importProgress.done}/${importProgress.total}…` : `Import selected (${selectedCount})`}
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {products.map(({ key, product }) => {
                  const checked = selected.has(key);
                  return (
                    <article key={key} className={`rounded-xl border bg-background p-3 ${checked ? "border-accent" : "border-border"}`}>
                      <label className="flex cursor-pointer items-start gap-2 font-semibold text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProduct(key)}
                          className="mt-0.5 size-4 shrink-0 accent-accent"
                          aria-label={`Select ${product.name}`}
                        />
                        <span className="flex-1">{product.name}</span>
                        {checked && <Check className="size-4 shrink-0 text-accent" aria-hidden="true" />}
                      </label>
                      {product.image && <ReviewImage src={product.image} name={product.name} />}
                      <p className="mt-3 text-sm font-bold text-accent">
                        {product.price <= 0 ? "Price on request" : `$${product.price.toFixed(2)}`}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {product.category || "Uncategorized"} · Stock: {product.stock ?? "Unlimited"}
                      </p>
                      <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">
                        {product.description || "No description provided."}
                      </p>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ReviewImage({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="mt-3 flex aspect-square w-full items-center justify-center rounded-lg bg-muted p-4 text-center text-xs text-muted-foreground">
        Preview unavailable. The image will be copied into store storage on import.
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      onError={() => setFailed(true)}
      className="mt-3 aspect-square w-full rounded-lg object-cover bg-muted"
    />
  );
}
