# Offline verification

1. Build both variants with `build-standalone.bat`, then disconnect from the network.
2. Open `dist/index.html` with `file://` and check the app in Japanese and English.
3. Choose `assets/comparison-before.pdf`, swap it to the other side and back, then select `assets/comparison-after.pdf`. Look for the changed quote in the visual diff and a crossed-out 600 and underlined 750 in the text diff.
4. Use the difference arrows and check that the selected region stays visible when you zoom. In Slider view, drag the line left and right. With keyboard focus on it, use the arrow and Home/End keys; the active page must not change. On a touch screen, vertical swipes must still scroll.
5. Save a PNG and both forms of CSV. Keep the filter on: CSV must include all pages either way. Check that added/deleted rows have blank detail values. Start full calculation on a longer document and cancel before completion: it must not download a partial report. Reset and verify the original PDF files are unchanged.
6. At 320px and in a short landscape window, verify file selection, the text comparison, the PNG/CSV actions and the end of Help are reachable.
7. Check **? → About this app** for the current version, UTC build time, application license and PDF.js notices. Check that the desktop footer matches. Do not open the external GitHub link during an offline test.
8. Confirm there are no HTTP(S) requests or console errors during these steps. Repeat with `dist/index.self-extract.html`.
