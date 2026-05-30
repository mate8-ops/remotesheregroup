import { useEffect, useRef, useState } from "react";
import { Globe } from "lucide-react";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
  { code: "pt", label: "Português" },
  { code: "zh-CN", label: "中文" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "ar", label: "العربية" },
  { code: "hi", label: "हिन्दी" },
  { code: "ru", label: "Русский" },
  { code: "nl", label: "Nederlands" },
  { code: "pl", label: "Polski" },
  { code: "tr", label: "Türkçe" },
  { code: "vi", label: "Tiếng Việt" },
];

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement?: new (options: {
          pageLanguage: string;
          includedLanguages: string;
          layout?: number;
        }, elementId: string) => void;
      };
    };
    googleTranslateElementInit?: () => void;
  }
}

export function LanguageSelector() {
  const [open, setOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState("en");
  const [loaded, setLoaded] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load Google Translate script once
  useEffect(() => {
    if (window.google?.translate?.TranslateElement) {
      setLoaded(true);
      return;
    }
    if (document.getElementById("google-translate-script")) return;

    window.googleTranslateElementInit = () => {
      setLoaded(true);
    };

    const script = document.createElement("script");
    script.id = "google-translate-script";
    script.src =
      "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      // cleanup handled globally; script stays for nav
    };
  }, []);

  // Click outside to close dropdown
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectLang = (code: string) => {
    setOpen(false);
    if (code === currentLang) return;
    setCurrentLang(code);

    // Use Google Translate's internal cookie/API to change language
    const cookieName = "googtrans";
    const domain = window.location.hostname;

    if (code === "en") {
      // Reset to original: remove cookie and reload
      document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${domain}`;
      document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${domain}`;
      window.location.reload();
      return;
    }

    // Set translation cookie
    const value = `/en/${code}`;
    document.cookie = `${cookieName}=${value}; path=/; domain=${domain}`;
    document.cookie = `${cookieName}=${value}; path=/; domain=.${domain}`;

    // Also trigger via the Google Translate select element if available
    setTimeout(() => {
      const select = document.querySelector(
        ".goog-te-combo"
      ) as HTMLSelectElement | null;
      if (select) {
        select.value = code;
        select.dispatchEvent(new Event("change"));
      } else {
        window.location.reload();
      }
    }, 300);
  };

  const currentLabel = LANGUAGES.find((l) => l.code === currentLang)?.label ?? "English";

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="size-10 inline-flex items-center justify-center rounded-lg border border-border hover:bg-muted"
        title="Select language"
        aria-label="Select language"
      >
        <Globe className="size-5" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-48 max-h-72 overflow-y-auto bg-surface border border-border rounded-xl shadow-lg z-50 py-1">
          <div className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border">
            Language
          </div>
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              onClick={() => selectLang(l.code)}
              className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between ${
                currentLang === l.code ? "text-accent font-semibold" : "text-foreground"
              }`}
            >
              {l.label}
              {currentLang === l.code && <span className="text-accent">✓</span>}
            </button>
          ))}
        </div>
      )}

      {/* Hidden Google Translate container */}
      <div id="google_translate_element" style={{ display: "none" }} />

      {/* Initialize Google Translate element when script loads */}
      {loaded && (
        <InitTranslate key={currentLang} />
      )}
    </div>
  );
}

function InitTranslate() {
  useEffect(() => {
    const el = document.getElementById("google_translate_element");
    if (!el || !window.google?.translate?.TranslateElement) return;
    el.innerHTML = "";
    try {
      new window.google.translate.TranslateElement(
        {
          pageLanguage: "en",
          includedLanguages: LANGUAGES.map((l) => l.code).join(","),
          layout: 0, // inline layout
        },
        "google_translate_element"
      );
    } catch {
      // ignore re-init errors
    }
  }, []);
  return null;
}
