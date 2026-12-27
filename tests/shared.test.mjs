import test from "node:test";
import assert from "node:assert/strict";
import {
  hasMeiteiMayek,
  splitMayekTokens,
  transliterateToLatin,
} from "@meiteilon/meitei-mayek";
import {
  DEFAULT_SETTINGS,
  classifyTabUrl,
  detectConverterMismatch,
  isAutoRunUrl,
  longAChoiceToPatch,
  normalizeSettings,
  resolveAnapStyle,
  transliterateScratchpadLatin,
} from "../src/shared.js";

test("normalizeSettings applies defaults and handles invalid values safely", () => {
  assert.deepEqual(normalizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings(undefined), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings({}), DEFAULT_SETTINGS);
  assert.deepEqual(
    normalizeSettings({
      enabled: "yes",
      mode: "unknown",
      longA: 1,
      longAStyle: "invalid",
      paneMode: "floating",
    }),
    DEFAULT_SETTINGS
  );
});

test("normalizeSettings preserves valid values and legacy mode='off'", () => {
  assert.deepEqual(
    normalizeSettings({
      enabled: false,
      mode: "ruby",
      longA: false,
      longAStyle: "macron",
      paneMode: "expanded",
    }),
    {
      enabled: false,
      mode: "ruby",
      longA: false,
      longAStyle: "macron",
      paneMode: "expanded",
    }
  );

  // Legacy persisted `{ mode: "off" }` disables transliteration while keeping a valid reading mode
  assert.deepEqual(normalizeSettings({ mode: "off" }), {
    ...DEFAULT_SETTINGS,
    enabled: false,
    mode: "replace",
  });

  // Explicit boolean `enabled` takes precedence over legacy `mode: "off"`
  assert.deepEqual(normalizeSettings({ enabled: true, mode: "off" }), {
    ...DEFAULT_SETTINGS,
    enabled: true,
    mode: "replace",
  });
});

test("resolveAnapStyle and longAChoiceToPatch map flat UI options cleanly", () => {
  assert.equal(resolveAnapStyle({ longA: true, longAStyle: "aa" }), "aa");
  assert.equal(resolveAnapStyle({ longA: true, longAStyle: "macron" }), "macron");
  assert.equal(resolveAnapStyle({ longA: false, longAStyle: "aa" }), "a");
  assert.equal(resolveAnapStyle({ longA: false, longAStyle: "macron" }), "a");
  assert.equal(resolveAnapStyle(undefined), "aa");
  assert.equal(resolveAnapStyle({ longA: true, longAStyle: "bad" }), "aa");

  assert.deepEqual(longAChoiceToPatch("aa"), { longA: true, longAStyle: "aa" });
  assert.deepEqual(longAChoiceToPatch("macron"), { longA: true, longAStyle: "macron" });
  assert.deepEqual(longAChoiceToPatch("a"), { longA: false });
});

test("transliterateScratchpadLatin converts Latin and normalizes precomposed/decomposed macrons", () => {
  assert.equal(transliterateScratchpadLatin(""), "");
  assert.equal(transliterateScratchpadLatin(null), "");
  assert.equal(transliterateScratchpadLatin("meiteilon"), "ꯃꯩꯇꯩꯂꯣꯟ");
  assert.equal(transliterateScratchpadLatin("leibaak"), "ꯂꯩꯕꯥꯛ");
  assert.equal(transliterateScratchpadLatin("leib\u0101k"), "ꯂꯩꯕꯥꯛ");
  assert.equal(transliterateScratchpadLatin("leiba\u0304k"), "ꯂꯩꯕꯥꯛ");
  assert.equal(transliterateScratchpadLatin("LEIB\u0100K"), "ꯂꯩꯕꯥꯛ");
  assert.equal(transliterateScratchpadLatin("LEIBA\u0304K"), "ꯂꯩꯕꯥꯛ");
  assert.equal(transliterateScratchpadLatin("kangleip\u0101k"), "ꯀꯪꯂꯩꯄꯥꯛ");
  assert.equal(transliterateScratchpadLatin("imphaal."), "ꯏꯝꯐꯥꯜ꯫");
  assert.equal(transliterateScratchpadLatin("2026"), "꯲꯰꯲꯶");
  assert.equal(transliterateScratchpadLatin("3.14"), "꯳.꯱꯴");
});

test("detectConverterMismatch identifies wrong-box input without false positives", () => {
  assert.equal(detectConverterMismatch("latin", "ꯃꯩꯇꯩꯂꯣꯟ"), "mayek-in-latin");
  assert.equal(detectConverterMismatch("mayek", "meiteilon"), "latin-in-mayek");
  assert.equal(detectConverterMismatch("latin", "meiteilon"), null);
  assert.equal(detectConverterMismatch("mayek", "ꯃꯩꯇꯩꯂꯣꯟ"), null);
  assert.equal(detectConverterMismatch("latin", "Imphal (ꯏꯝꯐꯥꯜ)"), null);
  assert.equal(detectConverterMismatch("mayek", "Imphal (ꯏꯝꯐꯥꯜ)"), null);
  assert.equal(detectConverterMismatch("latin", "   "), null);
});

test("classifyTabUrl and isAutoRunUrl recognize restricted pages, PDFs, local files, and wiki hosts", () => {
  assert.equal(isAutoRunUrl("https://mni.wikipedia.org/wiki/Test"), true);
  assert.equal(isAutoRunUrl("https://mni.m.wiktionary.org/wiki/Test"), true);
  assert.equal(isAutoRunUrl("https://en.wikipedia.org/wiki/Manipur"), false);
  assert.equal(isAutoRunUrl("http://mni.wikipedia.org/wiki/Test"), false);

  assert.equal(classifyTabUrl("").kind, "empty");
  assert.equal(classifyTabUrl("chrome://newtab/").kind, "chrome-internal");
  assert.equal(classifyTabUrl("brave://settings").kind, "chrome-internal");
  assert.equal(classifyTabUrl("view-source:https://example.org").kind, "chrome-internal");
  assert.equal(classifyTabUrl("https://chromewebstore.google.com/detail/abc").kind, "web-store");
  assert.equal(classifyTabUrl("https://example.org/docs/book.pdf?dl=1").kind, "pdf");
  assert.equal(classifyTabUrl("file:///example/article.html").kind, "file");
  assert.equal(classifyTabUrl("https://example.org/article").kind, "ok");
});

test("integrates with @meiteilon/meitei-mayek across anapStyle variants and round-trips", () => {
  assert.equal(
    transliterateToLatin("ꯂꯩꯕꯥꯛ", { anapStyle: resolveAnapStyle({ longA: true, longAStyle: "aa" }) }),
    "leibaak"
  );
  assert.equal(
    transliterateToLatin("ꯂꯩꯕꯥꯛ", {
      anapStyle: resolveAnapStyle({ longA: true, longAStyle: "macron" }),
    }),
    "leibāk"
  );
  assert.equal(
    transliterateToLatin("ꯂꯩꯕꯥꯛ", { anapStyle: resolveAnapStyle({ longA: false }) }),
    "leibak"
  );

  const words = ["ꯃꯩꯇꯩꯂꯣꯟ", "ꯂꯩꯕꯥꯛ", "ꯀꯪꯂꯩꯄꯥꯛ", "ꯏꯝꯐꯥꯜ", "ꯑꯃꯁꯨꯡ", "ꯄꯨꯈ꯭ꯔꯤ", "ꯈ꯭ꯋꯥꯏꯗꯒꯤ"];
  for (const word of words) {
    const romAa = transliterateToLatin(word, { anapStyle: "aa" });
    const romMacron = transliterateToLatin(word, { anapStyle: "macron" });
    assert.equal(transliterateScratchpadLatin(romAa), word);
    assert.equal(transliterateScratchpadLatin(romMacron), word);
  }

  // Medial r/s clusters and post-vowel Nung (0.2.2+).
  assert.equal(transliterateToLatin("ꯁꯔꯀꯔꯒꯤ"), "sarkargi");
  assert.equal(transliterateToLatin("ꯁꯔꯀꯥꯔꯒꯤ", { anapStyle: "a" }), "sarkargi");
  assert.equal(transliterateToLatin("ꯕ꯭ꯔꯤꯇꯤꯁꯀꯤ"), "britiski");
  assert.equal(transliterateToLatin("ꯕ꯭ꯔꯤꯇꯤꯁꯅ"), "britisna");
  assert.equal(transliterateToLatin("ꯏꯪ"), "ing");
  assert.equal(transliterateToLatin("ꯏꯪꯂꯤꯁ"), "inglis");

  // Lenient reverse mode (0.3.0+) while keeping default standard mode unchanged.
  assert.equal(transliterateToLatin("ꯃꯍꯥꯀꯄꯨ"), "mahaakapu");
  assert.equal(transliterateToLatin("ꯃꯍꯥꯀꯄꯨ", { mode: "lenient" }), "mahaakpu");
  assert.equal(transliterateToLatin("ꯍꯥꯌꯅꯥ"), "haayanaa");
  assert.equal(transliterateToLatin("ꯍꯥꯌꯅꯥ", { mode: "lenient" }), "haainaa");
  assert.equal(transliterateToLatin("ꯉꯃꯈꯤꯗꯦ"), "ngamakhide");
  assert.equal(transliterateToLatin("ꯉꯃꯈꯤꯗꯦ", { mode: "lenient" }), "ngamkhide");
});

test("uses @meiteilon/meitei-mayek script helpers for detection and word tokenization", () => {
  assert.equal(hasMeiteiMayek("Hello world"), false);
  assert.equal(hasMeiteiMayek("꯫"), false);
  assert.equal(hasMeiteiMayek("Imphal (ꯏꯝꯐꯥꯜ)"), true);

  assert.deepEqual(splitMayekTokens("Imphal (ꯏꯝꯐꯥꯜ) ꯑꯁꯤ ꯀꯣꯅꯨꯡꯅꯤ꯫"), [
    { text: "Imphal (", isMayek: false },
    { text: "ꯏꯝꯐꯥꯜ", isMayek: true },
    { text: ") ", isMayek: false },
    { text: "ꯑꯁꯤ", isMayek: true },
    { text: " ", isMayek: false },
    { text: "ꯀꯣꯅꯨꯡꯅꯤ", isMayek: true },
    { text: "꯫", isMayek: false },
  ]);
});
