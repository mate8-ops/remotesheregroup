import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Props = {
  accept: "image/*" | "video/*";
  label: string;
  /** Max size per file in MB. */
  maxMb?: number;
  /** Called with newly added public URLs (one per file). */
  onAdd: (urls: string[]) => void;
};

const BUCKET = "product-images";

/** Lets admin pick files from device and uploads them to Lovable Cloud file storage,
 *  returning public CDN URLs so product rows stay lightweight. */
export function MediaFilePicker({ accept, label, maxMb = 25, onAdd }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const uploadOne = async (f: File): Promise<string> => {
    const ext = (f.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, f, {
      cacheControl: "31536000",
      contentType: f.type || undefined,
      upsert: false,
    });
    if (error) throw error;
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return data.publicUrl;
  };

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    setErr(null);
    try {
      const out: string[] = [];
      for (const f of files) {
        if (f.size > maxMb * 1024 * 1024) {
          setErr(`${f.name} is larger than ${maxMb}MB and was skipped.`);
          continue;
        }
        try {
          out.push(await uploadOne(f));
        } catch (uploadErr: any) {
          console.error("[MediaFilePicker] upload failed", uploadErr);
          setErr(uploadErr?.message || `Failed to upload ${f.name}`);
        }
      }
      if (out.length) onAdd(out);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => ref.current?.click()}
        className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-border text-xs font-bold hover:bg-muted disabled:opacity-60"
      >
        <Upload className="size-3.5" />
        {busy ? "Uploading…" : label}
      </button>
      <input ref={ref} type="file" accept={accept} multiple hidden onChange={onPick} />
      {err && <p className="text-[10px] text-destructive">{err}</p>}
    </div>
  );
}
