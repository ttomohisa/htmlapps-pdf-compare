# Offline verification

1. Build both variants with `build-standalone.bat`, then disconnect from the network.
2. Open `dist/index.html` with `file://` and check the app in Japanese and English.
3. Choose `assets/comparison-before.pdf`, swap it to the other side and back, then select `assets/comparison-after.pdf`. Look for the changed quote in the visual diff and a crossed-out 600 and underlined 750 in the text diff.
4. Switch comparison views, zoom, and save both a PNG and CSV. Reset and verify both original PDF files are unchanged.
5. At 320px and in a short landscape window, verify file selection, the text comparison, the PNG/CSV actions and the end of Help are reachable.
6. Check **? → About this app** for the current version, UTC build time, application license and PDF.js notices. Check that the desktop footer matches. Do not open the external GitHub link during an offline test.
7. Confirm there are no HTTP(S) requests or console errors during these steps. Repeat with `dist/index.self-extract.html`.
