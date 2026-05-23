import { useEffect, useRef, useState } from "react";
import { MapPin, Search, Loader2 } from "lucide-react";

type Suggestion = {
  display_name: string;
  address?: Record<string, string | undefined>;
};

type Props = {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  maxLength?: number;
  className?: string;
  countryCode?: string; // e.g. "us"
};

/**
 * Reusable address input with OpenStreetMap (Nominatim) autocomplete.
 * Renders a search box that suggests addresses and writes the selected
 * full address back into `value` (as a multi-line textarea).
 */
export function AddressAutocomplete({
  value,
  onChange,
  placeholder = "Delivery address",
  rows = 3,
  required,
  maxLength = 1000,
  className = "",
  countryCode,
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [show, setShow] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setShow(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (!show) return;
    if (query.trim().length < 3) { setResults([]); return; }
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(async () => {
      setSearching(true);
      try {
        const url = new URL("https://nominatim.openstreetmap.org/search");
        url.searchParams.set("q", query);
        url.searchParams.set("format", "jsonv2");
        url.searchParams.set("addressdetails", "1");
        url.searchParams.set("limit", "6");
        if (countryCode) url.searchParams.set("countrycodes", countryCode.toLowerCase());
        const res = await fetch(url.toString(), { headers: { "Accept-Language": "en" } });
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
      } catch { setResults([]); }
      finally { setSearching(false); }
    }, 350);
    return () => { if (debounceRef.current) window.clearTimeout(debounceRef.current); };
  }, [query, show, countryCode]);

  const apply = (s: Suggestion) => {
    onChange(s.display_name);
    setShow(false);
    setQuery("");
  };

  return (
    <div ref={boxRef} className={`relative space-y-2 ${className}`}>
      <div className="relative">
        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setShow(true); }}
          onFocus={() => setShow(true)}
          placeholder="Search address (street, city, place)…"
          className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-accent/40"
        />
        {searching && <Loader2 className="size-4 absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}
        {show && results.length > 0 && (
          <ul className="absolute z-30 mt-1 w-full bg-background border border-border rounded-lg shadow-lg max-h-72 overflow-auto">
            {results.map((r, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => apply(r)}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-muted border-b border-border last:border-0"
                >
                  <MapPin className="inline size-3.5 mr-2 text-muted-foreground" />
                  {r.display_name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        maxLength={maxLength}
        placeholder={placeholder}
        rows={rows}
        className="w-full px-4 py-2.5 rounded-xl bg-background border border-border resize-none"
      />
      <p className="text-[11px] text-muted-foreground">Suggestions powered by OpenStreetMap. You can also edit the address manually.</p>
    </div>
  );
}
