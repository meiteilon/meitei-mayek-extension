import { normalizeSettings } from "./shared.js";

function updateBadge(settings) {
  if (typeof chrome === "undefined" || !chrome.action) {
    return;
  }
  const normalized = normalizeSettings(settings);
  if (normalized.enabled) {
    chrome.action.setBadgeText({ text: "" });
  } else {
    chrome.action.setBadgeBackgroundColor({ color: "#56685d" });
    chrome.action.setBadgeText({ text: "OFF" });
  }
}

function syncBadgeFromStorage() {
  if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) {
    return;
  }
  chrome.storage.local.get(null, (stored) => {
    updateBadge(stored);
  });
}

if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onInstalled) {
  chrome.runtime.onInstalled.addListener((details) => {
    syncBadgeFromStorage();
    if (details && details.reason === "install" && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
    }
  });
}

if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onStartup) {
  chrome.runtime.onStartup.addListener(() => {
    syncBadgeFromStorage();
  });
}

if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }
    if (changes.enabled) {
      updateBadge({ enabled: changes.enabled.newValue });
    }
  });
}
