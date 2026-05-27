import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

/** Lightweight math captcha. Parent reads `verified` to gate submission. */
export function HumanCaptcha({
  verified,
  onChange,
  className,
}: {
  verified: boolean;
  onChange: (verified: boolean) => void;
  className?: string;
}) {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const [answer, setAnswer] = useState("");

  const regenerate = () => {
    setA(Math.floor(Math.random() * 9) + 1);
    setB(Math.floor(Math.random() * 9) + 1);
    setAnswer("");
    onChange(false);
  };

  useEffect(() => { regenerate(); /* eslint-disable-next-line */ }, []);

  useEffect(() => {
    const ok = Number(answer.trim()) === a + b;
    if (ok !== verified) onChange(ok);
  }, [answer, a, b, verified, onChange]);

  return (
    <div className={`rounded-xl border border-border bg-background p-3 ${className ?? ""}`}>
      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
        Human verification
      </p>
      <div className="flex items-center gap-3">
        <span className="font-mono text-base font-bold select-none bg-muted px-3 py-2 rounded-lg">
          {a} + {b} = ?
        </span>
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          value={answer}
          onChange={(e) => setAnswer(e.target.value.replace(/[^0-9-]/g, ""))}
          placeholder="Answer"
          className="flex-1 px-3 py-2 rounded-lg bg-surface border border-border text-sm"
          aria-label="Captcha answer"
        />
        <button
          type="button"
          onClick={regenerate}
          aria-label="New question"
          className="size-9 inline-flex items-center justify-center rounded-lg border border-border hover:bg-muted"
        >
          <RefreshCw className="size-4" />
        </button>
      </div>
      {answer && !verified && (
        <p className="text-xs text-destructive mt-2">Incorrect answer — try again.</p>
      )}
    </div>
  );
}
