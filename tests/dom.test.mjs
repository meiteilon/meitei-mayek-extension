import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Window } from "happy-dom";
import {
  annotateSubtree,
  restoreOriginalDOM,
  shouldSkipElement,
} from "../src/content.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

function createWindow(html = "") {
  const win = new Window({ url: "https://mni.wikipedia.org/wiki/Test" });
  win.document.body.innerHTML = html;
  return win;
}

test("annotateSubtree renders Replace mode and respects anapStyle options", () => {
  const win = createWindow("<p id='p'>Imphal (ꯏꯝꯐꯥꯜ) ꯂꯩꯕꯥꯛ꯫</p>");
  try {
    const p = win.document.getElementById("p");

    annotateSubtree(win.document.body, { enabled: true, mode: "replace", longA: true, longAStyle: "aa" }, win.document);
    const tokensAa = Array.from(p.querySelectorAll('span[data-mayek-reader="replace"]'));
    assert.equal(tokensAa.length, 2);
    assert.equal(tokensAa[0].textContent, "imphaal");
    assert.equal(tokensAa[0].getAttribute("data-mayek-text"), "ꯏꯝꯐꯥꯜ");
    assert.equal(tokensAa[1].textContent, "leibaak");
    assert.equal(tokensAa[1].getAttribute("data-mayek-text"), "ꯂꯩꯕꯥꯛ");
    assert.equal(p.textContent, "Imphal (imphaal) leibaak꯫");

    restoreOriginalDOM(win.document);
    annotateSubtree(win.document.body, { enabled: true, mode: "replace", longA: true, longAStyle: "macron" }, win.document);
    assert.equal(p.textContent, "Imphal (imphāl) leibāk꯫");

    restoreOriginalDOM(win.document);
    annotateSubtree(win.document.body, { enabled: true, mode: "replace", longA: false }, win.document);
    assert.equal(p.textContent, "Imphal (imphal) leibak꯫");
  } finally {
    win.close();
  }
});

test("annotateSubtree uses lenient reverse transliteration for webpage text across anapStyle and display modes", () => {
  const originalHtml = '<p id="p">ꯃꯍꯥꯀꯄꯨ ꯍꯥꯌꯅꯥ ꯉꯃꯈꯤꯗꯦ꯫</p>';
  const win = createWindow(originalHtml);
  try {
    const p = win.document.getElementById("p");

    annotateSubtree(win.document.body, { enabled: true, mode: "replace", longA: true, longAStyle: "aa" }, win.document);
    const tokensAa = Array.from(p.querySelectorAll('span[data-mayek-reader="replace"]'));
    assert.deepEqual(
      tokensAa.map((el) => [el.getAttribute("data-mayek-text"), el.textContent]),
      [
        ["ꯃꯍꯥꯀꯄꯨ", "mahaakpu"],
        ["ꯍꯥꯌꯅꯥ", "haainaa"],
        ["ꯉꯃꯈꯤꯗꯦ", "ngamkhide"],
      ]
    );
    assert.equal(p.textContent, "mahaakpu haainaa ngamkhide꯫");

    restoreOriginalDOM(win.document);
    annotateSubtree(win.document.body, { enabled: true, mode: "replace", longA: true, longAStyle: "macron" }, win.document);
    assert.equal(p.textContent, "mahākpu hāinā ngamkhide꯫");

    restoreOriginalDOM(win.document);
    annotateSubtree(win.document.body, { enabled: true, mode: "replace", longA: false }, win.document);
    assert.equal(p.textContent, "mahakpu haina ngamkhide꯫");

    restoreOriginalDOM(win.document);
    annotateSubtree(win.document.body, { enabled: true, mode: "ruby", longA: true, longAStyle: "aa" }, win.document);
    const rts = Array.from(p.querySelectorAll("rt.mayek-reader-rt")).map((el) => el.textContent);
    assert.deepEqual(rts, ["mahaakpu", "haainaa", "ngamkhide"]);

    restoreOriginalDOM(win.document);
    assert.equal(win.document.body.innerHTML, originalHtml);
  } finally {
    win.close();
  }
});

test("annotateSubtree supports Ruby, Inline, Hover modes and restoreOriginalDOM restores exact text", () => {
  const originalHtml = "<article><p>ꯃꯩꯇꯩꯂꯣꯟ ꯑꯃꯁꯨꯡ ꯂꯩꯕꯥꯛ꯫</p><p>Plain English paragraph.</p></article>";

  for (const mode of ["replace", "ruby", "inline", "hover"]) {
    const win = createWindow(originalHtml);
    try {
      annotateSubtree(win.document.body, { enabled: true, mode, longA: true, longAStyle: "aa" }, win.document);

      const groups = win.document.querySelectorAll('span[data-mayek-reader="group"]');
      assert.equal(groups.length, 1, `expected 1 annotated group in ${mode} mode`);

      if (mode === "ruby") {
        const rts = Array.from(win.document.querySelectorAll("rt.mayek-reader-rt")).map((el) => el.textContent);
        assert.deepEqual(rts, ["meiteilon", "amasung", "leibaak"]);
      } else if (mode === "inline") {
        const pills = Array.from(win.document.querySelectorAll("span.mayek-reader-inline")).map((el) => el.textContent);
        assert.deepEqual(pills, ["meiteilon", "amasung", "leibaak"]);
      } else if (mode === "hover") {
        const spans = Array.from(win.document.querySelectorAll("span.mayek-reader-hover"));
        assert.deepEqual(
          spans.map((el) => [el.textContent, el.getAttribute("data-rom-text")]),
          [
            ["ꯃꯩꯇꯩꯂꯣꯟ", "meiteilon"],
            ["ꯑꯃꯁꯨꯡ", "amasung"],
            ["ꯂꯩꯕꯥꯛ", "leibaak"],
          ]
        );
      }

      restoreOriginalDOM(win.document);
      assert.equal(win.document.querySelectorAll('[data-mayek-reader="group"]').length, 0);
      assert.equal(win.document.body.innerHTML, originalHtml);
    } finally {
      win.close();
    }
  }
});

test("annotateSubtree skips disabled state, SKIP_TAGS (case-insensitive), data-mayek-reader, and contenteditable", () => {
  const win = createWindow(`
    <div id="normal">ꯃꯩꯇꯩꯂꯣꯟ</div>
    <code id="code"><span>ꯂꯩꯕꯥꯛ</span></code>
    <pre id="pre">ꯀꯪꯂꯩꯄꯥꯛ</pre>
    <textarea id="ta">ꯏꯝꯐꯥꯜ</textarea>
    <script id="sc">const x = "ꯃꯩꯇꯩꯂꯣꯟ";</script>
    <style id="st">/* ꯃꯩꯇꯩꯂꯣꯟ */</style>
    <select id="sel"><option>ꯃꯩꯇꯩꯂꯣꯟ</option></select>
    <ruby id="existing-ruby">ꯃꯩꯇꯩꯂꯣꯟ<rt>meiteilon</rt></ruby>
    <div id="reader-owned" data-mayek-reader="pane">ꯃꯩꯇꯩꯂꯣꯟ</div>
    <div id="editable" contenteditable="true"><p id="editable-child">ꯃꯩꯇꯩꯂꯣꯟ</p></div>
    <div id="editable-plain" contenteditable="plaintext-only"><p id="editable-plain-child">ꯂꯩꯕꯥꯛ</p></div>
  `);

  try {
    annotateSubtree(win.document.body, { enabled: false, mode: "replace" }, win.document);
    assert.equal(win.document.querySelectorAll('[data-mayek-reader="group"]').length, 0);

    // Lowercase tagName check (XML/SVG subtrees)
    assert.equal(shouldSkipElement({ nodeType: 1, tagName: "svg", hasAttribute: () => false }), true);
    assert.equal(shouldSkipElement(win.document.getElementById("editable")), true);
    assert.equal(shouldSkipElement(win.document.getElementById("editable-plain")), true);
    assert.equal(shouldSkipElement(win.document.getElementById("code")), true);
    assert.equal(shouldSkipElement(win.document.getElementById("reader-owned")), true);

    annotateSubtree(win.document.body, { enabled: true, mode: "replace" }, win.document);

    assert.equal(win.document.getElementById("normal").textContent, "meiteilon");
    assert.equal(win.document.querySelectorAll('[data-mayek-reader="group"]').length, 1);

    assert.equal(win.document.getElementById("code").textContent, "ꯂꯩꯕꯥꯛ");
    assert.equal(win.document.getElementById("pre").textContent, "ꯀꯪꯂꯩꯄꯥꯛ");
    assert.equal(win.document.getElementById("ta").textContent, "ꯏꯝꯐꯥꯜ");
    assert.equal(win.document.getElementById("sel").textContent, "ꯃꯩꯇꯩꯂꯣꯟ");
    assert.equal(win.document.getElementById("existing-ruby").querySelectorAll('[data-mayek-reader="group"]').length, 0);
    assert.equal(win.document.getElementById("reader-owned").textContent, "ꯃꯩꯇꯩꯂꯣꯟ");
    assert.equal(win.document.getElementById("editable-child").textContent, "ꯃꯩꯇꯩꯂꯣꯟ");
    assert.equal(win.document.getElementById("editable-plain-child").textContent, "ꯂꯩꯕꯥꯛ");
  } finally {
    win.close();
  }
});

test("dist/manifest.json references only local files inside dist/ including background, welcome, and bundled font", () => {
  const manifestPath = path.join(distDir, "manifest.json");
  assert.equal(existsSync(manifestPath), true, "dist/manifest.json should exist");

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const referencedFiles = [
    manifest.background?.service_worker,
    manifest.action?.default_popup,
    ...Object.values(manifest.icons || {}),
    ...Object.values(manifest.action?.default_icon || {}),
    ...(manifest.content_scripts || []).flatMap((cs) => [...(cs.css || []), ...(cs.js || [])]),
    ...(manifest.web_accessible_resources || []).flatMap((war) => war.resources || []),
  ];

  assert.ok(referencedFiles.length > 0);
  for (const relPath of referencedFiles) {
    assert.equal(typeof relPath, "string");
    assert.ok(!relPath.startsWith("src/"), `unexpected src/ prefix in ${relPath}`);
    assert.ok(!relPath.startsWith("dist/"), `unexpected dist/ prefix in ${relPath}`);
    assert.ok(!relPath.includes("transliterate.js"), `unexpected transliterate.js reference in ${relPath}`);
    assert.equal(existsSync(path.join(distDir, relPath)), true, `missing emitted file dist/${relPath}`);
  }

  assert.equal(manifest.background.service_worker, "background.js");
  assert.equal(manifest.action.default_popup, "popup.html");
  assert.deepEqual(manifest.content_scripts[0].css, ["content.css"]);
  assert.deepEqual(manifest.content_scripts[0].js, ["content.js"]);
  assert.ok(
    manifest.description.length <= 132,
    `manifest.description exceeds Chrome Web Store 132-char limit (${manifest.description.length})`
  );
  assert.equal(manifest.homepage_url, "https://meiteilon.org");
  assert.equal(existsSync(path.join(distDir, "welcome.html")), true);
  assert.equal(existsSync(path.join(distDir, "welcome.css")), true);
  assert.equal(existsSync(path.join(distDir, "welcome.js")), true);
  assert.equal(existsSync(path.join(distDir, "fonts/NotoSansMeeteiMayek.woff2")), true);
});

test("bundled dist/content.js handles floating bar minimize, per-page close, mode re-enable, live theme, and async storage race", async () => {
  const win = createWindow("<main><p id='lead'>ꯂꯩꯕꯥꯛ ꯑꯁꯤ ꯐꯖꯩ꯫</p></main>");
  try {
    let messageListener = null;
    let deferredStorageCb = null;
    const storedState = {
      enabled: true,
      mode: "replace",
      longA: true,
      longAStyle: "aa",
      paneMode: "expanded",
    };

    win.chrome = {
      storage: {
        local: {
          get(_keys, cb) {
            deferredStorageCb = cb;
          },
          set(next) {
            Object.assign(storedState, next);
          },
        },
        onChanged: {
          addListener() {},
        },
      },
      runtime: {
        getURL(p) {
          return `chrome-extension://test/${p}`;
        },
        onMessage: {
          addListener(fn) {
            messageListener = fn;
          },
        },
      },
    };

    win.eval(readFileSync(path.join(distDir, "content.js"), "utf8"));
    assert.equal(typeof messageListener, "function");

    // Simulate popup injecting and sending MAYEK_READER_UPDATE before storage.local.get returns
    messageListener(
      {
        type: "MAYEK_READER_UPDATE",
        settings: { ...storedState, longAStyle: "macron" },
      },
      {},
      () => {}
    );
    const lead = win.document.getElementById("lead");
    assert.equal(lead.textContent, "leibāk asi phajei꯫");

    // Now fire stale initial storage.local.get callback; guard must ignore it
    deferredStorageCb({ ...storedState, longAStyle: "aa" });
    assert.equal(lead.textContent, "leibāk asi phajei꯫");

    // Bundled font style injected into document.head
    assert.ok(win.document.getElementById("mayek-reader-font-face"));

    const paneHost = win.document.getElementById("mayek-reader-pane-host");
    assert.ok(paneHost && paneHost.shadowRoot);
    const shadow = paneHost.shadowRoot;

    // Live dark-mode sync when Wikipedia dark class is added
    assert.equal(shadow.getElementById("paneRoot").classList.contains("theme-dark"), false);
    win.document.documentElement.classList.add("skin-theme-clientpref-night");
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(shadow.getElementById("paneRoot").classList.contains("theme-dark"), true);

    // Floating bar converter auto-routes Meitei Mayek pasted into English letters box and uses lenient mode
    const scratchLatin = shadow.getElementById("scratchLatin");
    const scratchMayek = shadow.getElementById("scratchMayek");
    scratchLatin.value = "ꯃꯩꯇꯩꯂꯣꯟ";
    scratchLatin.dispatchEvent(new win.Event("input"));
    assert.equal(scratchMayek.value, "ꯃꯩꯇꯩꯂꯣꯟ");
    assert.equal(scratchLatin.value, "meiteilon");

    scratchMayek.value = "ꯃꯍꯥꯀꯄꯨ ꯍꯥꯌꯅꯥ ꯉꯃꯈꯤꯗꯦ";
    scratchMayek.dispatchEvent(new win.Event("input"));
    assert.equal(scratchLatin.value, "mahākpu hāinā ngamkhide");

    // Turn Off, then click Beside mode in floating bar -> must automatically re-enable reading!
    shadow.getElementById("paneOffBtn").click();
    assert.equal(lead.textContent, "ꯂꯩꯕꯥꯛ ꯑꯁꯤ ꯐꯖꯩ꯫");
    shadow.querySelector('#modeButtons [data-mode="inline"]').click();
    assert.equal(storedState.enabled, true);
    assert.equal(storedState.mode, "inline");
    assert.equal(win.document.querySelectorAll("span.mayek-reader-inline").length, 3);

    // Minimize (-) collapses to pill; clicking pill restores
    shadow.getElementById("minimizePaneBtn").click();
    assert.equal(shadow.getElementById("paneRoot").classList.contains("is-minimized"), true);
    shadow.getElementById("restorePillBtn").click();
    assert.equal(shadow.getElementById("paneRoot").classList.contains("is-minimized"), false);

    // Close (x) hides floating bar on THIS page only (must NOT overwrite storedState.paneMode to "closed")
    shadow.getElementById("closePaneBtn").click();
    assert.equal(paneHost.style.display, "none");
    assert.equal(storedState.paneMode, "expanded");

    // Popup forceShowPane reopens floating bar on this page
    messageListener(
      {
        type: "MAYEK_READER_UPDATE",
        settings: { ...storedState, paneMode: "compact" },
        forceShowPane: true,
      },
      {},
      () => {}
    );
    assert.equal(paneHost.style.display, "block");
  } finally {
    win.close();
  }
});

test("bundled dist/content.js keeps floating bar hidden on English-only pages unless expanded or forced", () => {
  const win = createWindow("<main><p>Plain English article with no Meitei Mayek.</p></main>");
  try {
    win.chrome = {
      storage: {
        local: {
          get(_keys, cb) {
            cb({ enabled: true, mode: "replace", longA: true, longAStyle: "aa", paneMode: "compact" });
          },
          set() {},
        },
        onChanged: { addListener() {} },
      },
      runtime: {
        getURL(p) {
          return `chrome-extension://test/${p}`;
        },
        onMessage: { addListener() {} },
      },
    };
    win.eval(readFileSync(path.join(distDir, "content.js"), "utf8"));
    const paneHost = win.document.getElementById("mayek-reader-pane-host");
    assert.ok(!paneHost || paneHost.style.display === "none");
  } finally {
    win.close();
  }
});

test("bundled dist/popup.js supports two tabs, live preview, converter mismatch recovery, and tab injection", async () => {
  const popupHtml = readFileSync(path.join(distDir, "popup.html"), "utf8");
  const win = new Window({ url: "chrome-extension://test/popup.html" });
  try {
    win.document.write(popupHtml);
    win.document.close();

    const injectedCss = [];
    const injectedJs = [];
    const createdTabs = [];
    let isInjected = false;

    win.chrome = {
      runtime: {
        getURL(p) {
          return `chrome-extension://test/${p}`;
        },
      },
      storage: {
        local: {
          get(_keys, cb) {
            cb({ enabled: true, mode: "replace", longA: true, longAStyle: "aa", paneMode: "compact" });
          },
          async set() {},
        },
        onChanged: { addListener() {} },
      },
      tabs: {
        async query() {
          return [{ id: 42, url: "https://example.org/article" }];
        },
        create(opts) {
          createdTabs.push(opts.url);
        },
        async sendMessage(_tabId, msg) {
          if (!isInjected) {
            throw new Error("Receiving end does not exist");
          }
          return { ok: true, annotatedCount: 2, settings: msg.settings };
        },
      },
      scripting: {
        async insertCSS(args) {
          injectedCss.push(Array.from(args.files));
        },
        async executeScript(args) {
          injectedJs.push(Array.from(args.files));
          isInjected = true;
        },
      },
    };

    win.eval(readFileSync(path.join(distDir, "popup.js"), "utf8"));
    await new Promise((resolve) => setTimeout(resolve, 15));

    // Live preview renders Replace mode with default aa
    assert.match(win.document.getElementById("modePreview").textContent, /leibaak/);

    // Switch to Converter tab
    win.document.getElementById("tabConverterBtn").click();
    assert.equal(win.document.getElementById("panelPage").hidden, true);
    assert.equal(win.document.getElementById("panelConverter").hidden, false);

    // Copy & Clear start disabled when empty
    assert.equal(win.document.getElementById("copyLatinBtn").disabled, true);
    assert.equal(win.document.getElementById("scratchClearBtn").disabled, true);

    // Try example populates both boxes and enables Copy/Clear
    win.document.getElementById("scratchExampleBtn").click();
    const scratchLatin = win.document.getElementById("scratchLatin");
    const scratchMayek = win.document.getElementById("scratchMayek");
    assert.equal(scratchMayek.value, "ꯃꯩꯇꯩꯂꯣꯟ ꯂꯩꯕꯥꯛ");
    assert.equal(scratchLatin.value, "meiteilon leibaak");
    assert.equal(win.document.getElementById("copyLatinBtn").disabled, false);

    // Auto-route Meitei Mayek pasted into English letters box with lenient reverse mode
    scratchLatin.value = "ꯃꯍꯥꯀꯄꯨ ꯍꯥꯌꯅꯥ ꯉꯃꯈꯤꯗꯦ";
    scratchLatin.dispatchEvent(new win.Event("input"));
    assert.equal(scratchMayek.value, "ꯃꯍꯥꯀꯄꯨ ꯍꯥꯌꯅꯥ ꯉꯃꯈꯤꯗꯦ");
    assert.equal(scratchLatin.value, "mahaakpu haainaa ngamkhide");
    assert.equal(win.document.getElementById("mismatchNotice").hidden, false);

    // Direct Meitei Mayek converter input also uses lenient mode
    scratchMayek.value = "ꯀꯪꯂꯩꯄꯥꯛ ꯃꯇꯃꯗꯥ";
    scratchMayek.dispatchEvent(new win.Event("input"));
    assert.equal(scratchLatin.value, "kangleipaak matamdaa");

    // Typing English in Meitei Mayek box offers 1-click fix button
    scratchMayek.value = "leibaak";
    scratchMayek.dispatchEvent(new win.Event("input"));
    const fixBtn = win.document.getElementById("mismatchFixBtn");
    assert.equal(fixBtn.hidden, false);
    fixBtn.click();
    assert.equal(scratchLatin.value, "leibaak");
    assert.equal(scratchMayek.value, "ꯂꯩꯕꯥꯛ");

    // Switch back to Read page tab and click Read this page
    win.document.getElementById("tabPageBtn").click();
    const applyBtn = win.document.getElementById("applyTabBtn");
    assert.equal(applyBtn.hidden, false);
    applyBtn.click();
    await new Promise((resolve) => setTimeout(resolve, 15));

    assert.deepEqual(injectedCss, [["content.css"]]);
    assert.deepEqual(injectedJs, [["content.js"]]);
    assert.equal(applyBtn.hidden, true);
    assert.equal(win.document.getElementById("actionPanel").classList.contains("state-active"), true);

    // Header Guide button and Quick help Welcome guide link both open welcome.html
    win.document.getElementById("headerGuideBtn").click();
    win.document.getElementById("openWelcomeBtn").click();
    assert.deepEqual(createdTabs, [
      "chrome-extension://test/welcome.html",
      "chrome-extension://test/welcome.html",
    ]);
  } finally {
    win.close();
  }
});

test("bundled dist/popup.js shows targeted recovery buttons for Web Store, PDF, file://, empty, and paused tabs", async () => {
  const popupHtml = readFileSync(path.join(distDir, "popup.html"), "utf8");
  const popupBundle = readFileSync(path.join(distDir, "popup.js"), "utf8");

  async function runPopupScenario({ tab, stored = {}, sendMessage, fileAllowed = true }) {
    const win = new Window({ url: "chrome-extension://test/popup.html" });
    win.document.write(popupHtml);
    win.document.close();
    win.chrome = {
      runtime: { id: "abc123", getURL: (p) => `chrome-extension://abc123/${p}` },
      extension: {
        isAllowedFileSchemeAccess(cb) {
          cb(fileAllowed);
        },
      },
      storage: {
        local: {
          get(_k, cb) {
            cb(stored);
          },
          async set() {},
        },
        onChanged: { addListener() {} },
      },
      tabs: {
        async query() {
          return [tab];
        },
        async sendMessage(tabId, msg) {
          if (sendMessage) return sendMessage(tabId, msg);
          throw new Error("no receiver");
        },
        create() {},
      },
    };
    win.eval(popupBundle);
    await new Promise((r) => setTimeout(r, 15));
    return win;
  }

  // 1. Chrome Web Store -> offers Open Manipuri Wikipedia + Open Converter
  let win = await runPopupScenario({
    tab: { id: 1, url: "https://chromewebstore.google.com/detail/test" },
  });
  try {
    assert.equal(win.document.getElementById("applyTabBtn").hidden, true);
    assert.equal(win.document.getElementById("openWikiBtn").hidden, false);
    assert.equal(win.document.getElementById("goConverterBtn").hidden, false);
    assert.match(win.document.getElementById("statusText").textContent, /Chrome Web Store/i);
  } finally {
    win.close();
  }

  // 2. PDF URL -> proactively detected, offers Open Converter
  win = await runPopupScenario({
    tab: { id: 2, url: "https://example.org/handbook.pdf" },
  });
  try {
    assert.equal(win.document.getElementById("applyTabBtn").hidden, true);
    assert.equal(win.document.getElementById("goConverterBtn").hidden, false);
    assert.match(win.document.getElementById("statusText").textContent, /PDF/i);
  } finally {
    win.close();
  }

  // 3. file:// without file access -> offers one-click Open extension settings
  win = await runPopupScenario({
    tab: { id: 3, url: "file:///example/demo.html" },
    fileAllowed: false,
  });
  try {
    assert.equal(win.document.getElementById("applyTabBtn").hidden, true);
    assert.equal(win.document.getElementById("openSettingsBtn").hidden, false);
    assert.match(win.document.getElementById("statusText").textContent, /Allow access to file URLs/i);
  } finally {
    win.close();
  }

  // 4. Active tab with 0 Meitei Mayek words -> state-empty (not state-active) + Open Converter
  win = await runPopupScenario({
    tab: { id: 4, url: "https://example.org/english" },
    sendMessage: async () => ({ ok: true, annotatedCount: 0 }),
  });
  try {
    assert.equal(win.document.getElementById("actionPanel").classList.contains("state-empty"), true);
    assert.equal(win.document.getElementById("actionPanel").classList.contains("state-active"), false);
    assert.equal(win.document.getElementById("goConverterBtn").hidden, false);
  } finally {
    win.close();
  }

  // 5. Paused active tab -> state-paused (not state-active)
  win = await runPopupScenario({
    tab: { id: 5, url: "https://mni.wikipedia.org/wiki/Test" },
    stored: { enabled: false },
    sendMessage: async () => ({ ok: true, annotatedCount: 0 }),
  });
  try {
    assert.equal(win.document.getElementById("actionPanel").classList.contains("state-paused"), true);
    assert.equal(win.document.getElementById("actionPanel").classList.contains("state-active"), false);
  } finally {
    win.close();
  }
});

test("bundled dist/welcome.js renders interactive 4-mode demo cleanly", () => {
  const welcomeHtml = readFileSync(path.join(distDir, "welcome.html"), "utf8");
  const win = new Window({ url: "chrome-extension://test/welcome.html" });
  try {
    win.document.write(welcomeHtml);
    win.document.close();
    win.eval(readFileSync(path.join(distDir, "welcome.js"), "utf8"));

    const demoBox = win.document.getElementById("demoBox");
    assert.ok(demoBox.querySelectorAll(".demo-replace").length > 0);

    win.document.querySelector('#demoModeButtons [data-mode="ruby"]').click();
    assert.ok(demoBox.querySelectorAll("ruby.demo-ruby").length > 0);

    win.document.querySelector('#demoModeButtons [data-mode="inline"]').click();
    assert.ok(demoBox.querySelectorAll(".demo-inline").length > 0);

    win.document.querySelector('#demoModeButtons [data-mode="hover"]').click();
    assert.ok(demoBox.querySelectorAll(".demo-hover").length > 0);
  } finally {
    win.close();
  }
});
