# Meitei Mayek Reader

![Meitei Mayek Reader banner](assets/social-preview-1280x640.png)

Read Manipuri (Meiteilon) websites written in **Meitei Mayek** using everyday **English letters**. Free, private, and works completely offline in Google Chrome. Built by [meiteilon.org](https://meiteilon.org).

## How to Install

No technical setup or command-line steps are required.

1. **Add to Chrome:** Open [**Meitei Mayek Reader on the Chrome Web Store**](https://chromewebstore.google.com/detail/meitei-mayek-reader/jhjdhnhledeglgogjiapmhbimbdjjjpo), click **Add to Chrome**, then click **Add extension**. A short offline Welcome guide opens once to help you get started.
2. **Pin the icon so you can always see it:**
   - Click the **puzzle-piece icon** in the top-right corner of Chrome.
   - Find **Meitei Mayek Reader** and click the **pin icon** next to it. The green-and-gold icon will stay in your browser's top bar.
3. **Start reading:**
   - Visit [Manipuri Wikipedia](https://mni.wikipedia.org/) or [Manipuri Wiktionary](https://mni.wiktionary.org/) and English letters appear automatically.
   - On any other website (Facebook, news sites, blogs), click the **Meitei Mayek Reader** icon at the top of Chrome and click **Read this page**.

## How to Use It

Clicking the extension icon opens two tabs: **Read page** and **Converter**.

### Four Display Modes

Pick how you want English readings to appear (with a live preview inside the popup):

| Mode | What it does | Example (`ꯃꯩꯇꯩꯂꯣꯟ`) |
| --- | --- | --- |
| **Replace** (default) | Swaps Meitei Mayek words to English letters. Point your mouse over any word to see the original Meitei Mayek. | `meiteilon` |
| **Above** | Places the English reading directly above each Meitei Mayek word. | `meiteilon` above `ꯃꯩꯇꯩꯂꯣꯟ` |
| **Beside** | Places the English reading right next to each Meitei Mayek word. | `ꯃꯩꯇꯩꯂꯣꯟ` `meiteilon` |
| **Hover** | Leaves the webpage unchanged. Point your mouse over any word to see its English reading. | Point to peek |

- **Turn On / Off anytime:** Switch **On / Off** to return the webpage to its original Meitei Mayek text. When turned Off, the toolbar icon shows a small **OFF** badge.
- **Keyboard shortcut:** Press `Alt+M` (`Option+M` on Mac) on any active page to step through the modes (`Replace` -> `Above` -> `Beside` -> `Hover` -> `Off`).

### Two-Way Converter

Open the **Converter** tab anytime to convert sound spelling between **Meiteilon in English letters** and **Meitei Mayek**:

- Type or paste in **Meiteilon in English letters** (for example, `khurumjari`, `meiteilon`, or `leibaak`) to get Meitei Mayek (`ꯈꯨꯔꯨꯝꯖꯔꯤ`, `ꯃꯩꯇꯩꯂꯣꯟ`, `ꯂꯩꯕꯥꯛ`).
- Type or paste in **Meitei Mayek** to get English letters.
- Click **Try example** to test it in one click, or **Copy** to copy the result.
- Note: This converts script spelling sound by sound (transliteration), not English-to-Manipuri dictionary translation.

### More Options

Open **More options & help** inside the **Read page** tab to customize:

- **Long "a" spelling (`ꯀꯥ`):**
  - **`aa` (default):** `leibaak`, `kangleipaak`
  - **`ā`:** `leibāk`, `kangleipāk`
  - **`a`:** `leibak`, `kangleipak`
- **Floating bar on page:** Choose **Compact** (quick controls), **Expanded** (includes the converter), or **Hidden** (top bar icon only). Drag its top bar to move it, click **`-`** to shrink it to a small corner pill, or click **`×`** to hide it on the current page only.

## Common Questions & Troubleshooting

- **I installed it, where did the icon go?**
  Chrome hides new extension icons by default. Click the **puzzle-piece icon** in the top-right corner of Chrome and click the **pin icon** beside **Meitei Mayek Reader**.
- **I opened Facebook or a news site and nothing changed (or readings disappeared after clicking a link).**
  For your privacy, the extension only runs automatically on Manipuri Wikipedia and Wiktionary. On other websites, click the extension icon and click **Read this page** whenever you open a new page.
- **I see Meitei Mayek on a website, but the extension says none was found.**
  Text inside pictures (such as Facebook photo posts or screenshots), PDFs, or older websites using non-Unicode fonts cannot be read directly by browser extensions. For PDFs or selectable text, copy and paste into the **Converter** tab. If posts load as you scroll, keep scrolling and new Unicode text will convert automatically.
- **I typed an English word like "water" and got strange letters instead of Manipuri.**
  The converter writes how words sound in the other script (for example, typing Manipuri `ishing` gives `ꯏꯁꯤꯡ`). It is a script converter rather than a dictionary translator.
- **I see empty boxes (`□□□`) instead of Meitei Mayek letters.**
  Your device may not have a Meitei Mayek system font installed. The extension bundles a local Meitei Mayek font for its own menus, tooltips, and converter, and switching to **Replace** mode lets you read webpages cleanly in English letters.
- **I closed the floating bar on the page. How do I bring it back?**
  Closing with `×` hides the bar on that page only. Click the **Meitei Mayek Reader** icon -> **More options & help** -> **Floating bar on page** -> **Compact** (or **Expanded**) to bring it back immediately.
- **Why does it say Chrome blocks this page (or a PDF / saved file)?**
  Chrome blocks extensions on built-in browser pages (New Tab, Settings), the Chrome Web Store, and PDF viewers. Open any regular website, or use the **Converter** tab. For saved local HTML files (`file://`), click **Open extension settings** inside the popup and turn on **Allow access to file URLs**.
- **Does it collect my browsing history or personal data?**
  No. Everything runs offline inside your browser using [`@meiteilon/meitei-mayek`](https://github.com/meiteilon/meitei-mayek) with zero network requests and zero tracking. See the full [Privacy Policy](https://meiteilon.org/privacy/chrome-extension).

## Privacy & Permissions

Meitei Mayek Reader requests only the minimum Chrome permissions needed:

- `storage`: Saves your settings (`enabled`, `mode`, `longA`, `longAStyle`, `paneMode`) on your device via `chrome.storage.local`.
- `activeTab`: Grants temporary access to the current tab only when you click **Read this page** (or choose a mode) on another website.
- `scripting`: Injects the bundled local stylesheet and script during on-demand activation.
- **Auto-run hosts:** Limited to `mni.wikipedia.org`, `mni.m.wikipedia.org`, `mni.wiktionary.org`, and `mni.m.wiktionary.org` (no `<all_urls>`).

---

## For Developers (Build from Source)

> Regular users do not need this section. Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/meitei-mayek-reader/jhjdhnhledeglgogjiapmhbimbdjjjpo) instead.

Requires Node.js 18+.

```bash
npm install
npm run build
```

To test your local build in Chrome:

1. Open `chrome://extensions` in Google Chrome.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the generated `dist/` folder.

Run unit and `happy-dom` tests:

```bash
npm test
```

## License

Apache-2.0. See [LICENSE](./LICENSE). Bundled `Noto Sans Meetei Mayek` subset font is licensed under SIL OFL 1.1 (`fonts/OFL-NotoSansMeeteiMayek.txt`).
