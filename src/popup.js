import { transliterateToLatin } from "@meiteilon/meitei-mayek";
import {
  DEFAULT_SETTINGS,
  EXAMPLE_MAYEK,
  MODE_DISPLAY_NAMES,
  PREVIEW_WORD_MAYEK,
  SETTINGS_KEYS,
  classifyTabUrl,
  detectConverterMismatch,
  isAutoRunUrl,
  longAChoiceToPatch,
  normalizeSettings,
  resolveAnapStyle,
  transliterateScratchpadLatin,
} from "./shared.js";

const MODE_TIPS = {
  replace: "Point your mouse over any word to see the original Meitei Mayek.",
  ruby: "English letters appear directly above each Meitei Mayek word.",
  inline: "English letters appear right next to each Meitei Mayek word.",
  hover: "Original page stays untouched. Point your mouse over any word to see English letters.",
};

let settings = { ...DEFAULT_SETTINGS };
let lastScratchSource = "latin"; // "latin" | "mayek"
let pendingMismatchAction = null;
let loadingRetryTimer = null;
const copyTimers = new WeakMap();

const tabPageBtn = document.getElementById("tabPageBtn");
const tabConverterBtn = document.getElementById("tabConverterBtn");
const panelPage = document.getElementById("panelPage");
const panelConverter = document.getElementById("panelConverter");

const actionPanel = document.getElementById("actionPanel");
const activeControlsRow = document.getElementById("activeControlsRow");
const actionTitle = document.getElementById("actionTitle");
const pageOnBtn = document.getElementById("pageOnBtn");
const pageOffBtn = document.getElementById("pageOffBtn");
const applyTabBtn = document.getElementById("applyTabBtn");
const statusText = document.getElementById("statusText");
const recoveryActions = document.getElementById("recoveryActions");
const openWikiBtn = document.getElementById("openWikiBtn");
const openSettingsBtn = document.getElementById("openSettingsBtn");
const goConverterBtn = document.getElementById("goConverterBtn");

const modePanel = document.getElementById("modePanel");
const modePreview = document.getElementById("modePreview");
const modeButtons = Array.from(document.querySelectorAll("#modeButtons .mode-btn"));
const modeTip = document.getElementById("modeTip");

const longAButtons = Array.from(
  document.querySelectorAll("#longAButtons [data-long-a], #converterLongAButtons [data-long-a]")
);
const paneModeButtons = Array.from(document.querySelectorAll("#paneModeButtons .mode-btn"));
const headerGuideBtn = document.getElementById("headerGuideBtn");
const openWelcomeBtn = document.getElementById("openWelcomeBtn");

const scratchLatin = document.getElementById("scratchLatin");
const scratchMayek = document.getElementById("scratchMayek");
const scratchExampleBtn = document.getElementById("scratchExampleBtn");
const scratchClearBtn = document.getElementById("scratchClearBtn");
const copyLatinBtn = document.getElementById("copyLatinBtn");
const copyMayekBtn = document.getElementById("copyMayekBtn");
const mismatchNotice = document.getElementById("mismatchNotice");
const mismatchText = document.getElementById("mismatchText");
const mismatchFixBtn = document.getElementById("mismatchFixBtn");

const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");
const shortcutBadge = document.getElementById("shortcutBadge");
const helpShortcut = document.getElementById("helpShortcut");
if (isMac) {
  if (shortcutBadge) shortcutBadge.textContent = "Shortcut: Option+M";
  if (helpShortcut) helpShortcut.textContent = "Option+M";
}

function switchTab(tabName) {
  const isPage = tabName === "page";
  tabPageBtn.classList.toggle("active", isPage);
  tabConverterBtn.classList.toggle("active", !isPage);
  tabPageBtn.setAttribute("aria-selected", String(isPage));
  tabConverterBtn.setAttribute("aria-selected", String(!isPage));
  panelPage.hidden = !isPage;
  panelConverter.hidden = isPage;
  if (!isPage) {
    scratchLatin.focus();
  }
}

function hideMismatchNotice() {
  pendingMismatchAction = null;
  if (mismatchNotice) {
    mismatchNotice.hidden = true;
  }
  if (mismatchFixBtn) {
    mismatchFixBtn.hidden = true;
  }
}

function showMismatchNotice(text, fixLabel, onFix) {
  if (!mismatchNotice || !mismatchText) {
    return;
  }
  mismatchText.textContent = text;
  mismatchNotice.hidden = false;
  if (mismatchFixBtn && fixLabel && typeof onFix === "function") {
    mismatchFixBtn.textContent = fixLabel;
    mismatchFixBtn.hidden = false;
    pendingMismatchAction = onFix;
  } else if (mismatchFixBtn) {
    mismatchFixBtn.hidden = true;
    pendingMismatchAction = null;
  }
}

function updateConverterButtons() {
  const hasLatin = Boolean(scratchLatin.value);
  const hasMayek = Boolean(scratchMayek.value);
  copyLatinBtn.disabled = !hasLatin;
  copyMayekBtn.disabled = !hasMayek;
  scratchClearBtn.disabled = !hasLatin && !hasMayek;
}

function renderModePreview() {
  if (!modePreview) {
    return;
  }
  const anapStyle = resolveAnapStyle(settings);
  const rom = transliterateToLatin(PREVIEW_WORD_MAYEK, { anapStyle, mode: "lenient" });
  modePreview.textContent = "";

  if (settings.mode === "replace") {
    const orig = document.createElement("span");
    orig.textContent = PREVIEW_WORD_MAYEK;
    const arrow = document.createElement("span");
    arrow.className = "preview-arrow";
    arrow.textContent = "\u2192";
    const word = document.createElement("span");
    word.className = "preview-replace";
    word.textContent = rom;
    modePreview.append(orig, arrow, word);
  } else if (settings.mode === "ruby") {
    const ruby = document.createElement("ruby");
    ruby.className = "preview-ruby";
    ruby.appendChild(document.createTextNode(PREVIEW_WORD_MAYEK));
    const rt = document.createElement("rt");
    rt.className = "preview-rt";
    rt.textContent = rom;
    ruby.appendChild(rt);
    modePreview.appendChild(ruby);
  } else if (settings.mode === "inline") {
    const orig = document.createElement("span");
    orig.textContent = PREVIEW_WORD_MAYEK;
    const pill = document.createElement("span");
    pill.className = "preview-inline";
    pill.textContent = rom;
    modePreview.append(orig, pill);
  } else {
    const orig = document.createElement("span");
    orig.textContent = PREVIEW_WORD_MAYEK;
    const arrow = document.createElement("span");
    arrow.className = "preview-arrow";
    arrow.textContent = "\u2192";
    const tip = document.createElement("span");
    tip.className = "preview-tip-pill";
    tip.textContent = rom;
    modePreview.append(orig, arrow, tip);
  }
}

function setActionState(state, message, opts = {}) {
  actionPanel.classList.remove("state-ready", "state-active", "state-paused", "state-empty", "state-blocked");
  actionPanel.classList.add(`state-${state}`);

  const showActiveRow = state === "active" || state === "paused" || state === "empty";
  activeControlsRow.hidden = !showActiveRow;
  if (showActiveRow) {
    if (state === "active") {
      const modeName = MODE_DISPLAY_NAMES[settings.mode] || settings.mode;
      actionTitle.textContent = `Reading this page (${modeName})`;
    } else if (state === "paused") {
      actionTitle.textContent = "Paused on this page";
    } else {
      actionTitle.textContent = "No Meitei Mayek found yet";
    }
  }

  applyTabBtn.hidden = state !== "ready";
  statusText.textContent = message;

  const showWiki = Boolean(opts.showWiki);
  const showSettings = Boolean(opts.showSettings);
  const showConverter = Boolean(opts.showConverter);
  openWikiBtn.hidden = !showWiki;
  openSettingsBtn.hidden = !showSettings;
  goConverterBtn.hidden = !showConverter;
  recoveryActions.hidden = !(showWiki || showSettings || showConverter);
}

function applyResponseState(response) {
  if (!settings.enabled) {
    setActionState("paused", "Original Meitei Mayek text is shown. Click On above anytime.");
    return;
  }
  if (response && typeof response.annotatedCount === "number" && response.annotatedCount === 0) {
    setActionState(
      "empty",
      "If you see Meitei Mayek on this page, it may be inside a picture, a PDF, or an older non-Unicode font. Scroll if posts load later, or use the Converter.",
      { showConverter: true }
    );
    return;
  }
  const modeName = MODE_DISPLAY_NAMES[settings.mode] || settings.mode;
  setActionState("active", `Showing English letters in ${modeName} mode.`);
}

function renderUI() {
  pageOnBtn.classList.toggle("active", settings.enabled);
  pageOffBtn.classList.toggle("active", !settings.enabled);
  pageOnBtn.setAttribute("aria-pressed", String(settings.enabled));
  pageOffBtn.setAttribute("aria-pressed", String(!settings.enabled));

  modePanel.classList.toggle("is-dimmed", !settings.enabled);
  for (const btn of modeButtons) {
    const active = btn.dataset.mode === settings.mode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }
  if (modeTip) {
    modeTip.textContent = settings.enabled
      ? MODE_TIPS[settings.mode] || MODE_TIPS.replace
      : "Click any mode above (or On) to show English letters on webpages.";
  }

  const activeLongA = resolveAnapStyle(settings);
  for (const btn of longAButtons) {
    const active = btn.dataset.longA === activeLongA;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }

  for (const btn of paneModeButtons) {
    const active = btn.dataset.paneMode === settings.paneMode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }

  renderModePreview();

  if (lastScratchSource === "mayek" && scratchMayek.value) {
    scratchLatin.value = transliterateToLatin(scratchMayek.value, {
      anapStyle: activeLongA,
      mode: "lenient",
    });
  }
  updateConverterButtons();
}

function handleLatinInput() {
  const val = scratchLatin.value;
  if (!val) {
    scratchMayek.value = "";
    hideMismatchNotice();
    updateConverterButtons();
    return;
  }

  const mismatch = detectConverterMismatch("latin", val);
  if (mismatch === "mayek-in-latin") {
    lastScratchSource = "mayek";
    scratchMayek.value = val;
    scratchLatin.value = transliterateToLatin(val, {
      anapStyle: resolveAnapStyle(settings),
      mode: "lenient",
    });
    showMismatchNotice("Moved Meitei Mayek text to the box below and converted it to English letters.");
    updateConverterButtons();
    return;
  }

  hideMismatchNotice();
  lastScratchSource = "latin";
  scratchMayek.value = transliterateScratchpadLatin(val);
  updateConverterButtons();
}

function handleMayekInput() {
  const val = scratchMayek.value;
  if (!val) {
    scratchLatin.value = "";
    hideMismatchNotice();
    updateConverterButtons();
    return;
  }

  const mismatch = detectConverterMismatch("mayek", val);
  if (mismatch === "latin-in-mayek") {
    lastScratchSource = "mayek";
    scratchLatin.value = val;
    showMismatchNotice(
      "That looks like English letters.",
      "Convert to Meitei Mayek",
      () => {
        const englishText = scratchMayek.value;
        lastScratchSource = "latin";
        scratchLatin.value = englishText;
        scratchMayek.value = transliterateScratchpadLatin(englishText);
        hideMismatchNotice();
        updateConverterButtons();
        scratchLatin.focus();
      }
    );
    updateConverterButtons();
    return;
  }

  hideMismatchNotice();
  lastScratchSource = "mayek";
  scratchLatin.value = transliterateToLatin(val, {
    anapStyle: resolveAnapStyle(settings),
    mode: "lenient",
  });
  updateConverterButtons();
}

function flashCopyButton(btn, label) {
  const prevTimer = copyTimers.get(btn);
  if (prevTimer) {
    window.clearTimeout(prevTimer);
  }
  btn.textContent = label || "Copied";
  const timer = window.setTimeout(() => {
    btn.textContent = "Copy";
    copyTimers.delete(btn);
  }, 1400);
  copyTimers.set(btn, timer);
}

async function copyField(textarea, btn) {
  const value = textarea.value;
  if (!value) {
    return;
  }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
      flashCopyButton(btn, "Copied");
      return;
    }
  } catch (_err) {
    // Fall through to execCommand fallback
  }
  try {
    textarea.focus();
    textarea.select();
    const ok = document.execCommand && document.execCommand("copy");
    if (ok) {
      flashCopyButton(btn, "Copied");
    } else {
      flashCopyButton(btn, isMac ? "Press Cmd+C" : "Press Ctrl+C");
    }
  } catch (_err) {
    textarea.select();
    flashCopyButton(btn, isMac ? "Press Cmd+C" : "Press Ctrl+C");
  }
}

async function getActiveTab() {
  if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.query) {
    return null;
  }
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

function isAllowedFileAccess() {
  return new Promise((resolve) => {
    if (
      typeof chrome !== "undefined" &&
      chrome.extension &&
      typeof chrome.extension.isAllowedFileSchemeAccess === "function"
    ) {
      chrome.extension.isAllowedFileSchemeAccess((allowed) => resolve(Boolean(allowed)));
    } else {
      resolve(true);
    }
  });
}

function clearLoadingRetry() {
  if (loadingRetryTimer) {
    window.clearTimeout(loadingRetryTimer);
    loadingRetryTimer = null;
  }
}

async function checkActiveTabStatus() {
  clearLoadingRetry();
  const tab = await getActiveTab();
  if (!tab || !tab.id) {
    setActionState("blocked", "Open any webpage to read Meitei Mayek, or use the Converter tab.", {
      showWiki: true,
      showConverter: true,
    });
    return;
  }

  const url = tab.url || "";
  const urlInfo = classifyTabUrl(url);

  if (urlInfo.kind === "chrome-internal" || urlInfo.kind === "web-store" || urlInfo.kind === "empty") {
    setActionState("blocked", urlInfo.reason, {
      showWiki: true,
      showConverter: true,
    });
    return;
  }

  if (urlInfo.kind === "pdf") {
    setActionState("blocked", urlInfo.reason, {
      showConverter: true,
    });
    return;
  }

  if (urlInfo.kind === "file") {
    const allowed = await isAllowedFileAccess();
    if (!allowed) {
      setActionState(
        "blocked",
        "To read saved HTML files on your computer, turn on 'Allow access to file URLs' in extension settings, then reload this page.",
        { showSettings: true, showConverter: true }
      );
      return;
    }
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "MAYEK_READER_PING" });
    if (response && response.ok) {
      applyResponseState(response);
      return;
    }
  } catch (_err) {
    // Content script not injected yet
  }

  if (isAutoRunUrl(url) && tab.status === "loading") {
    setActionState("blocked", "Page is still loading. English readings will appear automatically.");
    loadingRetryTimer = window.setTimeout(checkActiveTabStatus, 600);
    return;
  }

  if (!settings.enabled) {
    setActionState(
      "ready",
      "Page reading is currently Off. Click Read this page to turn it on for this webpage."
    );
    return;
  }

  setActionState(
    "ready",
    "Click once to show English letters on this page. Runs automatically on Manipuri Wikipedia."
  );
}

async function pushToActiveTab({ injectIfMissing, forceShowPane }) {
  const tab = await getActiveTab();
  if (!tab || !tab.id) {
    setActionState("blocked", "No active webpage found.", {
      showWiki: true,
      showConverter: true,
    });
    return;
  }

  const url = tab.url || "";
  const urlInfo = classifyTabUrl(url);
  if (urlInfo.kind === "chrome-internal" || urlInfo.kind === "web-store" || urlInfo.kind === "empty") {
    setActionState("blocked", urlInfo.reason, {
      showWiki: true,
      showConverter: true,
    });
    return;
  }
  if (urlInfo.kind === "pdf") {
    setActionState("blocked", urlInfo.reason, { showConverter: true });
    return;
  }

  const message = {
    type: "MAYEK_READER_UPDATE",
    settings,
    forceShowPane: Boolean(forceShowPane),
  };

  try {
    const response = await chrome.tabs.sendMessage(tab.id, message);
    applyResponseState(response);
  } catch (_err) {
    if (!injectIfMissing) {
      if (!settings.enabled) {
        setActionState(
          "ready",
          "Page reading is Off. Click Read this page anytime to turn it on for this website."
        );
      } else {
        setActionState(
          "ready",
          "Saved. Click Read this page above to show English letters on this website."
        );
      }
      return;
    }
    try {
      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ["content.css"],
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"],
      });
      const response = await chrome.tabs.sendMessage(tab.id, message);
      applyResponseState(response);
    } catch (injectErr) {
      if (urlInfo.kind === "file") {
        setActionState(
          "blocked",
          "To read saved files on your computer, open extension settings, turn on 'Allow access to file URLs', then reload this page.",
          { showSettings: true, showConverter: true }
        );
      } else {
        setActionState(
          "blocked",
          "This page does not allow extensions (such as PDFs or browser pages). Copy any Meitei Mayek text into the Converter tab instead.",
          { showConverter: true }
        );
      }
      console.error(injectErr);
    }
  }
}

async function saveAndSync(nextPartial, options) {
  const opts = options || {};
  settings = normalizeSettings({ ...settings, ...nextPartial });
  renderUI();
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set(settings);
  }
  await pushToActiveTab({
    injectIfMissing: Boolean(opts.injectIfMissing),
    forceShowPane: Boolean(opts.forceShowPane),
  });
}

tabPageBtn.addEventListener("click", () => switchTab("page"));
tabConverterBtn.addEventListener("click", () => switchTab("converter"));

pageOnBtn.addEventListener("click", () => {
  saveAndSync({ enabled: true }, { injectIfMissing: true });
});

pageOffBtn.addEventListener("click", () => {
  saveAndSync({ enabled: false }, { injectIfMissing: false });
});

for (const btn of modeButtons) {
  btn.addEventListener("click", () => {
    saveAndSync({ enabled: true, mode: btn.dataset.mode }, { injectIfMissing: true });
  });
}

for (const btn of longAButtons) {
  btn.addEventListener("click", () => {
    saveAndSync(longAChoiceToPatch(btn.dataset.longA), { injectIfMissing: false });
  });
}

for (const btn of paneModeButtons) {
  btn.addEventListener("click", () => {
    const nextPane = btn.dataset.paneMode;
    saveAndSync(
      { paneMode: nextPane },
      { injectIfMissing: nextPane !== "closed", forceShowPane: nextPane !== "closed" }
    );
  });
}

applyTabBtn.addEventListener("click", () => {
  if (!settings.enabled) {
    saveAndSync({ enabled: true }, { injectIfMissing: true });
  } else {
    pushToActiveTab({ injectIfMissing: true });
  }
});

openWikiBtn.addEventListener("click", () => {
  if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
    chrome.tabs.create({ url: "https://mni.wikipedia.org/" });
  }
});

openSettingsBtn.addEventListener("click", () => {
  if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create && chrome.runtime) {
    chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
  }
});

goConverterBtn.addEventListener("click", () => {
  switchTab("converter");
});

function openWelcomeGuide() {
  if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create && chrome.runtime) {
    chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  }
}

if (headerGuideBtn) {
  headerGuideBtn.addEventListener("click", openWelcomeGuide);
}

if (openWelcomeBtn) {
  openWelcomeBtn.addEventListener("click", openWelcomeGuide);
}

scratchLatin.addEventListener("input", handleLatinInput);
scratchMayek.addEventListener("input", handleMayekInput);

if (mismatchFixBtn) {
  mismatchFixBtn.addEventListener("click", () => {
    if (typeof pendingMismatchAction === "function") {
      pendingMismatchAction();
    }
  });
}

if (scratchExampleBtn) {
  scratchExampleBtn.addEventListener("click", () => {
    hideMismatchNotice();
    lastScratchSource = "mayek";
    scratchMayek.value = EXAMPLE_MAYEK;
    scratchLatin.value = transliterateToLatin(EXAMPLE_MAYEK, {
      anapStyle: resolveAnapStyle(settings),
      mode: "lenient",
    });
    updateConverterButtons();
  });
}

scratchClearBtn.addEventListener("click", () => {
  scratchLatin.value = "";
  scratchMayek.value = "";
  hideMismatchNotice();
  updateConverterButtons();
  scratchLatin.focus();
});

copyLatinBtn.addEventListener("click", () => copyField(scratchLatin, copyLatinBtn));
copyMayekBtn.addEventListener("click", () => copyField(scratchMayek, copyMayekBtn));

chrome.storage.local.get(null, (stored) => {
  settings = normalizeSettings(stored);
  renderUI();
  checkActiveTabStatus();
});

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
      settings = normalizeSettings({ ...settings, ...patch });
      renderUI();
      checkActiveTabStatus();
    }
  });
}
