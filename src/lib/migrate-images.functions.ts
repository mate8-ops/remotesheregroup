import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BUCKET = "product-images";
const keySchema = z.object({ adminKey: z.string().min(1).max(64) });

async function assertAdmin(adminKey: string) {
  const { data } = await supabaseAdmin
    .from("admin_settings")
    .select("access_key")
    .eq("id", 1)
    .maybeSingle();
  if (!data?.access_key || adminKey !== data.access_key) throw new Error("Unauthorized");
}

async function ensureBucket() {
  try {
    await supabaseAdmin.storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: 50 * 1024 * 1024,
    });
  } catch {
    /* already exists */
  }
}

function parseDataUrl(s: string): { mime: string; ext: string; bytes: Uint8Array } | null {
  const m = /^data:([^;,]+);base64,(.+)$/i.exec(s);
  if (!m) return null;
  const mime = m[1];
  const b64 = m[2];
  const bin = Buffer.from(b64, "base64");
  const extFromMime = mime.split("/")[1]?.split("+")[0]?.toLowerCase() || "bin";
  const ext = extFromMime.replace(/[^a-z0-9]/g, "") || "bin";
  return { mime, ext, bytes: new Uint8Array(bin) };
}

async function uploadOne(dataUrl: string): Promise<string | null> {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) return null;
  const path = `migrated/${new Date().getFullYear()}/${crypto.randomUUID()}.${parsed.ext}`;
  const { error } = await supabaseAdmin.storage.from(BUCKET).upload(path, parsed.bytes, {
    contentType: parsed.mime,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export const migrateProductImagesToStorage = createServerFn({ method: "POST" })
  .inputValidator((d: { adminKey: string }) => keySchema.parse(d))
  .handler(async ({ data }) => {
    await assertAdmin(data.adminKey);
    await ensureBucket();

    const { data: rows, error } = await supabaseAdmin
      .from("products")
      .select("id, image, images")
      .is("deleted_at", null);
    if (error) throw new Error(error.message);

    let scanned = 0;
    let updated = 0;
    let mainConverted = 0;
    let galleryConverted = 0;
    const errors: string[] = [];

    for (const row of rows ?? []) {
      scanned += 1;
      const patch: { image?: string; images?: string[] } = {};

      try {
        if (typeof row.image === "string" && row.image.startsWith("data:")) {
          const url = await uploadOne(row.image);
          if (url) {
            patch.image = url;
            mainConverted += 1;
          }
        }

        const gallery: string[] = Array.isArray(row.images) ? row.images : [];
        if (gallery.some((u) => typeof u === "string" && u.startsWith("data:"))) {
          const next: string[] = [];
          for (const u of gallery) {
            if (typeof u === "string" && u.startsWith("data:")) {
              const url = await uploadOne(u);
              if (url) {
                next.push(url);
                galleryConverted += 1;
              }
            } else if (typeof u === "string") {
              next.push(u);
            }
          }
          patch.images = next;
        }

        if (patch.image || patch.images) {
          const { error: upErr } = await supabaseAdmin
            .from("products")
            .update(patch)
            .eq("id", row.id);
          if (upErr) throw new Error(upErr.message);
          updated += 1;
        }
      } catch (e: any) {
        errors.push(`${row.id}: ${e?.message || String(e)}`);
      }
    }

    return { scanned, updated, mainConverted, galleryConverted, errors };
  });
