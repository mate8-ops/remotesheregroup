import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  filterGithubCatalogJsonPaths,
  githubProductDraftSchema,
  parseGithubProducts,
  parseGithubRawMediaUrl,
  prepareGithubProductImport,
} from "@/lib/github-products";

const repositorySchema = z.object({
  name: z.string(),
  full_name: z.string(),
  default_branch: z.string(),
  private: z.boolean(),
  owner: z.object({ login: z.string() }),
});

const githubUserSchema = z.object({ login: z.string() });

const fileSchema = z.object({
  type: z.literal("file"),
  encoding: z.literal("base64"),
  content: z.string(),
  size: z.number().nonnegative(),
});

const mediaFileSchema = z.object({
  type: z.literal("file"),
  encoding: z.string(),
  content: z.string().optional(),
  size: z.number().nonnegative(),
  sha: z.string(),
});

const blobSchema = z.object({
  encoding: z.literal("base64"),
  content: z.string(),
  size: z.number().nonnegative(),
});

const gitTreeSchema = z.object({
  tree: z.array(z.object({
    path: z.string(),
    type: z.string(),
  })),
});

const repositoryRefInput = z.object({
  owner: z.string().regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/),
  repo: z.string().regex(/^[a-zA-Z0-9._-]{1,100}$/),
  ref: z.string().trim().min(1).max(200),
});

const repositoryInput = z.object({
  owner: z.string().regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/),
  repo: z.string().regex(/^[a-zA-Z0-9._-]{1,100}$/),
  path: z.string().trim().min(1).max(500).refine((path) => {
    return !path.startsWith("/") && !path.split("/").some((part) => !part || part === "." || part === "..");
  }, "Enter a safe file path such as products.json"),
  ref: z.string().trim().min(1).max(200),
});

async function assertAdmin(supabase: any, userId: string) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !isAdmin) throw new Error("Only an admin can import products from GitHub.");
}

async function githubRequest(path: string): Promise<unknown> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const githubKey = process.env["GITHUB_API_KEY"];
  if (!lovableKey || !githubKey) {
    throw new Error("GitHub is not connected. Link the GitHub connection and try again.");
  }

  const response = await fetch(`https://connector-gateway.lovable.dev/github/${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": githubKey,
    },
    redirect: "manual",
  });
  const body = await response.text();
  if (!response.ok) {
    console.error(`GitHub request failed [${response.status}]: ${body}`);
    throw new Error(`GitHub request failed [${response.status}]: ${body.slice(0, 1200)}`);
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error("GitHub returned an unreadable response.");
  }
}

const MEDIA_CONTENT_TYPES: Record<string, string> = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  mov: "video/quicktime",
  mp4: "video/mp4",
  png: "image/png",
  svg: "image/svg+xml",
  webm: "video/webm",
  webp: "image/webp",
};

type GithubMediaSource = NonNullable<ReturnType<typeof parseGithubRawMediaUrl>>;

async function downloadGithubMedia(source: GithubMediaSource) {
    const encodedPath = source.path.split("/").map(encodeURIComponent).join("/");
    const repositoryPath = `repos/${encodeURIComponent(source.owner)}/${encodeURIComponent(source.repo)}`;
    const fileResult = await githubRequest(
      `${repositoryPath}/contents/${encodedPath}?ref=${encodeURIComponent(source.ref)}`,
    );
    const file = mediaFileSchema.parse(fileResult);
    if (file.size > 25 * 1024 * 1024) throw new Error(`${source.path} is larger than 25 MB.`);

    let encodedContent = file.content;
    if (file.encoding !== "base64" || !encodedContent) {
      const blobResult = await githubRequest(`${repositoryPath}/git/blobs/${encodeURIComponent(file.sha)}`);
      encodedContent = blobSchema.parse(blobResult).content;
    }
    const bytes = new Uint8Array(Buffer.from(encodedContent.replace(/\s/g, ""), "base64"));
    const extension = source.path.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    const contentType = MEDIA_CONTENT_TYPES[extension] || "application/octet-stream";
    return { bytes, extension, contentType, size: file.size };
}

async function copyGithubMediaToStorage(
  value: string,
  supabaseAdmin: any,
  cache: Map<string, Promise<string>>,
): Promise<string> {
  const source = parseGithubRawMediaUrl(value);
  if (!source) return value;
  const cached = cache.get(value);
  if (cached) return cached;

  const operation = (async () => {
    const { bytes, extension, contentType } = await downloadGithubMedia(source);
    const storagePath = `github/${new Date().getFullYear()}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabaseAdmin.storage.from("product-images").upload(storagePath, bytes, {
      contentType,
      cacheControl: "31536000",
      upsert: false,
    });
    if (uploadError) throw new Error(uploadError.message);
    const { data } = supabaseAdmin.storage.from("product-images").getPublicUrl(storagePath);
    return data.publicUrl as string;
  })();

  cache.set(value, operation);
  return operation;
}

async function copyMediaList(
  values: string[],
  supabaseAdmin: any,
  cache: Map<string, Promise<string>>,
): Promise<string[]> {
  const copied: string[] = [];
  for (const value of values) {
    copied.push(await copyGithubMediaToStorage(value, supabaseAdmin, cache));
  }
  return copied;
}

const previewInput = z.object({ url: z.string().url().max(2000) });

export const previewGithubMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { url: string }) => previewInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const source = parseGithubRawMediaUrl(data.url);
    if (!source) return { dataUrl: data.url };
    try {
      const { bytes, contentType, size } = await downloadGithubMedia(source);
      if (size > 4 * 1024 * 1024 || !contentType.startsWith("image/")) return { dataUrl: null };
      return { dataUrl: `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}` };
    } catch (error) {
      console.error("GitHub media preview failed", error);
      return { dataUrl: null };
    }
  });

export const listGithubRepositories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [userResult, repositoriesResult] = await Promise.all([
      githubRequest("user"),
      githubRequest("user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member"),
    ]);
    const user = githubUserSchema.parse(userResult);
    const repositories = z.array(repositorySchema).max(100).parse(repositoriesResult);
    return {
      account: { login: user.login },
      repositories: repositories.map((repository) => ({
        name: repository.name,
        fullName: repository.full_name,
        owner: repository.owner.login,
        defaultBranch: repository.default_branch,
        private: repository.private,
      })),
    };
  });

export const listGithubJsonFiles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof repositoryRefInput>) => repositoryRefInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const treeResult = await githubRequest(
      `repos/${encodeURIComponent(data.owner)}/${encodeURIComponent(data.repo)}/git/trees/${encodeURIComponent(data.ref)}?recursive=1`,
    );
    const parsed = gitTreeSchema.parse(treeResult);
    const blobPaths = parsed.tree.filter((entry) => entry.type === "blob").map((entry) => entry.path);
    return { files: filterGithubCatalogJsonPaths(blobPaths) };
  });

export const fetchGithubProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof repositoryInput>) => repositoryInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const encodedPath = data.path.split("/").map(encodeURIComponent).join("/");
    let result: unknown;
    try {
      result = await githubRequest(
        `repos/${encodeURIComponent(data.owner)}/${encodeURIComponent(data.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(data.ref)}`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("[404]")) {
        throw new Error(`File "${data.path}" was not found in ${data.owner}/${data.repo} (${data.ref}). Choose a JSON file detected in this repository or enter its exact path. [${message}]`);
      }
      throw error;
    }
    const file = fileSchema.parse(result);
    if (file.size > 1_000_000) throw new Error("The product JSON file must be smaller than 1 MB.");

    let json: unknown;
    try {
      const text = Buffer.from(file.content.replace(/\s/g, ""), "base64").toString("utf8");
      if (text.length > 1_000_000) throw new Error("The product JSON file must be smaller than 1 MB.");
      json = JSON.parse(text) as unknown;
    } catch (error) {
      if (error instanceof Error && error.message.includes("smaller than")) throw error;
      throw new Error("The selected file is not valid JSON.");
    }

    const directory = data.path.split("/").slice(0, -1);
    let blobPaths: string[] = [];
    try {
      const treeResult = await githubRequest(
        `repos/${encodeURIComponent(data.owner)}/${encodeURIComponent(data.repo)}/git/trees/${encodeURIComponent(data.ref)}?recursive=1`,
      );
      blobPaths = gitTreeSchema.parse(treeResult).tree.filter((e) => e.type === "blob").map((e) => e.path);
    } catch (error) {
      console.error("Could not read repository tree for media lookup", error);
    }
    const blobSet = new Set(blobPaths);
    const findMediaPath = (clean: string, rootRelative: boolean): string => {
      const candidates = rootRelative
        ? [clean, `public/${clean}`, `src/${clean}`, `src/assets/${clean}`, [...directory, clean].join("/")]
        : [[...directory, clean].join("/"), clean, `public/${clean}`, `src/${clean}`, `src/assets/${clean}`];
      for (const candidate of candidates) if (blobSet.has(candidate)) return candidate;
      if (blobPaths.length) {
        const suffix = `/${clean}`;
        const bySuffix = blobPaths.find((path) => path.endsWith(suffix));
        if (bySuffix) return bySuffix;
        const fileName = clean.split("/").pop()!;
        const byName = blobPaths.find((path) => path.split("/").pop() === fileName);
        if (byName) return byName;
      }
      return candidates[0];
    };
    const resolveMedia = (value: string): string => {
      if (/^https?:\/\//i.test(value)) return value;
      const rootRelative = value.startsWith("/");
      const clean = value.replace(/^\.\//, "").replace(/^\//, "").split(/[?#]/)[0];
      if (!clean || clean.split("/").some((part) => part === "..")) {
        throw new Error("Relative media paths must stay inside the repository.");
      }
      const mediaPath = findMediaPath(clean, rootRelative).split("/").map(encodeURIComponent).join("/");
      return `https://raw.githubusercontent.com/${encodeURIComponent(data.owner)}/${encodeURIComponent(data.repo)}/${encodeURIComponent(data.ref)}/${mediaPath}`;
    };

    return {
      products: parseGithubProducts(json, resolveMedia),
      repository: `${data.owner}/${data.repo}`,
      path: data.path,
      ref: data.ref,
    };
  });

export const importGithubProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { products: unknown }) => z.object({
    products: z.array(githubProductDraftSchema).min(1).max(5),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: existing, error: lookupError } = await context.supabase
      .from("products")
      .select("name")
      .limit(5000);
    if (lookupError) throw new Error(lookupError.message);

    const prepared = prepareGithubProductImport(
      data.products,
      (existing ?? []).map((product) => product.name),
      context.userId,
    );
    const mediaCache = new Map<string, Promise<string>>();
    const localizedRows: typeof prepared.rows = [];
    if (prepared.rows.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      for (const row of prepared.rows) {
        localizedRows.push({
          ...row,
          image: row.image ? await copyGithubMediaToStorage(row.image, supabaseAdmin, mediaCache) : null,
          images: await copyMediaList(row.images, supabaseAdmin, mediaCache),
          videos: await copyMediaList(row.videos, supabaseAdmin, mediaCache),
        });
      }
      const { error: insertError } = await context.supabase.from("products").insert(localizedRows);
      if (insertError) throw new Error(insertError.message);
    }

    return {
      imported: localizedRows.length,
      skippedNames: prepared.skippedNames,
      mediaCopied: mediaCache.size,
    };
  });
