import { useEffect, useMemo, useState } from "react";
import { previewGithubMedia } from "@/lib/github-products.functions";
import { useServerFn } from "@tanstack/react-start";
import { Check, Download, LoaderCircle, PackageOpen, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  fetchGithubProducts,
  importGithubProducts,
  listGithubJsonFiles,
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
  const listJsonFiles = useServerFn(listGithubJsonFiles);
  const fetchProducts = useServerFn(fetchGithubProducts);
  const importProducts = useServerFn(importGithubProducts);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [accountLogin, setAccountLogin] = useState("");
  const [repositoryName, setRepositoryName] = useState("");
  const [jsonFiles, setJsonFiles] = useState<string[]>([]);
  const [path, setPath] = useState("products.json");
  const [products, setProducts] = useState<ReviewProduct[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<"repositories" | "files" | "fetch" | "import" | null>(null);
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

  useEffect(() => {
    void loadRepositories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!repository) {
      setJsonFiles([]);
      return;
    }
    let cancelled = false;
    setBusy("files");
    setError(null);
    setProducts([]);
    setSelected(new Set());
    listJsonFiles({
      data: {
        owner: repository.owner,
        repo: repository.name,
        ref: repository.defaultBranch,
      },
    })
      .then((result) => {
        if (cancelled) return;
        setJsonFiles(result.files);
        setPath(result.files[0] ?? "products.json");
      })
      .catch((cause) => {
        if (cancelled) return;
        setJsonFiles([]);
        setError(cause instanceof Error ? cause.message : "Could not scan JSON files in this repository.");
      })
      .finally(() => {
        if (!cancelled) setBusy((current) => (current === "files" ? null : current));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repository?.fullName]);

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
    } catch (cause) {
      await onImported();
      const reason = cause instanceof Error ? cause.message : "Could not import the selected products.";
      setError(`${reason}${imported ? ` ${imported} products were published before the interruption; retrying will skip them.` : ""}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Select repository &amp; product file</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Pick a repository and a JSON product catalog file to review items before publishing them to the shop.
          </p>
          {accountLogin && (
            <p className="mt-2 text-xs font-semibold text-accent">Connected GitHub account: @{accountLogin}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void loadRepositories()}
          disabled={busy !== null}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs font-bold hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw className={`size-3.5 ${busy === "repositories" ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh repositories
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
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

        <div className="space-y-1.5 text-xs font-semibold">
          <label htmlFor="github-json-path" className="block">JSON file path</label>
          {jsonFiles.length > 0 && (
            <select
              value={jsonFiles.includes(path) ? path : ""}
              onChange={(event) => {
                if (event.target.value) setPath(event.target.value);
              }}
              disabled={busy !== null}
              aria-label="Detected JSON files"
              className="w-full px-3 py-2.5 rounded-lg bg-background border border-border mb-2"
            >
              {jsonFiles.map((file) => (
                <option key={file} value={file}>{file}</option>
              ))}
              {!jsonFiles.includes(path) && <option value="">Custom path</option>}
            </select>
          )}
          <input
            id="github-json-path"
            value={path}
            onChange={(event) => setPath(event.target.value)}
            placeholder="src/atelier/github-catalog.json"
            maxLength={500}
            className="w-full px-3 py-2.5 rounded-lg bg-background border border-border"
          />
        </div>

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

      {busy === "files" && (
        <p className="text-xs text-muted-foreground">Scanning repository for product JSON files…</p>
      )}
      {repository && busy !== "files" && busy !== "repositories" && jsonFiles.length === 0 && !error && (
        <p className="text-xs text-muted-foreground">
          No product JSON files were detected in {repository.fullName}. Select another repository or type an exact JSON file path above.
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        Supported fields: name (or title), description, price (or priceCents), discountPrice (or compareAtPrice), category, stock, image, images, videos, and url. Relative image paths are copied into store storage when imported.
      </p>

      {error && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive break-words">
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
    </section>
  );
}

function ReviewImage({ src, name }: { src: string; name: string }) {
  const preview = useServerFn(previewGithubMedia);
  const isGithub = /^https:\/\/raw\.githubusercontent\.com\//.test(src);
  const [resolved, setResolved] = useState<string | null>(isGithub ? null : src);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!isGithub) return;
    let active = true;
    preview({ data: { url: src } })
      .then((result) => {
        if (!active) return;
        if (result.dataUrl) setResolved(result.dataUrl);
        else setFailed(true);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [src, isGithub, preview]);
  if (failed) {
    return (
      <div className="mt-3 flex aspect-square w-full items-center justify-center rounded-lg bg-muted p-4 text-center text-xs text-muted-foreground">
        Image not found in this repository.
      </div>
    );
  }
  if (!resolved) {
    return (
      <div className="mt-3 flex aspect-square w-full animate-pulse items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">
        Loading image…
      </div>
    );
  }
  return (
    <img
      src={resolved}
      alt={name}
      loading="lazy"
      onError={() => setFailed(true)}
      className="mt-3 aspect-square w-full rounded-lg object-cover bg-muted"
    />
  );
}
