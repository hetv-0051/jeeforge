# Play-readiness check (v8.1)

`node tools/play_check.js` on 2026-11-29. Browser (Chromium) stand-in for the app WebView: 360 × 800 dp; CPU 4× slower for the start time; "130 %" = whole page zoomed to 130 % (stricter than Android text size, which scales only text). Real phone: `ROADMAP.md` step 8.

| Check | Result | Detail |
|---|---|---|
| start: main screen shown, CPU 4× slower (files local, as from the APK) | ✅ | 1791 ms |
| layout 360 dp · light · text 100 %: every tab fits, bottom bar visible | ✅ |  |
| layout light 100 %: no page errors | ✅ |  |
| layout 360 dp · light · text 130 %: every tab fits, bottom bar visible | ✅ |  |
| layout light 130 %: no page errors | ✅ |  |
| layout 360 dp · dark · text 100 %: every tab fits, bottom bar visible | ✅ |  |
| layout dark 100 %: no page errors | ✅ |  |
| layout 360 dp · dark · text 130 %: every tab fits, bottom bar visible | ✅ |  |
| layout dark 130 %: no page errors | ✅ |  |
| back: each screen is closed by Back (jfNativeBack returns true) | ✅ | openMistakeBook()→true · jfOpenTopicPicker()→true · jfOpenTestPicker()→true · openPYQScreen()→true · switchTab('profile')→true |
| screenshots: 8 PNGs at 1080 × 2400 in store-listing/play/v81/ | ✅ |  |
