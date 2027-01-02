# PDF Compare

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-pdf-compare/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-pdf-compare/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-pdf-compare/)

[日本語版 README](README.ja.md)

A privacy-focused, single-HTML app for comparing two PDF revisions entirely in the browser. It detects inserted and removed pages, visual changes, and extracted-text differences without uploading the selected PDFs to a server.

Instead of blindly comparing page 1 with page 1, page 2 with page 2, and so on, PDF Compare uses both page appearance and extracted text to align the two document revisions. This keeps an inserted or removed page from making every following page look changed.

![Application screenshot in English](assets/screenshot-en.png)

## 🚀 Live demo

### [Open PDF Compare on GitHub Pages](https://ttomohisa.github.io/htmlapps-pdf-compare/)

GitHub Pages delivers the initial HTML. After it loads, PDF parsing, page analysis, rendering, page matching, and difference calculation run locally on your device. The PDFs you select are not uploaded by the app.

## Features

- Compare Before and After PDFs entirely in the browser
- Automatically match pages using visual and extracted-text similarity
- Detect inserted and removed pages
- Automatically correct small translation offsets before calculating visual differences
- Five comparison views: **Diff, Side by side, Overlay, Slider, Blink**
- Show visual-difference percentage, text similarity, and alignment offset per page
- Group nearby changed pixels into clickable change regions
- Show extracted-text differences when text is available in the PDF
- Use **Changed / unverified** to show edited, added and removed pages, plus pages where visual or text changes could not be verified
- Tune the visual difference threshold and ignore tiny change regions
- Switch between Standard and High render quality
- **50–400% viewer zoom** plus Fit to view
- Zoom with `Ctrl` / `⌘` + mouse wheel
- Open password-protected PDFs
- Export the current matched pair’s visual diff as PNG
- Export a document-wide comparison report as CSV
- Japanese and English UI in the same HTML
- Responsive desktop and mobile layout
- Embedded SVG favicon
- Gzip-compressed embedded PDF.js, worker, CMaps, standard fonts, required WASM, and ICC data
- Build both `dist/index.html` and `dist/index.self-extract.html`

## Quick start

### Use the web demo

Just [open the demo](https://ttomohisa.github.io/htmlapps-pdf-compare/). No installation or account is required.

### Use it offline

1. Download the ordinary or self-extracting HTML from [GitHub Releases](https://github.com/ttomohisa/htmlapps-pdf-compare/releases/latest).
2. Open the downloaded HTML in a browser, even with no internet connection. If you downloaded the ZIP, extract it first and open `dist/index.html` (or `dist/index.self-extract.html`).

No installation, build or web server is required. Developers who want to build from source can download or clone the repository, run `build-standalone.bat` on Windows and copy the generated `dist/index.html`. The first source build downloads the pinned PDF.js package.

## Usage

1. Choose the original document under **Before** and the revised document under **After**.
2. PDF Compare analyzes both files and automatically aligns pages using their appearance and extracted text.
3. Review the summary for matched pages, changed pages, inserted pages, removed pages, and overall visual change.
4. Select a page from the page list.
5. Switch views to inspect the changes. Use the difference arrows to jump between changed areas on the current page.
6. Adjust the difference threshold, tiny-region suppression, or render quality when needed.
7. Open **Show text differences**. Deleted text is crossed out and new text is underlined.
8. **Diff PNG** saves the current page when both versions are present. **CSV report** includes all pages, even with the filter on.

Choose **Use existing calculations** for a quick export, or **Calculate all page details** to measure every matched page. Long PDFs take longer. Cancel to stop without a full-report download. Pages without a counterpart and unavailable results have blank detail values and a status column.

After choosing one PDF, use the center arrows to swap sides or **Reset** to clear it. On phones, tap **Before** or **After** to pick a file.

Open **?** and expand **About this app** at the end of Help to check the version, UTC build time and licenses. The desktop footer also shows the version, MIT License and a GitHub link.

### Comparison views

| View | Best for |
| --- | --- |
| **Diff** | Highlighting changed pixels and locating edits quickly |
| **Side by side** | Comparing both revisions in their natural appearance |
| **Overlay** | Seeing shifts and shape changes by stacking both pages |
| **Slider** | Drag the line directly on the page, or focus it and use the arrow keys or Home/End. |
| **Blink** | Spotting subtle changes by alternating between revisions |

### Difference settings

- **Difference threshold:** Lower values detect subtler color and rendering changes.
- **Ignore tiny regions:** Suppresses small regions such as scan noise.
- **Render quality:** Standard is recommended for normal use; High is available for close inspection.

Before the detailed pixel comparison, PDF Compare searches for a small translation offset so a page that moved by only a few pixels does not become one giant false-positive difference.

### Zoom controls

| Control | Action |
| --- | --- |
| `−` / `+` | Zoom out / in by 25% |
| Current percentage | Return to the default page width (100%) |
| `Fit to view` | Fit the whole page in the available width and height. In Side by side, fit both pages. |
| `Ctrl` / `⌘` + mouse wheel | Zoom under normal desktop pointer use |
| `+` / `=` | Zoom in |
| `-` | Zoom out |
| `0` | Reset to 100% |

Manual zoom ranges from 50% to 400%. **Fit to view** can shrink pages further on a short screen. It adjusts as you resize the window or change pages until you zoom manually or return to 100%. Zoom does not affect the comparison results.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Tab` | Move focus to the comparison summary, PDF preview and other controls |
| `←` / `→` | Scroll horizontally when the focused summary or preview is wider than its frame. Otherwise, go to the previous or next page. |
| `←` / `→` on the slider handle | Move the divider. Use `Home` or `End` to jump to either edge. |
| `+` / `=` | Zoom in |
| `-` | Zoom out |
| `0` | Reset zoom to 100% |

Added and removed pages also show all extracted text, marked as added or removed. A failed text extraction is reported separately from a page without extractable text.

## How comparison works

PDF Compare does not rely on page numbers alone.

1. Render a compact visual signature for every page
2. Extract text where the PDF contains a text layer
3. Calculate page similarity from color thumbnails, text fingerprints, and page proportions
4. Align the two page sequences with dynamic programming
5. Mark inserted and removed pages
6. Lazily render only the selected page at detailed resolution
7. Search for and apply a small correction opposite the detected displacement (zero if no displacement can be established)
8. Calculate pixel-level visual differences and change regions

Detailed page comparison is lazy rather than eagerly rendering every page at high resolution, which helps reduce memory use on larger documents. The overall and uninspected page percentages are thumbnail estimates; opening a page or calculating a full CSV updates its percentage to the detailed value. A detected text change or color-thumbnail change is marked Changed, and any additional visual difference found during detailed viewing or a full CSV export updates that status. Detected changes stay marked when changing viewing settings; reopen the PDFs to start a fresh comparison.

## Publish with GitHub Pages

Each version increase merged into `main` builds and validates one standalone publication for GitHub Pages and GitHub Releases.

1. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
2. A version increase on main deploys both HTML variants and their manifests; the published Release uses the byte-identical files.
3. Only confirmed disabled Pages may skip deployment. A settings or API error fails instead of reporting a successful deployment.

If publication fails, re-run the original main workflow before main advances and while its verified artifact is retained. A manually dispatched workflow validates the current build without deploying it or changing tags/Release assets. Build-input changes require a version increase; documentation-only changes do not create a new publication.

## Development and build layout

```text
.
├─ src/index.template.html            # Application template
├─ app.config.json                    # App metadata, version, and output settings
├─ dependencies.json                  # Pinned PDF.js version and embedded assets
├─ build-standalone.bat               # Windows build entry point
├─ build-standalone.ps1               # Single-HTML builder
├─ scripts/
│  ├─ check-repository.ps1            # Repository-wide build validation
│  ├─ verify-standalone.ps1           # Standard HTML verification
│  ├─ build-self-extract.ps1          # Gzip self-extracting HTML builder
│  └─ verify-self-extract.ps1         # Self-extract verification
├─ dist/
│  ├─ index.html                      # Generated standalone application
│  └─ index.self-extract.html         # Generated gzip self-extracting variant
└─ .github/workflows/
   ├─ build-standalone.yml            # Build validation
   └─ deploy-pages.yml                # Automatic Pages deployment from main
```

### Update dependencies

Edit the version and embedded asset configuration in `dependencies.json`, then build again.

To discard the package cache and download the dependency again:

```powershell
.\build-standalone.bat -ForceDownload
```

The build process automatically:

- Downloads the pinned `pdfjs-dist` tarball from the official npm registry
- Packs the PDF.js module, worker, CMaps, standard fonts, required WASM, and ICC data into one asset bundle
- Gzip-compresses the asset bundle and Base64-embeds it once in the HTML
- Excludes unused `image_decoders` and the QuickJS evaluator (`quickjs-eval.*`) from the build
- Records SHA-256 hashes for the dependency package and embedded assets
- Rejects external runtime script, stylesheet, frame, CSS URL, or module references
- Verifies `connect-src 'none'`
- Generates `dist/dependency-manifest.json`
- Generates a gzip self-extracting HTML variant
- Verifies that the self-extracting payload restores the source HTML byte-for-byte
- Verifies an ASCII-only self-extract loader and inherited embedded favicon

## Privacy and runtime network protection

The generated HTML includes:

- A Content Security Policy containing `connect-src 'none'`
- External `fetch` blocking in the main thread
- External `fetch` blocking inside the PDF.js worker
- A virtual asset loader that serves CMaps, fonts, WASM, and related data only after the embedded gzip bundle is unpacked locally. JPEG 2000 and JBIG2 decoders are bundled; their JavaScript fallbacks are loaded from local Blob URLs.
- Blob-based loading for the embedded PDF.js module and worker

The GitHub Pages version requires an initial HTML request, but the PDFs selected by the user and the comparison results are not transmitted by the app.

For use with the network completely disconnected, open the generated `dist/index.html` locally.

`pdf-compare.invalid` is an internal virtual asset key used by the embedded PDF.js asset loader. It is never contacted as a network host.

The CSV column `visual_status` records `available`, `failed`, or `not_applicable`; unavailable visual metrics are left blank.

## Limitations

- OCR is not included. Scanned PDFs can be compared visually, but image-only text is not available to the text-diff feature.
- If text extraction fails, text changes are marked unverified. A scan or a page without extracted text can still be compared visually. If an image or page cannot be rendered completely, visual differences are unverified rather than interpreted as zero. Already verified text changes remain visible.
- This is not a forensic checker for internal PDF objects such as digital signatures, forms, annotations, or object structure.
- Two PDFs with the same rendered appearance but different internal structure will generally be treated as visually identical.
- PDFs containing unusual image formats or font configurations may render differently from another PDF viewer.
- Large, image-heavy documents and High-quality rendering can consume substantial device memory.
- The inline text diff distinguishes uppercase from lowercase. It excludes the identical beginning and end of the extracted text, then compares up to 900 tokens per side in the remaining section. If […] is shown, that section is not fully compared; check the visual diff as well.
- PDF.js uses bundled standard fonts. With non-embedded fonts, typefaces and visual difference percentages may vary between viewers.
- The standard HTML also uses `DecompressionStream` to unpack the compressed embedded assets; current Chrome, Edge, Firefox, and Safari are recommended.

## Dependencies

| Library | Version | License | Purpose |
| --- | ---: | --- | --- |
| PDF.js (`pdfjs-dist`) | 6.5.438 | Apache-2.0 | PDF loading, text extraction, rendering, CMaps, fonts, and related support assets |

Page matching, alignment correction, pixel diffing, change-region detection, text diff presentation, and viewer zoom are implemented by the app. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for dependency details.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 Tomohisa Takagi

Licensed under the [MIT License](LICENSE).

## GitHub Releases

A version increase on main runs the build and release checks at the pushed commit. Pages and Release share one verified artifact; the tag identifies the exact commit. The downloadable assets are the ordinary HTML, self-extracting HTML, ZIP, and SHA256SUMS.txt. Pull requests run the checks without publishing. A push with no version change does not create a Release.

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.

## v1.1.1

Report empty PDFs immediately, explain how to retry and label the three comparison controls.

## v1.1.2

Pages and matching settings now have distinct names for assistive technology. Press Tab to focus the comparison summary and PDF preview and scroll with the keyboard.

## v1.1.3

With focus on a wide summary or zoomed preview, the arrow keys scroll horizontally. Outside these regions, left and right still switch pages.
