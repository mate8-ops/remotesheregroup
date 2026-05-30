import { useEffect, useRef, useState } from "react";
import { Globe } from "lucide-react";

// Comprehensive language list covering all Google Translate supported languages.
const LANGUAGES: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "af", label: "Afrikaans" },
  { code: "sq", label: "Shqip (Albanian)" },
  { code: "am", label: "አማርኛ (Amharic)" },
  { code: "ar", label: "العربية (Arabic)" },
  { code: "hy", label: "Հայերեն (Armenian)" },
  { code: "as", label: "অসমীয়া (Assamese)" },
  { code: "ay", label: "Aymar (Aymara)" },
  { code: "az", label: "Azərbaycan (Azerbaijani)" },
  { code: "bm", label: "Bamanankan (Bambara)" },
  { code: "eu", label: "Euskara (Basque)" },
  { code: "be", label: "Беларуская (Belarusian)" },
  { code: "bn", label: "বাংলা (Bengali)" },
  { code: "bho", label: "भोजपुरी (Bhojpuri)" },
  { code: "bs", label: "Bosanski (Bosnian)" },
  { code: "bg", label: "Български (Bulgarian)" },
  { code: "ca", label: "Català (Catalan)" },
  { code: "ceb", label: "Cebuano" },
  { code: "ny", label: "Chichewa" },
  { code: "zh-CN", label: "中文 (Simplified)" },
  { code: "zh-TW", label: "中文 (Traditional)" },
  { code: "co", label: "Corsu (Corsican)" },
  { code: "hr", label: "Hrvatski (Croatian)" },
  { code: "cs", label: "Čeština (Czech)" },
  { code: "da", label: "Dansk (Danish)" },
  { code: "dv", label: "ދިވެހި (Dhivehi)" },
  { code: "doi", label: "डोगरी (Dogri)" },
  { code: "nl", label: "Nederlands (Dutch)" },
  { code: "eo", label: "Esperanto" },
  { code: "et", label: "Eesti (Estonian)" },
  { code: "ee", label: "Eʋegbe (Ewe)" },
  { code: "tl", label: "Filipino" },
  { code: "fi", label: "Suomi (Finnish)" },
  { code: "fr", label: "Français (French)" },
  { code: "fy", label: "Frysk (Frisian)" },
  { code: "gl", label: "Galego (Galician)" },
  { code: "ka", label: "ქართული (Georgian)" },
  { code: "de", label: "Deutsch (German)" },
  { code: "el", label: "Ελληνικά (Greek)" },
  { code: "gn", label: "Avañe'ẽ (Guarani)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
  { code: "ht", label: "Kreyòl ayisyen (Haitian)" },
  { code: "ha", label: "Hausa" },
  { code: "haw", label: "Hawaiian" },
  { code: "iw", label: "עברית (Hebrew)" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "hmn", label: "Hmong" },
  { code: "hu", label: "Magyar (Hungarian)" },
  { code: "is", label: "Íslenska (Icelandic)" },
  { code: "ig", label: "Igbo" },
  { code: "ilo", label: "Ilokano" },
  { code: "id", label: "Bahasa Indonesia" },
  { code: "ga", label: "Gaeilge (Irish)" },
  { code: "it", label: "Italiano (Italian)" },
  { code: "ja", label: "日本語 (Japanese)" },
  { code: "jw", label: "Basa Jawa (Javanese)" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
  { code: "kk", label: "Қазақ (Kazakh)" },
  { code: "km", label: "ខ្មែរ (Khmer)" },
  { code: "rw", label: "Kinyarwanda" },
  { code: "gom", label: "कोंकणी (Konkani)" },
  { code: "ko", label: "한국어 (Korean)" },
  { code: "kri", label: "Krio" },
  { code: "ku", label: "Kurdî (Kurmanji)" },
  { code: "ckb", label: "کوردی (Sorani)" },
  { code: "ky", label: "Кыргызча (Kyrgyz)" },
  { code: "lo", label: "ລາວ (Lao)" },
  { code: "la", label: "Latina (Latin)" },
  { code: "lv", label: "Latviešu (Latvian)" },
  { code: "ln", label: "Lingála" },
  { code: "lt", label: "Lietuvių (Lithuanian)" },
  { code: "lg", label: "Luganda" },
  { code: "lb", label: "Lëtzebuergesch (Luxembourgish)" },
  { code: "mk", label: "Македонски (Macedonian)" },
  { code: "mai", label: "मैथिली (Maithili)" },
  { code: "mg", label: "Malagasy" },
  { code: "ms", label: "Bahasa Melayu (Malay)" },
  { code: "ml", label: "മലയാളം (Malayalam)" },
  { code: "mt", label: "Malti (Maltese)" },
  { code: "mi", label: "Māori" },
  { code: "mr", label: "मराठी (Marathi)" },
  { code: "mni-Mtei", label: "ꯃꯩꯇꯩꯂꯣꯟ (Meiteilon)" },
  { code: "lus", label: "Mizo" },
  { code: "mn", label: "Монгол (Mongolian)" },
  { code: "my", label: "မြန်မာ (Myanmar)" },
  { code: "ne", label: "नेपाली (Nepali)" },
  { code: "no", label: "Norsk (Norwegian)" },
  { code: "or", label: "ଓଡ଼ିଆ (Odia)" },
  { code: "om", label: "Afaan Oromoo" },
  { code: "ps", label: "پښتو (Pashto)" },
  { code: "fa", label: "فارسی (Persian)" },
  { code: "pl", label: "Polski (Polish)" },
  { code: "pt", label: "Português (Portuguese)" },
  { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)" },
  { code: "qu", label: "Runa Simi (Quechua)" },
  { code: "ro", label: "Română (Romanian)" },
  { code: "ru", label: "Русский (Russian)" },
  { code: "sm", label: "Gagana Sāmoa" },
  { code: "sa", label: "संस्कृतम् (Sanskrit)" },
  { code: "gd", label: "Gàidhlig (Scots Gaelic)" },
  { code: "nso", label: "Sepedi" },
  { code: "sr", label: "Српски (Serbian)" },
  { code: "st", label: "Sesotho" },
  { code: "sn", label: "ChiShona" },
  { code: "sd", label: "سنڌي (Sindhi)" },
  { code: "si", label: "සිංහල (Sinhala)" },
  { code: "sk", label: "Slovenčina (Slovak)" },
  { code: "sl", label: "Slovenščina (Slovenian)" },
  { code: "so", label: "Soomaali (Somali)" },
  { code: "es", label: "Español (Spanish)" },
  { code: "su", label: "Basa Sunda (Sundanese)" },
  { code: "sw", label: "Kiswahili (Swahili)" },
  { code: "sv", label: "Svenska (Swedish)" },
  { code: "tg", label: "Тоҷикӣ (Tajik)" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "tt", label: "Татар (Tatar)" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "th", label: "ไทย (Thai)" },
  { code: "ti", label: "ትግርኛ (Tigrinya)" },
  { code: "ts", label: "Xitsonga" },
  { code: "tr", label: "Türkçe (Turkish)" },
  { code: "tk", label: "Türkmen (Turkmen)" },
  { code: "ak", label: "Akan (Twi)" },
  { code: "uk", label: "Українська (Ukrainian)" },
  { code: "ur", label: "اردو (Urdu)" },
  { code: "ug", label: "ئۇيغۇرچە (Uyghur)" },
  { code: "uz", label: "Oʻzbek (Uzbek)" },
  { code: "vi", label: "Tiếng Việt (Vietnamese)" },
  { code: "cy", label: "Cymraeg (Welsh)" },
  { code: "xh", label: "isiXhosa" },
  { code: "yi", label: "ייִדיש (Yiddish)" },
  { code: "yo", label: "Yorùbá" },
  { code: "zu", label: "isiZulu" },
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
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState("en");
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Render only after mount to avoid SSR/CSR hydration mismatch
  // (Google Translate mutates the DOM client-side).
  useEffect(() => {
    setMounted(true);
    // Detect current language from cookie
    const m = document.cookie.match(/googtrans=\/[^/]+\/([^;]+)/);
    if (m && m[1]) setCurrentLang(m[1]);
  }, []);

  // Load Google Translate script once
  useEffect(() => {
    if (!mounted) return;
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
  }, [mounted]);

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

    const cookieName = "googtrans";
    const domain = window.location.hostname;

    if (code === "en") {
      document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${domain}`;
      document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${domain}`;
      window.location.reload();
      return;
    }

    const value = `/en/${code}`;
    document.cookie = `${cookieName}=${value}; path=/; domain=${domain}`;
    document.cookie = `${cookieName}=${value}; path=/; domain=.${domain}`;

    setTimeout(() => {
      const select = document.querySelector(".goog-te-combo") as HTMLSelectElement | null;
      if (select) {
        select.value = code;
        select.dispatchEvent(new Event("change"));
      } else {
        window.location.reload();
      }
    }, 300);
  };

  if (!mounted) {
    // SSR placeholder — must match the client wrapper shape to avoid hydration diff.
    return (
      <div
        className="size-10 inline-flex items-center justify-center rounded-lg border border-border"
        aria-hidden="true"
      >
        <Globe className="size-5 opacity-50" />
      </div>
    );
  }

  const filtered = query
    ? LANGUAGES.filter((l) => l.label.toLowerCase().includes(query.toLowerCase()))
    : LANGUAGES;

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
        <div className="absolute right-0 mt-2 w-64 bg-surface border border-border rounded-xl shadow-lg z-50 flex flex-col max-h-[70vh]">
          <div className="px-3 py-2 border-b border-border">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
              Language
            </p>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search languages…"
              className="w-full px-2 py-1.5 text-sm rounded-md bg-background border border-border focus:outline-none focus:border-accent"
            />
          </div>
          <div className="overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-sm text-muted-foreground text-center">No matches</p>
            ) : (
              filtered.map((l) => (
                <button
                  key={l.code}
                  onClick={() => selectLang(l.code)}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors flex items-center justify-between ${
                    currentLang === l.code ? "text-accent font-semibold" : "text-foreground"
                  }`}
                >
                  <span className="truncate">{l.label}</span>
                  {currentLang === l.code && <span className="text-accent ml-2">✓</span>}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <div id="google_translate_element" style={{ display: "none" }} />

      {loaded && <InitTranslate key={currentLang} />}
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
          layout: 0,
        },
        "google_translate_element"
      );
    } catch {
      // ignore re-init errors
    }
  }, []);
  return null;
}
