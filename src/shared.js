import { hasMeiteiMayek, transliterate } from "@meiteilon/meitei-mayek";

export const VALID_MODES = ["replace", "ruby", "inline", "hover"];
export const VALID_LONG_A_STYLES = ["aa", "macron"];
export const VALID_PANE_MODES = ["compact", "expanded", "closed"];
export const SETTINGS_KEYS = ["enabled", "mode", "longA", "longAStyle", "paneMode"];

export const EXAMPLE_MAYEK = "ꯃꯩꯇꯩꯂꯣꯟ ꯂꯩꯕꯥꯛ";
export const PREVIEW_WORD_MAYEK = "ꯂꯩꯕꯥꯛ";

export const MODE_DISPLAY_NAMES = Object.freeze({
  replace: "Replace",
  ruby: "Above",
  inline: "Beside",
  hover: "Hover",
});

export const AUTO_RUN_HOSTS = new Set([
  "mni.wikipedia.org",
  "mni.m.wikipedia.org",
  "mni.wiktionary.org",
  "mni.m.wiktionary.org",
]);

export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  mode: "replace", // "replace" | "ruby" | "inline" | "hover"
  longA: true,
  longAStyle: "aa", // "aa" | "macron"
  paneMode: "compact", // "compact" | "expanded" | "closed"
});

/**
 * Normalize persisted or partial extension settings with backward compatibility
 * for legacy `{ mode: "off" }` values.
 */
export function normalizeSettings(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  let enabled = DEFAULT_SETTINGS.enabled;
  if (typeof src.enabled === "boolean") {
    enabled = src.enabled;
  } else if (src.mode === "off") {
    enabled = false;
  }
  const mode = VALID_MODES.includes(src.mode) ? src.mode : DEFAULT_SETTINGS.mode;
  const longA = typeof src.longA === "boolean" ? src.longA : DEFAULT_SETTINGS.longA;
  const longAStyle = VALID_LONG_A_STYLES.includes(src.longAStyle)
    ? src.longAStyle
    : DEFAULT_SETTINGS.longAStyle;
  const paneMode = VALID_PANE_MODES.includes(src.paneMode)
    ? src.paneMode
    : DEFAULT_SETTINGS.paneMode;
  return { enabled, mode, longA, longAStyle, paneMode };
}

/**
 * Map extension long-vowel settings (`longA`, `longAStyle`) to the
 * `@meiteilon/meitei-mayek` `anapStyle` option (`"aa" | "macron" | "a"`).
 */
export function resolveAnapStyle(settings) {
  const normalized = normalizeSettings(settings);
  return normalized.longA ? normalized.longAStyle : "a";
}

/**
 * Map a flat 3-choice UI value (`"aa" | "macron" | "a"`) back to the persisted
 * `{ longA, longAStyle }` storage shape.
 */
export function longAChoiceToPatch(choice) {
  if (choice === "a") {
    return { longA: false };
  }
  if (choice === "macron") {
    return { longA: true, longAStyle: "macron" };
  }
  return { longA: true, longAStyle: "aa" };
}

/**
 * Convert Latin scratchpad input to Meitei Mayek, normalizing precomposed and
 * decomposed macrons (ā/Ā) to "aa" so macron reverse output round-trips cleanly.
 */
export function transliterateScratchpadLatin(text) {
  if (typeof text !== "string" || text.length === 0) {
    return "";
  }
  const normalized = text.normalize("NFC").replace(/[\u0100\u0101]/g, "aa");
  return transliterate(normalized);
}

/**
 * Detect when a user enters text in the opposite box of the two-way converter.
 * Returns "mayek-in-latin" | "latin-in-mayek" | null.
 */
export function detectConverterMismatch(sourceField, text) {
  if (typeof text !== "string" || text.trim().length === 0) {
    return null;
  }
  const hasMayek = hasMeiteiMayek(text);
  const hasLatin = /[a-zA-Z\u0100\u0101]/.test(text);
  if (sourceField === "latin" && hasMayek && !hasLatin) {
    return "mayek-in-latin";
  }
  if (sourceField === "mayek" && !hasMayek && hasLatin) {
    return "latin-in-mayek";
  }
  return null;
}

/**
 * Check whether a URL is one of the Manipuri Wikipedia / Wiktionary hosts
 * where the extension runs automatically.
 */
export function isAutoRunUrl(url) {
  if (typeof url !== "string" || url.length === 0) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && AUTO_RUN_HOSTS.has(parsed.hostname.toLowerCase());
  } catch (_err) {
    return false;
  }
}

/**
 * Classify the active tab URL so the popup can show clear, helpful guidance
 * before or instead of failing on restricted pages, PDFs, or local files.
 */
export function classifyTabUrl(url) {
  if (typeof url !== "string" || url.trim().length === 0) {
    return {
      kind: "empty",
      reason: "Open any webpage to read Meitei Mayek, or use the Converter tab anytime.",
    };
  }
  if (
    /^(chrome|edge|brave|vivaldi|opera|arc|about|chrome-extension|chrome-search|chrome-untrusted|devtools):\/\//i.test(
      url
    ) ||
    /^(about|view-source|data|blob):/i.test(url)
  ) {
    return {
      kind: "chrome-internal",
      reason:
        "Chrome does not allow extensions on browser pages (like New Tab or Settings). Open any website, or use the Converter tab.",
    };
  }
  if (
    /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons)(\/|$)/i.test(
      url
    )
  ) {
    return {
      kind: "web-store",
      reason:
        "Chrome blocks extensions on the Chrome Web Store. Open any other website, or use the Converter tab.",
    };
  }
  if (/\.pdf(\?|#|$)/i.test(url)) {
    return {
      kind: "pdf",
      reason:
        "PDF files cannot be changed directly. Copy any Meitei Mayek text from the PDF and paste it into the Converter tab.",
    };
  }
  if (/^file:\/\//i.test(url)) {
    return {
      kind: "file",
      reason: null,
    };
  }
  return {
    kind: "ok",
    reason: null,
  };
}
