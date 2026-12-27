import {
  hasMeiteiMayek,
  splitMayekTokens,
  transliterateToLatin,
} from "@meiteilon/meitei-mayek";
import {
  DEFAULT_SETTINGS,
  EXAMPLE_MAYEK,
  MODE_DISPLAY_NAMES,
  SETTINGS_KEYS,
  VALID_MODES,
  detectConverterMismatch,
  longAChoiceToPatch,
  normalizeSettings,
  resolveAnapStyle,
  transliterateScratchpadLatin,
} from "./shared.js";
import { BRAND_ICON_DATA_URI } from "./brand-icon.js";

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const SHOW_TEXT = 4;
const FILTER_ACCEPT = 1;
const FILTER_REJECT = 2;

export const MODE_LABELS = MODE_DISPLAY_NAMES;

export const MODE_SUBTITLES = {
  replace: "Point your mouse over any word to see original Meitei Mayek.",
  ruby: "English letters appear above each Meitei Mayek word.",
  inline: "English letters appear next to each Meitei Mayek word.",
  hover: "Page stays unchanged. Point at any word to see English letters.",
};

export const SKIP_TAGS = new Set([
  "HEAD",
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEXTAREA",
  "INPUT",
  "SELECT",
  "OPTION",
  "CODE",
  "PRE",
  "SVG",
  "MATH",
  "CANVAS",
  "IFRAME",
  "TEMPLATE",
  "RUBY",
  "RT",
  "RP",
  "TITLE",
]);

export function shouldSkipElement(el) {
  if (!el || el.nodeType !== ELEMENT_NODE) {
    return false;
  }
  const tagName = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
  if (SKIP_TAGS.has(tagName)) {
    return true;
  }
  if (el.isContentEditable) {
    return true;
  }
  if (typeof el.getAttribute === "function") {
    const ce = el.getAttribute("contenteditable");
    if (ce === "" || ce === "true" || ce === "plaintext-only") {
      return true;
    }
  }
  if (el.hasAttribute("data-mayek-reader")) {
    return true;
  }
  return false;
}

export function hasSkippedAncestor(node) {
  let cur = node.parentNode;
  while (cur && cur.nodeType === ELEMENT_NODE) {
    if (shouldSkipElement(cur)) {
      return true;
    }
    cur = cur.parentNode;
  }
  return false;
}

export function buildAnnotatedNode(originalText, settings, doc = document) {
  const normalized = normalizeSettings(settings);
  const anapStyle = resolveAnapStyle(normalized);
  const wrapper = doc.createElement("span");
  wrapper.className = "mayek-reader-group";
  wrapper.setAttribute("data-mayek-reader", "group");
  wrapper.setAttribute("data-mayek-orig", originalText);

  const segments = splitMayekTokens(originalText);

  for (const seg of segments) {
    if (!seg.isMayek) {
      wrapper.appendChild(doc.createTextNode(seg.text));
      continue;
    }

    const rom = transliterateToLatin(seg.text, { anapStyle, mode: "lenient" });
    if (!rom) {
      wrapper.appendChild(doc.createTextNode(seg.text));
      continue;
    }

    if (normalized.mode === "ruby") {
      const ruby = doc.createElement("ruby");
      ruby.className = "mayek-reader-ruby";
      ruby.setAttribute("data-mayek-reader", "ruby");
      ruby.appendChild(doc.createTextNode(seg.text));

      const rpOpen = doc.createElement("rp");
      rpOpen.textContent = " (";
      const rt = doc.createElement("rt");
      rt.className = "mayek-reader-rt";
      rt.textContent = rom;
      const rpClose = doc.createElement("rp");
      rpClose.textContent = ")";

      ruby.appendChild(rpOpen);
      ruby.appendChild(rt);
      ruby.appendChild(rpClose);
      wrapper.appendChild(ruby);
    } else if (normalized.mode === "inline") {
      wrapper.appendChild(doc.createTextNode(seg.text));
      const tag = doc.createElement("span");
      tag.className = "mayek-reader-inline";
      tag.setAttribute("data-mayek-reader", "inline");
      tag.textContent = rom;
      wrapper.appendChild(tag);
    } else if (normalized.mode === "replace") {
      const rep = doc.createElement("span");
      rep.className = "mayek-reader-replace";
      rep.setAttribute("data-mayek-reader", "replace");
      rep.setAttribute("data-mayek-text", seg.text);
      rep.textContent = rom;
      wrapper.appendChild(rep);
    } else if (normalized.mode === "hover") {
      const hov = doc.createElement("span");
      hov.className = "mayek-reader-hover";
      hov.setAttribute("data-mayek-reader", "hover");
      hov.setAttribute("data-rom-text", rom);
      hov.textContent = seg.text;
      wrapper.appendChild(hov);
    }
  }

  return wrapper;
}

export function annotateSubtree(rootNode, settings, doc = rootNode?.ownerDocument || document) {
  const normalized = normalizeSettings(settings);
  if (!rootNode || !normalized.enabled || !doc) {
    return;
  }

  const walker = doc.createTreeWalker(rootNode, SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !hasMeiteiMayek(node.nodeValue)) {
        return FILTER_REJECT;
      }
      if (hasSkippedAncestor(node)) {
        return FILTER_REJECT;
      }
      return FILTER_ACCEPT;
    },
  });

  const textNodes = [];
  let current;
  while ((current = walker.nextNode())) {
    textNodes.push(current);
  }

  for (const textNode of textNodes) {
    if (!textNode.parentNode) {
      continue;
    }
    const annotated = buildAnnotatedNode(textNode.nodeValue, normalized, doc);
    textNode.parentNode.replaceChild(annotated, textNode);
  }
}

export function restoreOriginalDOM(doc = document) {
  const groups = doc.querySelectorAll('span[data-mayek-reader="group"]');
  for (const group of groups) {
    const orig = group.getAttribute("data-mayek-orig");
    if (orig !== null && group.parentNode) {
      group.parentNode.replaceChild(doc.createTextNode(orig), group);
    }
  }
}

function getBundledFontFaceCss() {
  if (typeof chrome === "undefined" || !chrome.runtime || typeof chrome.runtime.getURL !== "function") {
    return "";
  }
  const fontUrl = chrome.runtime.getURL("fonts/NotoSansMeeteiMayek.woff2");
  if (!fontUrl) {
    return "";
  }
  return `
@font-face {
  font-family: "Noto Sans Meetei Mayek";
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  src: url("${fontUrl}") format("woff2");
  unicode-range: U+200C-200D, U+25CC, U+AAE0-AAF6, U+ABC0-ABFF;
}
`;
}

function buildPaneStyles(fontFaceCss) {
  return `
  ${fontFaceCss}

  :host {
    all: initial;
    position: fixed;
    right: 16px;
    bottom: 16px;
    z-index: 2147483646;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }

  * {
    box-sizing: border-box;
  }

  button:focus-visible,
  textarea:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .pane {
    --bg: #f4f8f5;
    --surface: #fbfdfb;
    --subtle: #e8f1eb;
    --text: #14221a;
    --muted: #42574b;
    --border: #d0e0d5;
    --accent: #1b6b45;
    --accent-on: #ffffff;
    --accent-soft: #ddf0e5;
    --off-bg: #eef2ef;
    --off-text: #4c5e53;
    --info-bg: #eef5fa;
    --info-border: #bdd6e8;
    --info-text: #164866;
    --rom-text: #134e6f;
    --rom-bg: #e4f2f8;
    --rom-border: #b8d8e8;
    --shadow: 0 10px 28px rgba(10, 26, 17, 0.22);

    width: 280px;
    background: var(--bg);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 12px;
    box-shadow: var(--shadow);
    overflow: hidden;
    font-size: 13px;
    line-height: 1.42;
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 28px);
  }

  .pane.mode-expanded {
    width: 344px;
  }

  .pane.is-minimized {
    width: auto;
    border-radius: 999px;
  }

  .pane.theme-dark {
    --bg: #0f1713;
    --surface: #1a2921;
    --subtle: #16221b;
    --text: #eaf3ed;
    --muted: #a6bdb0;
    --border: #283d31;
    --accent: #5ec992;
    --accent-on: #0b1811;
    --accent-soft: #163324;
    --off-bg: #202d26;
    --off-text: #a6bdb0;
    --info-bg: #132631;
    --info-border: #264c61;
    --info-text: #9bd9ee;
    --rom-text: #8cd4eb;
    --rom-bg: #122833;
    --rom-border: #234a5c;
    --shadow: 0 12px 32px rgba(0, 0, 0, 0.48);
  }

  .minimized-pill {
    appearance: none;
    display: none;
    align-items: center;
    gap: 7px;
    padding: 6px 12px 6px 7px;
    border: none;
    background: var(--surface);
    color: var(--text);
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .minimized-pill:hover {
    background: var(--subtle);
  }

  .pane.is-minimized .minimized-pill {
    display: inline-flex;
  }

  .pane.is-minimized .pane-header,
  .pane.is-minimized .pane-subtitle,
  .pane.is-minimized .pane-body {
    display: none;
  }

  .pane-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 10px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    cursor: grab;
    user-select: none;
  }

  .pane-header:active {
    cursor: grabbing;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }

  .mark {
    display: block;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    flex-shrink: 0;
  }

  .title-line {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .title {
    font-size: 13px;
    font-weight: 700;
    color: var(--text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .pill {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    border: 1px solid var(--accent);
    line-height: 1.4;
    flex-shrink: 0;
  }

  .pill.is-off {
    background: var(--off-bg);
    color: var(--off-text);
    border-color: var(--border);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .hdr-btn {
    appearance: none;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    border-radius: 6px;
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 600;
    padding: 3px 7px;
    cursor: pointer;
    line-height: 1.3;
  }

  .hdr-btn:hover {
    border-color: var(--accent);
    color: var(--accent);
  }

  .hdr-icon {
    padding: 3px 7px;
    font-size: 13px;
    line-height: 1.1;
  }

  .pane-subtitle {
    padding: 5px 10px 0;
    font-size: 11.5px;
    color: var(--muted);
    line-height: 1.35;
  }

  .pane-body {
    padding: 8px 10px 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
  }

  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 9px;
    padding: 8px 9px;
  }

  .card.is-dimmed {
    opacity: 0.65;
  }

  .label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-bottom: 5px;
  }

  .label {
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted);
  }

  .mayek-inline {
    font-family: "Noto Sans Meetei Mayek", "Nirmala UI", -apple-system, sans-serif;
  }

  .hint {
    margin: 0 0 6px;
    font-size: 11.5px;
    color: var(--muted);
    line-height: 1.35;
  }

  .footnote {
    margin: 6px 0 0;
    font-size: 11.5px;
    color: var(--muted);
    line-height: 1.35;
  }

  .shortcut {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
    color: var(--muted);
    background: var(--subtle);
    border: 1px solid var(--border);
    padding: 1px 5px;
    border-radius: 4px;
  }

  .seg-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .seg-label {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text);
  }

  .seg-toggle {
    display: inline-flex;
    padding: 2px;
    border-radius: 7px;
    background: var(--bg);
    border: 1px solid var(--border);
    gap: 2px;
  }

  .seg-btn {
    appearance: none;
    border: none;
    border-radius: 5px;
    padding: 4px 10px;
    background: transparent;
    color: var(--muted);
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .seg-btn:hover {
    color: var(--text);
  }

  .seg-btn.active {
    background: var(--accent);
    color: var(--accent-on);
  }

  .mode-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }

  .mode-grid-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .mode-btn {
    appearance: none;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 1px;
    padding: 6px 8px;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    font-family: inherit;
    cursor: pointer;
    text-align: left;
  }

  .mode-btn.centered {
    align-items: center;
    text-align: center;
    padding: 5px 4px;
  }

  .mode-btn strong {
    font-size: 12px;
  }

  .mode-btn span {
    font-size: 10.5px;
    color: var(--muted);
    line-height: 1.25;
  }

  .mode-btn:hover {
    border-color: var(--accent);
  }

  .mode-btn.active {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
  }

  .mode-btn.active span {
    color: var(--accent);
  }

  .pane.mode-compact .mode-btn {
    align-items: center;
    text-align: center;
    padding: 6px 4px;
  }

  .pane.mode-compact .mode-btn span,
  .pane.mode-compact .expanded-only {
    display: none;
  }

  .pane.mode-expanded .compact-only {
    display: none;
  }

  .mini-btn {
    appearance: none;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    border-radius: 5px;
    font-family: inherit;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 7px;
    cursor: pointer;
  }

  .mini-btn:hover:not(:disabled) {
    border-color: var(--accent);
    color: var(--accent);
  }

  .mini-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .scratch-block {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .scratch-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .scratch-header label {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--text);
  }

  .scratch-divider {
    text-align: center;
    margin: 5px 0;
    font-size: 11px;
    color: var(--muted);
  }

  .mismatch-notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-top: 6px;
    padding: 5px 7px;
    border-radius: 6px;
    background: var(--info-bg);
    border: 1px solid var(--info-border);
    color: var(--info-text);
    font-size: 11px;
    line-height: 1.3;
  }

  .mismatch-notice[hidden] {
    display: none;
  }

  textarea {
    width: 100%;
    padding: 6px 8px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 12.5px;
    line-height: 1.4;
    resize: vertical;
  }

  textarea:focus {
    border-color: var(--accent);
  }

  textarea.mayek-textarea {
    background: var(--rom-bg);
    border-color: var(--rom-border);
    color: var(--rom-text);
    font-family: "Noto Sans Meetei Mayek", "Nirmala UI", -apple-system, sans-serif;
    font-size: 14.5px;
  }

  .pane-footer-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 11px;
    color: var(--muted);
    padding: 0 2px;
  }

  .text-link-btn {
    appearance: none;
    border: none;
    background: transparent;
    color: var(--muted);
    font-family: inherit;
    font-size: 11px;
    text-decoration: underline;
    cursor: pointer;
    padding: 0;
  }

  .text-link-btn:hover {
    color: var(--accent);
  }
`;
}

export function initContentScript() {
  if (window.__mayekReaderInitialized) {
    return;
  }
  window.__mayekReaderInitialized = true;

  const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");
  const shortcutLabel = isMac ? "Option+M" : "Alt+M";

  let currentSettings = { ...DEFAULT_SETTINGS };
  let lastDomState = null;
  let observer = null;
  let mutationTimer = null;
  let pendingRoots = new Set();
  let isApplying = false;
  let hasAppliedInitialSettings = false;

  // Per-tab floating bar states (not persisted globally)
  let paneMinimized = false;
  let paneHiddenForTab = false;
  let paneForcedVisible = false;

  // Inject bundled Meitei Mayek font into document head so tooltips render cleanly everywhere
  function ensureBundledFontLoaded() {
    const fontCss = getBundledFontFaceCss();
    if (!fontCss || !document.head || document.getElementById("mayek-reader-font-face")) {
      return;
    }
    const style = document.createElement("style");
    style.id = "mayek-reader-font-face";
    style.setAttribute("data-mayek-reader", "font");
    style.textContent = fontCss;
    document.head.appendChild(style);
  }

  function getAnnotatedCount() {
    return document.querySelectorAll('span[data-mayek-reader="group"]').length;
  }

  function hasDomSettingsChanged(next) {
    if (!lastDomState) {
      return true;
    }
    return (
      lastDomState.enabled !== next.enabled ||
      lastDomState.mode !== next.mode ||
      lastDomState.longA !== next.longA ||
      lastDomState.longAStyle !== next.longAStyle
    );
  }

  function applySettings(nextSettings, options) {
    const opts = options || {};
    const normalized = normalizeSettings(nextSettings);
    if (opts.forceShowPane) {
      paneHiddenForTab = false;
      paneMinimized = false;
      paneForcedVisible = true;
    }
    const domChanged = opts.forceDom || hasDomSettingsChanged(normalized);
    currentSettings = normalized;
    hasAppliedInitialSettings = true;

    ensureBundledFontLoaded();

    if (domChanged) {
      lastDomState = {
        enabled: currentSettings.enabled,
        mode: currentSettings.mode,
        longA: currentSettings.longA,
        longAStyle: currentSettings.longAStyle,
      };

      isApplying = true;
      try {
        hideTooltip();
        restoreOriginalDOM(document);
        if (currentSettings.enabled && document.body) {
          annotateSubtree(document.body, currentSettings, document);
        }
      } finally {
        isApplying = false;
      }

      if (!currentSettings.enabled) {
        stopObserver();
      } else {
        startObserver();
      }
    }

    syncStickyPane();
  }

  function persistSettings(patch) {
    const next = normalizeSettings({ ...currentSettings, ...patch });
    applySettings(next);
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set(next);
    }
    return next;
  }

  function flushMutations() {
    mutationTimer = null;
    if (!currentSettings.enabled || isApplying) {
      pendingRoots.clear();
      return;
    }
    const roots = Array.from(pendingRoots);
    pendingRoots.clear();
    const prevCount = getAnnotatedCount();
    isApplying = true;
    try {
      for (const node of roots) {
        if (!document.contains(node)) {
          continue;
        }
        if (node.nodeType === ELEMENT_NODE) {
          if (!shouldSkipElement(node) && !hasSkippedAncestor(node)) {
            annotateSubtree(node, currentSettings, document);
          }
        } else if (node.nodeType === TEXT_NODE) {
          if (node.nodeValue && hasMeiteiMayek(node.nodeValue) && !hasSkippedAncestor(node)) {
            const annotated = buildAnnotatedNode(node.nodeValue, currentSettings, document);
            if (node.parentNode) {
              node.parentNode.replaceChild(annotated, node);
            }
          }
        }
      }
    } finally {
      isApplying = false;
    }
    if (prevCount === 0 && getAnnotatedCount() > 0) {
      syncStickyPane();
    }
  }

  function startObserver() {
    if (observer || !document.body) {
      return;
    }
    observer = new MutationObserver((mutations) => {
      if (isApplying || !currentSettings.enabled) {
        return;
      }
      for (const m of mutations) {
        if (
          m.target &&
          m.target.nodeType === ELEMENT_NODE &&
          m.target.hasAttribute("data-mayek-reader")
        ) {
          continue;
        }
        for (const added of m.addedNodes) {
          if (
            added.nodeType === ELEMENT_NODE &&
            added.hasAttribute("data-mayek-reader")
          ) {
            continue;
          }
          pendingRoots.add(added);
        }
      }
      if (pendingRoots.size > 0 && !mutationTimer) {
        mutationTimer = window.setTimeout(flushMutations, 150);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (mutationTimer) {
      window.clearTimeout(mutationTimer);
      mutationTimer = null;
    }
    pendingRoots.clear();
  }

  // --- Hover tooltip (original Mayek in Replace mode, English letters in Hover mode) ---

  let tooltipEl = null;
  let activeTooltipTarget = null;

  function getTooltipEl() {
    if (tooltipEl && document.contains(tooltipEl)) {
      return tooltipEl;
    }
    tooltipEl = document.getElementById("mayek-reader-tooltip");
    if (!tooltipEl && document.body) {
      tooltipEl = document.createElement("div");
      tooltipEl.id = "mayek-reader-tooltip";
      tooltipEl.setAttribute("data-mayek-reader", "tooltip");
      tooltipEl.setAttribute("role", "tooltip");
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }

  function showTooltip(target) {
    const kind = target.getAttribute("data-mayek-reader");
    const isRomanized = kind === "hover";
    const text = isRomanized
      ? target.getAttribute("data-rom-text")
      : target.getAttribute("data-mayek-text");
    if (!text) {
      return;
    }
    const tip = getTooltipEl();
    if (!tip) {
      return;
    }

    activeTooltipTarget = target;
    tip.classList.toggle("is-romanized", isRomanized);
    tip.textContent = text;
    tip.style.left = "0px";
    tip.style.top = "0px";
    tip.classList.add("is-visible");

    const rects = typeof target.getClientRects === "function" ? target.getClientRects() : null;
    const rect = rects && rects.length > 0 ? rects[0] : target.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const gap = 7;
    const pad = 8;

    let top = rect.top - tipRect.height - gap;
    if (top < pad) {
      top = rect.bottom + gap;
    }

    let left = rect.left + (rect.width - tipRect.width) / 2;
    const maxLeft = window.innerWidth - tipRect.width - pad;
    if (left < pad) {
      left = pad;
    } else if (left > maxLeft) {
      left = Math.max(pad, maxLeft);
    }

    tip.style.left = Math.round(left) + "px";
    tip.style.top = Math.round(top) + "px";
  }

  function hideTooltip() {
    if (!activeTooltipTarget && (!tooltipEl || !tooltipEl.classList.contains("is-visible"))) {
      return;
    }
    activeTooltipTarget = null;
    if (tooltipEl) {
      tooltipEl.classList.remove("is-visible");
    }
  }

  document.addEventListener("pointerover", (event) => {
    if (
      !currentSettings.enabled ||
      (currentSettings.mode !== "replace" && currentSettings.mode !== "hover")
    ) {
      return;
    }
    const el = event.target && event.target.nodeType === ELEMENT_NODE ? event.target : null;
    const expectedKind = currentSettings.mode;
    if (!el || el.getAttribute("data-mayek-reader") !== expectedKind) {
      if (activeTooltipTarget) {
        hideTooltip();
      }
      return;
    }
    if (el !== activeTooltipTarget) {
      showTooltip(el);
    }
  });

  document.addEventListener("pointerout", (event) => {
    if (activeTooltipTarget && event.target === activeTooltipTarget) {
      hideTooltip();
    }
  });

  window.addEventListener("scroll", hideTooltip, { passive: true, capture: true });
  window.addEventListener("blur", hideTooltip);

  // --- Floating status toast ---

  let toastTimer = null;
  function showToast(message, durationMs) {
    if (!document.body) {
      return;
    }
    let toast = document.getElementById("mayek-reader-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "mayek-reader-toast";
      toast.setAttribute("data-mayek-reader", "toast");
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("is-visible");
    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
    }, durationMs || 2400);
  }

  // --- Sticky On-Page Floating Bar (Shadow DOM: compact / expanded / minimized / closed) ---

  let paneHost = null;
  let paneEls = null;
  let paneLastScratchSource = "latin";
  let panePendingMismatchAction = null;
  let paneDraggedPos = null; // { left, top } once dragged
  const paneCopyTimers = new WeakMap();

  function isHostDarkTheme() {
    const html = document.documentElement;
    if (!html) {
      return false;
    }
    if (
      html.classList.contains("skin-theme-clientpref-night") ||
      html.getAttribute("data-theme") === "dark"
    ) {
      return true;
    }
    if (html.classList.contains("skin-theme-clientpref-day")) {
      return false;
    }
    return Boolean(
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    );
  }

  function syncPaneTheme() {
    if (paneEls && paneEls.root) {
      paneEls.root.classList.toggle("theme-dark", isHostDarkTheme());
    }
  }

  // Live-sync dark theme when host page (e.g. Wikipedia Day/Night) or OS theme changes
  if (typeof MutationObserver !== "undefined" && document.documentElement) {
    const themeObserver = new MutationObserver(() => {
      syncPaneTheme();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
  }
  if (typeof window.matchMedia === "function") {
    const darkMedia = window.matchMedia("(prefers-color-scheme: dark)");
    if (darkMedia && typeof darkMedia.addEventListener === "function") {
      darkMedia.addEventListener("change", syncPaneTheme);
    }
  }

  function clampPanePosition() {
    if (!paneHost || !paneDraggedPos) {
      return;
    }
    const rect = paneHost.getBoundingClientRect();
    const pad = 8;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    paneDraggedPos.left = Math.min(Math.max(pad, paneDraggedPos.left), maxLeft);
    paneDraggedPos.top = Math.min(Math.max(pad, paneDraggedPos.top), maxTop);
    paneHost.style.left = Math.round(paneDraggedPos.left) + "px";
    paneHost.style.top = Math.round(paneDraggedPos.top) + "px";
    paneHost.style.right = "auto";
    paneHost.style.bottom = "auto";
  }

  function attachPaneDrag(headerEl) {
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    headerEl.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) {
        return;
      }
      if (event.target && event.target.closest && event.target.closest("button")) {
        return;
      }
      const rect = paneHost.getBoundingClientRect();
      dragging = true;
      offsetX = event.clientX - rect.left;
      offsetY = event.clientY - rect.top;
      paneDraggedPos = { left: rect.left, top: rect.top };
      headerEl.setPointerCapture(event.pointerId);
      event.preventDefault();
    });

    headerEl.addEventListener("pointermove", (event) => {
      if (!dragging) {
        return;
      }
      paneDraggedPos = {
        left: event.clientX - offsetX,
        top: event.clientY - offsetY,
      };
      clampPanePosition();
    });

    const endDrag = () => {
      dragging = false;
    };
    headerEl.addEventListener("pointerup", endDrag);
    headerEl.addEventListener("pointercancel", endDrag);
  }

  function flashMiniButton(btn, label) {
    const prevTimer = paneCopyTimers.get(btn);
    if (prevTimer) {
      window.clearTimeout(prevTimer);
    }
    btn.textContent = label || "Copied";
    const timer = window.setTimeout(() => {
      btn.textContent = "Copy";
      paneCopyTimers.delete(btn);
    }, 1400);
    paneCopyTimers.set(btn, timer);
  }

  async function copyPaneField(textarea, btn) {
    const value = textarea.value;
    if (!value) {
      return;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        flashMiniButton(btn, "Copied");
        return;
      }
    } catch (_err) {
      // Fall through to execCommand
    }
    try {
      textarea.focus();
      textarea.select();
      const ok = document.execCommand && document.execCommand("copy");
      if (ok) {
        flashMiniButton(btn, "Copied");
      } else {
        flashMiniButton(btn, isMac ? "Cmd+C" : "Ctrl+C");
      }
    } catch (_err) {
      textarea.select();
      flashMiniButton(btn, isMac ? "Cmd+C" : "Ctrl+C");
    }
  }

  function updatePaneConverterButtons() {
    if (!paneEls) {
      return;
    }
    const hasLatin = Boolean(paneEls.scratchLatin.value);
    const hasMayek = Boolean(paneEls.scratchMayek.value);
    paneEls.copyLatinBtn.disabled = !hasLatin;
    paneEls.copyMayekBtn.disabled = !hasMayek;
    paneEls.scratchClearBtn.disabled = !hasLatin && !hasMayek;
  }

  function hidePaneMismatch() {
    panePendingMismatchAction = null;
    if (paneEls && paneEls.mismatchNotice) {
      paneEls.mismatchNotice.hidden = true;
    }
    if (paneEls && paneEls.mismatchFixBtn) {
      paneEls.mismatchFixBtn.hidden = true;
    }
  }

  function showPaneMismatch(text, fixLabel, onFix) {
    if (!paneEls || !paneEls.mismatchNotice || !paneEls.mismatchText) {
      return;
    }
    paneEls.mismatchText.textContent = text;
    paneEls.mismatchNotice.hidden = false;
    if (paneEls.mismatchFixBtn && fixLabel && typeof onFix === "function") {
      paneEls.mismatchFixBtn.textContent = fixLabel;
      paneEls.mismatchFixBtn.hidden = false;
      panePendingMismatchAction = onFix;
    } else if (paneEls.mismatchFixBtn) {
      paneEls.mismatchFixBtn.hidden = true;
      panePendingMismatchAction = null;
    }
  }

  function ensureStickyPane() {
    if (paneHost && document.contains(paneHost) && paneEls) {
      return paneEls;
    }
    if (!document.body) {
      return null;
    }

    paneHost = document.getElementById("mayek-reader-pane-host");
    if (!paneHost) {
      paneHost = document.createElement("div");
      paneHost.id = "mayek-reader-pane-host";
      paneHost.setAttribute("data-mayek-reader", "pane");
      document.body.appendChild(paneHost);
    }

    const shadow = paneHost.shadowRoot || paneHost.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>${buildPaneStyles(getBundledFontFaceCss())}</style>
      <aside class="pane mode-compact" id="paneRoot" aria-label="Meitei Mayek Reader controls">
        <button type="button" class="minimized-pill" id="restorePillBtn" title="Open Mayek Reader controls">
          <img class="mark" src="${BRAND_ICON_DATA_URI}" alt="" width="22" height="22" />
          <span id="minimizedLabel">Mayek: Replace</span>
        </button>

        <div class="pane-header" id="paneHeader" title="Drag to move">
          <div class="brand">
            <img class="mark" src="${BRAND_ICON_DATA_URI}" alt="" width="24" height="24" />
            <div class="title-line">
              <span class="title">Mayek Reader</span>
              <span class="pill expanded-only" id="statusPill">On</span>
            </div>
          </div>
          <div class="header-actions">
            <button type="button" class="hdr-btn" id="toggleSizeBtn" title="Switch between compact and expanded controls">Expand</button>
            <button type="button" class="hdr-btn hdr-icon" id="minimizePaneBtn" title="Minimize to a small corner pill" aria-label="Minimize floating bar">&minus;</button>
            <button type="button" class="hdr-btn hdr-icon" id="closePaneBtn" title="Hide on this page (reopen from extension icon)" aria-label="Hide floating bar on this page">&times;</button>
          </div>
        </div>

        <div class="pane-subtitle" id="paneSubtitle">
          Drag top bar to move.
        </div>

        <div class="pane-body">
          <div class="card">
            <div class="seg-row">
              <span class="seg-label">Page reading</span>
              <div class="seg-toggle" role="group" aria-label="Page reading on or off">
                <button type="button" class="seg-btn" id="paneOnBtn" aria-pressed="true">On</button>
                <button type="button" class="seg-btn" id="paneOffBtn" aria-pressed="false">Off</button>
              </div>
            </div>
          </div>

          <div class="card" id="modeCard">
            <div class="label-row">
              <span class="label">Display mode</span>
              <span class="shortcut" id="paneShortcut">${shortcutLabel}</span>
            </div>
            <div class="mode-grid" id="modeButtons" role="group" aria-label="Display mode">
              <button type="button" class="mode-btn" data-mode="replace" aria-pressed="true">
                <strong>Replace</strong>
                <span>Swap to English</span>
              </button>
              <button type="button" class="mode-btn" data-mode="ruby" aria-pressed="false">
                <strong>Above</strong>
                <span>Above each word</span>
              </button>
              <button type="button" class="mode-btn" data-mode="inline" aria-pressed="false">
                <strong>Beside</strong>
                <span>Next to each word</span>
              </button>
              <button type="button" class="mode-btn" data-mode="hover" aria-pressed="false">
                <strong>Hover</strong>
                <span>Point at word</span>
              </button>
            </div>
            <p class="footnote compact-only" id="compactModeHint">
              Point your mouse over any word to see original Meitei Mayek.
            </p>
          </div>

          <div class="card expanded-only">
            <div class="label-row">
              <span class="label">Long &ldquo;a&rdquo; spelling (<span class="mayek-inline">ꯀꯥ</span>)</span>
            </div>
            <div class="mode-grid mode-grid-3" id="longAButtons" role="group" aria-label="Long a spelling">
              <button type="button" class="mode-btn centered" data-long-a="aa" aria-pressed="true">
                <strong>aa</strong>
                <span>leibaak</span>
              </button>
              <button type="button" class="mode-btn centered" data-long-a="macron" aria-pressed="false">
                <strong>&#257;</strong>
                <span>leib&#257;k</span>
              </button>
              <button type="button" class="mode-btn centered" data-long-a="a" aria-pressed="false">
                <strong>a</strong>
                <span>leibak</span>
              </button>
            </div>
          </div>

          <div class="card expanded-only">
            <div class="label-row">
              <span class="label">Two-way converter</span>
              <div style="display:flex;gap:4px;">
                <button type="button" class="mini-btn" id="scratchExampleBtn">Example</button>
                <button type="button" class="mini-btn" id="scratchClearBtn" disabled>Clear</button>
              </div>
            </div>
            <p class="hint">
              Sound spelling between scripts (not translation).
            </p>

            <div class="scratch-block">
              <div class="scratch-header">
                <label for="scratchLatin">Meiteilon in English letters</label>
                <button type="button" class="mini-btn" id="copyLatinBtn" disabled>Copy</button>
              </div>
              <textarea
                id="scratchLatin"
                rows="2"
                placeholder="Type Manipuri in English letters (e.g., meiteilon, leibaak)..."
              ></textarea>
            </div>

            <div class="mismatch-notice" id="mismatchNotice" role="status" aria-live="polite" hidden>
              <span id="mismatchText"></span>
              <button type="button" class="mini-btn" id="mismatchFixBtn" hidden>Convert</button>
            </div>

            <div class="scratch-divider" aria-hidden="true">&#8645; Updates both ways</div>

            <div class="scratch-block">
              <div class="scratch-header">
                <label for="scratchMayek">Meitei Mayek</label>
                <button type="button" class="mini-btn" id="copyMayekBtn" disabled>Copy</button>
              </div>
              <textarea
                id="scratchMayek"
                class="mayek-textarea"
                rows="2"
                placeholder="Type or paste Meitei Mayek (e.g., ꯃꯩꯇꯩꯂꯣꯟ, ꯂꯩꯕꯥꯛ)..."
              ></textarea>
            </div>
          </div>

          <div class="pane-footer-row">
            <span class="compact-only">Expand for converter</span>
            <span class="expanded-only">Floating bar</span>
            <button type="button" class="text-link-btn" id="hideEverywhereBtn">Hide on all pages</button>
          </div>
        </div>
      </aside>
    `;

    paneEls = {
      root: shadow.getElementById("paneRoot"),
      header: shadow.getElementById("paneHeader"),
      restorePillBtn: shadow.getElementById("restorePillBtn"),
      minimizedLabel: shadow.getElementById("minimizedLabel"),
      statusPill: shadow.getElementById("statusPill"),
      toggleSizeBtn: shadow.getElementById("toggleSizeBtn"),
      minimizePaneBtn: shadow.getElementById("minimizePaneBtn"),
      closePaneBtn: shadow.getElementById("closePaneBtn"),
      hideEverywhereBtn: shadow.getElementById("hideEverywhereBtn"),
      paneSubtitle: shadow.getElementById("paneSubtitle"),
      paneOnBtn: shadow.getElementById("paneOnBtn"),
      paneOffBtn: shadow.getElementById("paneOffBtn"),
      modeCard: shadow.getElementById("modeCard"),
      modeButtons: Array.from(shadow.querySelectorAll("#modeButtons .mode-btn")),
      compactModeHint: shadow.getElementById("compactModeHint"),
      longAButtons: Array.from(shadow.querySelectorAll("#longAButtons [data-long-a]")),
      scratchLatin: shadow.getElementById("scratchLatin"),
      scratchMayek: shadow.getElementById("scratchMayek"),
      scratchExampleBtn: shadow.getElementById("scratchExampleBtn"),
      scratchClearBtn: shadow.getElementById("scratchClearBtn"),
      copyLatinBtn: shadow.getElementById("copyLatinBtn"),
      copyMayekBtn: shadow.getElementById("copyMayekBtn"),
      mismatchNotice: shadow.getElementById("mismatchNotice"),
      mismatchText: shadow.getElementById("mismatchText"),
      mismatchFixBtn: shadow.getElementById("mismatchFixBtn"),
    };

    attachPaneDrag(paneEls.header);

    // Stop host page keyboard shortcuts (e.g. Wikipedia '/') from firing while typing in converter
    for (const ta of [paneEls.scratchLatin, paneEls.scratchMayek]) {
      for (const evtName of ["keydown", "keyup", "keypress"]) {
        ta.addEventListener(evtName, (e) => {
          e.stopPropagation();
        });
      }
    }

    paneEls.restorePillBtn.addEventListener("click", () => {
      paneMinimized = false;
      syncStickyPane();
      window.requestAnimationFrame(clampPanePosition);
    });

    paneEls.minimizePaneBtn.addEventListener("click", () => {
      paneMinimized = true;
      syncStickyPane();
      window.requestAnimationFrame(clampPanePosition);
    });

    paneEls.closePaneBtn.addEventListener("click", () => {
      paneHiddenForTab = true;
      syncStickyPane();
      showToast("Floating bar hidden on this page. Reopen anytime from the extension icon.", 2800);
    });

    paneEls.hideEverywhereBtn.addEventListener("click", () => {
      paneHiddenForTab = true;
      persistSettings({ paneMode: "closed" });
      showToast("Floating bar hidden on all pages. Reopen from More options in the extension icon.", 3200);
    });

    paneEls.paneOnBtn.addEventListener("click", () => {
      persistSettings({ enabled: true });
    });

    paneEls.paneOffBtn.addEventListener("click", () => {
      persistSettings({ enabled: false });
    });

    for (const btn of paneEls.modeButtons) {
      btn.addEventListener("click", () => {
        persistSettings({ enabled: true, mode: btn.dataset.mode });
      });
    }

    for (const btn of paneEls.longAButtons) {
      btn.addEventListener("click", () => {
        persistSettings(longAChoiceToPatch(btn.dataset.longA));
      });
    }

    paneEls.toggleSizeBtn.addEventListener("click", () => {
      const nextPane = currentSettings.paneMode === "expanded" ? "compact" : "expanded";
      persistSettings({ paneMode: nextPane });
      window.requestAnimationFrame(clampPanePosition);
    });

    paneEls.scratchLatin.addEventListener("input", () => {
      const val = paneEls.scratchLatin.value;
      if (!val) {
        paneEls.scratchMayek.value = "";
        hidePaneMismatch();
        updatePaneConverterButtons();
        return;
      }
      if (detectConverterMismatch("latin", val) === "mayek-in-latin") {
        paneLastScratchSource = "mayek";
        paneEls.scratchMayek.value = val;
        paneEls.scratchLatin.value = transliterateToLatin(val, {
          anapStyle: resolveAnapStyle(currentSettings),
          mode: "lenient",
        });
        showPaneMismatch("Moved Meitei Mayek text to the box below.");
        updatePaneConverterButtons();
        return;
      }
      hidePaneMismatch();
      paneLastScratchSource = "latin";
      paneEls.scratchMayek.value = transliterateScratchpadLatin(val);
      updatePaneConverterButtons();
    });

    paneEls.scratchMayek.addEventListener("input", () => {
      const val = paneEls.scratchMayek.value;
      if (!val) {
        paneEls.scratchLatin.value = "";
        hidePaneMismatch();
        updatePaneConverterButtons();
        return;
      }
      if (detectConverterMismatch("mayek", val) === "latin-in-mayek") {
        paneLastScratchSource = "mayek";
        paneEls.scratchLatin.value = val;
        showPaneMismatch("Looks like English letters.", "Convert", () => {
          const englishText = paneEls.scratchMayek.value;
          paneLastScratchSource = "latin";
          paneEls.scratchLatin.value = englishText;
          paneEls.scratchMayek.value = transliterateScratchpadLatin(englishText);
          hidePaneMismatch();
          updatePaneConverterButtons();
          paneEls.scratchLatin.focus();
        });
        updatePaneConverterButtons();
        return;
      }
      hidePaneMismatch();
      paneLastScratchSource = "mayek";
      paneEls.scratchLatin.value = transliterateToLatin(val, {
        anapStyle: resolveAnapStyle(currentSettings),
        mode: "lenient",
      });
      updatePaneConverterButtons();
    });

    if (paneEls.mismatchFixBtn) {
      paneEls.mismatchFixBtn.addEventListener("click", () => {
        if (typeof panePendingMismatchAction === "function") {
          panePendingMismatchAction();
        }
      });
    }

    if (paneEls.scratchExampleBtn) {
      paneEls.scratchExampleBtn.addEventListener("click", () => {
        hidePaneMismatch();
        paneLastScratchSource = "mayek";
        paneEls.scratchMayek.value = EXAMPLE_MAYEK;
        paneEls.scratchLatin.value = transliterateToLatin(EXAMPLE_MAYEK, {
          anapStyle: resolveAnapStyle(currentSettings),
          mode: "lenient",
        });
        updatePaneConverterButtons();
      });
    }

    paneEls.scratchClearBtn.addEventListener("click", () => {
      paneEls.scratchLatin.value = "";
      paneEls.scratchMayek.value = "";
      hidePaneMismatch();
      updatePaneConverterButtons();
      paneEls.scratchLatin.focus();
    });

    paneEls.copyLatinBtn.addEventListener("click", () =>
      copyPaneField(paneEls.scratchLatin, paneEls.copyLatinBtn)
    );
    paneEls.copyMayekBtn.addEventListener("click", () =>
      copyPaneField(paneEls.scratchMayek, paneEls.copyMayekBtn)
    );

    return paneEls;
  }

  function shouldHideFloatingBar() {
    if (currentSettings.paneMode === "closed" || paneHiddenForTab) {
      return true;
    }
    // Avoid popping up an unhelpful floating bar on English-only pages with zero Mayek tokens,
    // unless the user explicitly opened the bar or expanded it for the converter.
    if (
      currentSettings.enabled &&
      !paneForcedVisible &&
      currentSettings.paneMode !== "expanded" &&
      getAnnotatedCount() === 0
    ) {
      return true;
    }
    return false;
  }

  function syncStickyPane() {
    if (shouldHideFloatingBar()) {
      if (paneHost) {
        paneHost.style.display = "none";
      }
      return;
    }

    const els = ensureStickyPane();
    if (!els || !paneHost) {
      return;
    }

    paneHost.style.display = "block";
    const isExpanded = currentSettings.paneMode === "expanded";
    els.root.classList.toggle("mode-expanded", isExpanded);
    els.root.classList.toggle("mode-compact", !isExpanded);
    els.root.classList.toggle("is-minimized", paneMinimized);
    els.root.classList.toggle("theme-dark", isHostDarkTheme());

    const modeName = MODE_LABELS[currentSettings.mode] || currentSettings.mode;
    els.minimizedLabel.textContent = currentSettings.enabled
      ? `Mayek: ${modeName}`
      : "Mayek: Off";

    els.toggleSizeBtn.textContent = isExpanded ? "Compact" : "Expand";
    els.toggleSizeBtn.title = isExpanded
      ? "Switch to compact bar with quick controls"
      : "Show long-a options and two-way converter";
    els.paneSubtitle.textContent = isExpanded
      ? "Drag top bar to move, \u2212 to shrink, or \u00d7 to hide on this page."
      : "Drag top bar to move.";

    els.statusPill.textContent = currentSettings.enabled ? "On" : "Off";
    els.statusPill.classList.toggle("is-off", !currentSettings.enabled);
    els.paneOnBtn.classList.toggle("active", currentSettings.enabled);
    els.paneOffBtn.classList.toggle("active", !currentSettings.enabled);
    els.paneOnBtn.setAttribute("aria-pressed", String(currentSettings.enabled));
    els.paneOffBtn.setAttribute("aria-pressed", String(!currentSettings.enabled));

    els.modeCard.classList.toggle("is-dimmed", !currentSettings.enabled);
    for (const btn of els.modeButtons) {
      const active = btn.dataset.mode === currentSettings.mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    }
    els.compactModeHint.textContent = currentSettings.enabled
      ? MODE_SUBTITLES[currentSettings.mode]
      : "Paused. Click any mode or On above to show English letters.";

    const activeLongA = resolveAnapStyle(currentSettings);
    for (const btn of els.longAButtons) {
      const active = btn.dataset.longA === activeLongA;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    }

    if (paneLastScratchSource === "mayek" && els.scratchMayek.value) {
      els.scratchLatin.value = transliterateToLatin(els.scratchMayek.value, {
        anapStyle: activeLongA,
        mode: "lenient",
      });
    }
    updatePaneConverterButtons();

    if (paneDraggedPos) {
      window.requestAnimationFrame(clampPanePosition);
    }
  }

  window.addEventListener("resize", clampPanePosition, { passive: true });

  // Keyboard shortcut: Alt+M (Option+M on macOS) cycles through display modes and Off state
  document.addEventListener("keydown", (event) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    const isKeyM =
      event.code === "KeyM" ||
      (typeof event.key === "string" && event.key.toLowerCase() === "m");
    if (!isKeyM) {
      return;
    }
    const target = event.target;
    if (
      target &&
      target.nodeType === ELEMENT_NODE &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }
    event.preventDefault();
    if (!currentSettings.enabled) {
      persistSettings({ enabled: true, mode: "replace" });
      showToast(`Display mode: ${MODE_LABELS.replace} (${shortcutLabel} to switch)`);
      return;
    }
    const idx = VALID_MODES.indexOf(currentSettings.mode);
    if (idx === -1 || idx === VALID_MODES.length - 1) {
      persistSettings({ enabled: false });
      showToast(`Page reading: Off (${shortcutLabel} to turn back on)`);
    } else {
      const nextMode = VALID_MODES[idx + 1];
      persistSettings({ enabled: true, mode: nextMode });
      showToast(`Display mode: ${MODE_LABELS[nextMode]} (${shortcutLabel} to switch)`);
    }
  });

  // Listen for direct updates from the extension popup
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message !== "object") {
        return;
      }
      if (message.type === "MAYEK_READER_PING") {
        sendResponse({
          ok: true,
          settings: currentSettings,
          annotatedCount: getAnnotatedCount(),
        });
        return;
      }
      if (message.type === "MAYEK_READER_UPDATE" && message.settings) {
        applySettings(message.settings, { forceShowPane: Boolean(message.forceShowPane) });
        sendResponse({
          ok: true,
          settings: currentSettings,
          annotatedCount: getAnnotatedCount(),
        });
      }
    });
  }

  // Keep multiple open tabs synced when settings change
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") {
        return;
      }
      const patch = {};
      let changed = false;
      for (const key of SETTINGS_KEYS) {
        if (changes[key]) {
          patch[key] = changes[key].newValue;
          changed = true;
        }
      }
      if (changed) {
        applySettings({ ...currentSettings, ...patch });
      }
    });
  }

  // Initial load from storage (guarded so manual injection does not rewrite the DOM twice)
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(null, (stored) => {
      if (hasAppliedInitialSettings) {
        return;
      }
      applySettings(stored || DEFAULT_SETTINGS, { forceDom: true });
    });
  } else {
    applySettings(DEFAULT_SETTINGS, { forceDom: true });
  }
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  initContentScript();
}
