import { useRef, useState } from "react";
import { Upload, X, FileText, Image as ImageIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AppDocument } from "@/lib/store";

type Props = {
  /** Folder prefix (user id or 'anon'). */
  folder: string;
  value: AppDocument[];
  onChange: (docs: AppDocument[]) => void;
  maxMb?: number;
};

function kindOf(file: File): string {
  if (file.type.startsWith("image/")) return "image";
  if (file.type === "application/pdf") return "pdf";
  return file.type || "doc";
}

export function MultiDocPicker({ folder, value, onChange, maxMb = 10 }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    setErr(null);
    const added: AppDocument[] = [];
    try {
      for (const f of files) {
        if (f.size > maxMb * 1024 * 1024) {
          setErr(`${f.name} is larger than ${maxMb}MB and was skipped.`);
          continue;
        }
        const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
        const { error } = await supabase.storage.from("application-docs").upload(path, f, {
          contentType: f.type || undefined,
          upsert: false,
        });
        if (error) { setErr(error.message); continue; }
        added.push({ name: f.name, path, kind: kindOf(f), size: f.size });
      }
      if (added.length) onChange([...value, ...added]);
    } finally {
      setBusy(false);
    }
  };

  const removeAt = async (i: number) => {
    const doc = value[i];
    if (doc?.path) {
      await supabase.storage.from("application-docs").remove([doc.path]).catch(() => {});
    }
    onChange(value.filter((_, idx) => idx !== i));
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={busy}
        onClick={() => ref.current?.click()}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-6 rounded-xl border-2 border-dashed border-border hover:border-accent hover:bg-muted text-sm font-bold disabled:opacity-60"
      >
        <Upload className="size-4" />
        {busy ? "Uploading…" : "Choose documents (you can select multiple)"}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*,.pdf,.doc,.docx"
        multiple
        hidden
        onChange={onPick}
      />
      {err && <p className="text-xs text-destructive">{err}</p>}
      {value.length > 0 && (
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {value.map((d, i) => (
            <li key={d.path} className="relative bg-background border border-border rounded-xl p-3 text-xs">
              <button
                type="button"
                onClick={() => removeAt(i)}
                className="absolute top-1 right-1 size-6 rounded-full bg-surface border border-border flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground"
                aria-label={`Remove ${d.name}`}
              >
                <X className="size-3" />
              </button>
              <div className="flex items-center gap-2 mb-1">
                {d.kind === "image" ? <ImageIcon className="size-4 text-accent" /> : <FileText className="size-4 text-accent" />}
                <span className="font-semibold uppercase text-[10px]">{d.kind}</span>
              </div>
              <p className="break-words pr-4">{d.name}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        Upload your resume, government ID (front + back), and any additional supporting documents. Images and PDFs supported, up to {maxMb}MB each.
      </p>
    </div>
  );
}
