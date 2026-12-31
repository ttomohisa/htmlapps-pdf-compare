# APP_SPEC.md

## 1. Product identity

- **Working name:** PDF Compare
- **Purpose:** Compare two PDF revisions locally and make visual/text changes easy to inspect.
- **Primary users:** People reviewing revised drawings, estimates, manuals, contracts, specifications, and reports.
- **Release artifacts:** `dist/index.html` and `dist/index.self-extract.html`

## 2. Core outcome

A user selects a before and after PDF, the app automatically pairs corresponding pages even when pages were inserted or removed, and the user can inspect visual and extracted-text differences without uploading files.

## 3. Core flow

1. Select/drop Before and After PDFs.
2. Load both with embedded PDF.js.
3. Extract page text and low-resolution visual signatures.
4. Match page sequences using dynamic programming.
5. Show added/removed/changed summary.
6. Inspect each page in Diff, Side, Overlay, Slider, or Blink mode.
7. Adjust visual threshold / small-region suppression / render quality.
8. Export a diff PNG or CSV report.
9. Reset with an in-app confirmation.

## 4. Functional requirements

- Local-only PDF parsing/rendering.
- Embed PDF.js support assets required for Japanese/CID fonts (CMaps, standard fonts, required WASM, ICC profiles) in a gzip-compressed asset bundle.
- Exclude PDF.js `image_decoders` and QuickJS evaluator assets because this app does not import or use them.
- Bilingual Japanese/English UI.
- Automatic inserted/deleted page-aware matching.
- Visual and text similarity in matching. Read PDF.js text streams directly if async iteration is unavailable or standard extraction fails. Successful extraction with nothing to read is distinct from a failed extraction. Failed text extraction leaves similarity unknown, does not prevent visual comparison, and never produces a “nearly identical” assessment by itself.
- Translation alignment before detailed pixel comparison.
- Difference regions, visual percentage, and a text diff with underlined additions and struck-through deletions. The inline comparison covers up to 900 tokens per side.
- The difference arrows step through the current page’s detected areas in reading order; the numbered list jumps to any region. Selection switches to the Diff view, highlights the region and centers it within the available viewport and scroll bounds. Maintain the selection through zoom.
- Provide touch-friendly controls for 50–400% manual zoom. Click the percentage or press 0 to restore the default width at 100%. Fit to view uses the available width and height, including both pages in Side by side, and can go below 50%. Refit on page, mode and window size changes until manual zoom resumes.
- Slider mode has a directly draggable vertical divider with a 44px hit area and keyboard controls (arrows, Page Up/Down, Home/End). Touch gestures outside the handle and vertical gestures on it still scroll.
- Prompt for a password when opening a protected PDF. Give the reset and password dialogs and password input accessible names. Mark the current page in the list and retain keyboard focus during page navigation.
- The render quality readout follows the selected setting and language even when the filtered list is empty. Show the alignment offset in Page analysis.
- Changed/unverified filtering and keyboard/mobile navigation. An empty filter clears the viewer and current-page PNG action; returning to all pages selects a valid page. Dialogs, editable controls, composition, and reserved keyboard modifiers keep their native behavior.
- Reset comparison settings to threshold 28, tiny-region suppression 0.03%, and Standard quality without clearing PDFs, page matching, selection, filter, view mode, or zoom. Reset at defaults is a no-op; a real change cancels stale detailed work and recomputes the visible selection once.
- Both CSV modes include all rows regardless of filter; the fast mode uses details already computed under the active settings, the full mode computes all matched rows with progress and cancellation. Added/removed, uncalculated and unavailable details have blank numeric fields with an explicit status, never a false zero. Cache numeric details separately from a maximum of three page image sets; release each temporary canvas after a full-report page. Changing PDFs or settings invalidates pending downloads. A diff PNG is available for the current matched pair only.
- Light-only UI.
- Responsive from 320px upward.
- Runtime network blocked by CSP.

### Release

- Only a numeric version increase on the main-branch push triggers a tag and release. Exact push SHA, release notes, ordinary and self-extract HTML equivalence, ZIP, and SHA-256 checksums must pass before publishing.
- Pull requests only test/package and publish a preview, never a tag or release. Downloads are verified in a draft before publication; a retry cannot move an existing tag or overwrite conflicting assets.

## 5. Non-goals

- OCR.
- Cryptographic/signature validation.
- PDF object-level forensic diff.
- Cloud sync/accounts.
- Editing or merging source PDFs.

## 6. Privacy

PDF bytes remain in browser memory. No analytics, telemetry, upload API, or runtime fetch is used by the built artifact.

## 7. Performance

Page matching uses compact thumbnails and text fingerprints. Keep only two rows of alignment scores and a byte per page combination for backtracking. Yield during long comparisons so reset and file replacement can interrupt matching. Full-resolution difference calculation is lazy and only runs for the selected page. High-quality rendering is user-selectable.

## 8. Browser target

Current stable Chromium, Firefox, and Safari on desktop/mobile. Built `dist/index.html` must work from `file://`.

## 9. Acceptance criteria

- Template placeholders are fully replaced at build time.
- No external runtime script/style/module URL.
- CSP contains `connect-src 'none'`.
- Standard and self-extract builds use `DecompressionStream` for local gzip expansion; current evergreen browsers are the supported target.
- Self-extract loader is ASCII-only and inherits the embedded favicon.
- Same-page revisions, inserted pages, deleted pages, scanned/image pages, and text PDFs are visually comparable.

- Narrow layouts retain PNG/CSV actions and constrain long filenames. Open dialogs lock background scrolling and allocate a shrinking internal body so headers and actions remain reachable.

## Header, Help and responsive layout

- Show the localized app name and language/Help controls without a header version. Keep the question-mark dot and a single introductory sentence.
- Desktop: show the shield and “完全ローカル処理” / “Fully local processing”, PDF drop hints, and a footer with the version, MIT License and repository link.
- At 760px or narrower, keep both file pickers and selected file details. Hide the drop instructions, local badge and footer. A single selected PDF can be swapped or reset.
- End Help with a collapsed “アプリ情報” / “About this app” disclosure. It includes the version, MIT license, build timestamp in UTC and PDF.js version and notices. All license text is available offline.
- Verify Japanese and English at 320px, 360px, 390px, 393×252 and desktop widths. Short screens must allow access to text differences and the whole Help dialog.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.1.1 — Interaction requirements

Report empty PDFs immediately, explain how to retry and label the three comparison controls.

## v1.1.2 — Interaction requirements

Pages and matching settings now have distinct names for assistive technology. Press Tab to focus the comparison summary and PDF preview and scroll with the keyboard.

## v1.1.3 — Interaction requirements

With focus on a wide summary or zoomed preview, the arrow keys scroll horizontally. Outside these regions, left and right still switch pages.
