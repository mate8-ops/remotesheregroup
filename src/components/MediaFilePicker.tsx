import { useRef, useState } from "react";
import { Upload } from "lucide-react";

type Props = {
  accept: "image/*" | "video/*";
  label: string;
  /** Max size per file in MB (data URLs are heavy; keep small). */
  maxMb?: number;
  /** Called with newly added data URLs (one per file). */
  onAdd: (dataUrls: string[]) => void;
};

/** Lets admin pick one or more files from device and converts them to data URLs. */
export function MediaFilePicker({ accept, label, maxMb = 4, onAdd }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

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
        const url = await new Promise<string>((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result));
          r.onerror = () => rej(r.error);
          r.readAsDataURL(f);
        });
        out.push(url);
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
