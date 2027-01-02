# Changelog

## 1.1.5 - 2027-01-02

- Update the embedded PDF.js engine from 6.2.108 to 6.5.438. The worker, fonts, CMaps and decoder assets are still loaded locally from the same HTML. Refresh the bundled license notices.
- Update preview-only tools to Playwright 1.66.1 and Wrangler 4.177.0. Neither tool is included in the app.
- Include color in visual comparison, preserve upper/lowercase in text differences, and keep the page list and CSV current as detailed differences are found.
- Correct reversed alignment and prefer zero offset for indistinguishable shifts; preserve visible changes near the end of long text and indicate any omitted comparison section.
- Display extracted text on inserted or removed pages, and keep mouse/touch slider drags active even if pointer capture is unavailable.
- Decode JPEG 2000 and JBIG2 images using included local decoders; mark incomplete visual rendering as unverified.
- Fail on Pages API errors rather than silently skipping deployment, reuse the exact verified publication artifact for Pages and Release, and explain offline use without a source build.

## 1.1.4 - 2026-12-31

- Show the selected render quality beside its label and keep the alignment offset in Page analysis.
- Explain which pages the Changed / unverified filter includes and when the arrow keys scroll or switch pages.
- Name the reset and password dialogs and the password field for screen readers. Mark the current page and keep keyboard focus in the list when navigating.
- Fit the whole page or both side-by-side pages in the available space. Click the percentage or press 0 to return to 100%.
- Keep the interface responsive while matching long documents and reduce the memory used for page matching.

## 1.1.3 - 2026-12-27

- With focus on a wide summary or zoomed preview, the arrow keys scroll horizontally. Outside these regions, left and right still switch pages.

## 1.1.2 - 2026-12-27

- Pages and matching settings now have distinct names for assistive technology. Press Tab to focus the comparison summary and PDF preview and scroll with the keyboard.

## 1.1.1 - 2026-12-26

- Report empty PDFs immediately, explain how to retry and label the three comparison controls.
- Include the source address and bundled credits in offline Help. Allow copying version details, with a manual fallback when clipboard access is denied.

## 1.1.0

- Move the version from the header to Help and the desktop footer. Include the build time and licenses offline.
- Simplify the bilingual file selectors, show which PDF is missing, and allow a reset with only one file.
- Keep the toolbar clear of short screens. Restore visible text changes using strikethrough and underline.
- Use bundled standard fonts instead of sending virtual PDF.js paths to the browser’s CSS font loader.
- Fall back to reading the PDF text stream directly, and distinguish a failed extraction from a page with no text.
- Center each detected area when browsing differences. Drag the vertical divider on the page in Slider view.
- Offer a quick CSV report and a cancellable full calculation. Leave unavailable details blank and record their status.
- On a main-branch version bump, verify the build inputs, then publish the GitHub tag and Release with both HTML variants, a ZIP, and SHA-256 checksums.

## 1.0.4 - 2026-10-27

- Keep the header version visible on narrow smartphones without overlapping the app name or language/Help controls. Restore the Help dot and use the shared shield for the local-processing badge.

## 1.0.3 - 2026-10-10

- Standardize the English local-processing badge without changing PDF comparison or existing Help layout.

- Clarify Japanese and English help by removing internal layout, implementation, and audit commentary while preserving usage guidance and cautions.

- Keep long filenames and existing PNG/CSV export controls within narrow layouts.
- Keep password/reset/help actions reachable in short windows and stop background scrolling while a modal is open.
- Allow choosing the same PDF again after cancelling its password prompt.

## 1.0.2 - 2026-10-09

- Add a genuine English screenshot for the app catalog and documentation.

## 1.0.1 - 2026-10-06

- Retranslate the active comparison status when switching Japanese/English without reloading PDFs or discarding results.
- Preserve progress page counts, error details/styling, cancellation, and reset ownership across language changes.
- Add lifecycle regressions against source and standalone builds, and synchronize the header/build version.

## 1.0.0

- Fixed the build placeholder verifier to avoid false positives from internal PDF.js worker identifiers.

- Add bilingual Reset comparison settings, keeping loaded PDFs and view choices while restoring threshold 28, tiny-region suppression 0.03%, and Standard quality.
- Clear empty Changed-only selections and disable current PNG export; cancel stale detailed rendering and late PNG callbacks.
- Keep global page/zoom shortcuts inactive during dialogs, text editing, composition, and reserved modifier combinations.
- Extend source/standalone regression coverage for settings reset, empty-filter recovery, and keyboard ownership.

- Own and cancel each comparison's document loads and renders on replacement, reset, or failure while retaining the shared PDF engine worker.
- Prevent older page renders, errors, and PNG callbacks from overwriting or exporting newer comparison settings.
- Queue password prompts for two encrypted PDFs and dismiss pending prompts when cancelled.
- Fix Previous/Next, arrow-key, and Changed-only navigation.
- Add lifecycle regressions and tracked/generated standalone parity checks.

- Reduced standalone HTML size by gzip-compressing the embedded PDF.js asset bundle before Base64 embedding.
- Removed unused PDF.js `image_decoders` and QuickJS evaluator assets from the standalone bundle.
- Added build verification for the compressed asset bundle format.

## 1.0.0 - Windows PowerShell build compatibility

- Removed the dependency on the `Get-FileHash` cmdlet and calculate SHA-256 through .NET instead.
- Replaced `::new()` constructor syntax in self-extract verification paths with `New-Object` for broader Windows PowerShell compatibility.
- Kept the application version at 1.0.0.

## 1.0.0 - 2026-08-17

- Initial PDF Compare release.
- Added local-only automatic page matching, visual/text differences, and five comparison modes.
- Embedded PDF.js CMaps, standard fonts, WASM, ICC profiles, and image decoders for Japanese/CID-font PDFs.
- Added direct `file://` support with an embedded worker/fake-worker path.
- Added 50–400% comparison zoom with Fit to view, keyboard shortcuts, and Ctrl/Cmd + wheel zoom.
- Kept all PDF processing on-device with runtime network access blocked by CSP.
