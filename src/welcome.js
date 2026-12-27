import { splitMayekTokens, transliterateToLatin } from "@meiteilon/meitei-mayek";
import { DEFAULT_SETTINGS, normalizeSettings, resolveAnapStyle } from "./shared.js";

const SAMPLE_TEXT = "ꯃꯩꯇꯩꯂꯣꯟ ꯑꯁꯤ ꯃꯅꯤꯄꯨꯔꯒꯤ ꯂꯣꯟꯅꯤ꯫ ꯏꯝꯐꯥꯜ ꯑꯁꯤ ꯀꯣꯅꯨꯡꯅꯤ꯫";

const MODE_CAPTIONS = {
  replace: "Point your mouse over any word above to see the original Meitei Mayek.",
  ruby: "English letters appear directly above each Meitei Mayek word.",
  inline: "English letters appear right next to each Meitei Mayek word.",
  hover: "Original page stays untouched. Point your mouse over any word above to see English letters.",
};

let settings = { ...DEFAULT_SETTINGS };

const modeButtons = Array.from(document.querySelectorAll("#demoModeButtons .mode-btn"));
const demoBox = document.getElementById("demoBox");
const demoCaption = document.getElementById("demoCaption");
const demoTooltip = document.getElementById("demoTooltip");

function hideTooltip() {
  if (demoTooltip) {
    demoTooltip.classList.remove("is-visible");
  }
}

function showTooltip(target, text, isRomanized) {
  if (!demoTooltip || !text) {
    return;
  }
  demoTooltip.classList.toggle("is-romanized", Boolean(isRomanized));
  demoTooltip.textContent = text;
  demoTooltip.classList.add("is-visible");

  const rect = target.getBoundingClientRect();
  const tipRect = demoTooltip.getBoundingClientRect();
  const gap = 7;
  const pad = 8;

  let top = rect.top - tipRect.height - gap;
  if (top < pad) {
    top = rect.bottom + gap;
  }
  let left = rect.left + (rect.width - tipRect.width) / 2;
  left = Math.min(Math.max(pad, left), Math.max(pad, window.innerWidth - tipRect.width - pad));

  demoTooltip.style.left = `${Math.round(left)}px`;
  demoTooltip.style.top = `${Math.round(top)}px`;
}

function renderDemo() {
  hideTooltip();
  for (const btn of modeButtons) {
    const active = btn.dataset.mode === settings.mode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }
  if (demoCaption) {
    demoCaption.textContent = MODE_CAPTIONS[settings.mode] || MODE_CAPTIONS.replace;
  }
  if (!demoBox) {
    return;
  }

  demoBox.textContent = "";
  const anapStyle = resolveAnapStyle(settings);
  const segments = splitMayekTokens(SAMPLE_TEXT);

  for (const seg of segments) {
    if (!seg.isMayek) {
      demoBox.appendChild(document.createTextNode(seg.text));
      continue;
    }
    const rom = transliterateToLatin(seg.text, { anapStyle, mode: "lenient" });
    if (settings.mode === "replace") {
      const span = document.createElement("span");
      span.className = "demo-replace";
      span.textContent = rom;
      span.setAttribute("data-tip", seg.text);
      span.setAttribute("data-tip-rom", "false");
      demoBox.appendChild(span);
    } else if (settings.mode === "ruby") {
      const ruby = document.createElement("ruby");
      ruby.className = "demo-ruby";
      ruby.appendChild(document.createTextNode(seg.text));
      const rt = document.createElement("rt");
      rt.className = "demo-rt";
      rt.textContent = rom;
      ruby.appendChild(rt);
      demoBox.appendChild(ruby);
    } else if (settings.mode === "inline") {
      demoBox.appendChild(document.createTextNode(seg.text));
      const tag = document.createElement("span");
      tag.className = "demo-inline";
      tag.textContent = rom;
      demoBox.appendChild(tag);
    } else {
      const span = document.createElement("span");
      span.className = "demo-hover";
      span.textContent = seg.text;
      span.setAttribute("data-tip", rom);
      span.setAttribute("data-tip-rom", "true");
      demoBox.appendChild(span);
    }
  }
}

if (demoBox) {
  demoBox.addEventListener("pointerover", (event) => {
    const el = event.target && event.target.closest ? event.target.closest("[data-tip]") : null;
    if (!el) {
      hideTooltip();
      return;
    }
    showTooltip(el, el.getAttribute("data-tip"), el.getAttribute("data-tip-rom") === "true");
  });
  demoBox.addEventListener("pointerout", (event) => {
    const el = event.target && event.target.closest ? event.target.closest("[data-tip]") : null;
    if (el) {
      hideTooltip();
    }
  });
}

for (const btn of modeButtons) {
  btn.addEventListener("click", () => {
    settings = normalizeSettings({ ...settings, enabled: true, mode: btn.dataset.mode });
    renderDemo();
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set(settings);
    }
  });
}

if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
  chrome.storage.local.get(null, (stored) => {
    settings = normalizeSettings(stored);
    renderDemo();
  });
} else {
  renderDemo();
}
