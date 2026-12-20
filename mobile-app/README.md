# Tarihte Bugün mobile

Node 22+, Java 21, Android SDK 36, and Xcode 26+ with iOS 26+ SDK are required for this release candidate. Capacitor 8.7.1 supports iOS 15+ and Android 7+.

Run `npm ci`, `npx cap add android`, `npx cap add ios --packagemanager CocoaPods`, then `npx cap sync`. Run `node scripts/configure-native-release.cjs android` and `node scripts/configure-native-release.cjs ios` to apply version metadata to the generated projects. Open the native projects with `npm run android` or `npm run ios`.

Release gate: verify source edition parity, production API URL and CORS, privacy disclosures, content rights, icons, accessibility, signing and device tests. Do not submit unsigned builds.

## Shared web/native release procedure
Use `mobile-app/www` as the canonical frontend for future releases. Deploy the same frontend files to Vercel together with the server-side translation endpoint. Do not copy HTML back from rendered Vercel previews: injected feedback scripts can break inline application code. Native builds use the configured remote translation endpoint; web uses the relative API route. Verify both against the same source newspaper date before promoting a preview. Never include server credentials in frontend files.


## Mobile translation and support
Native apps use https://tarihte-bugun-mobile-test.vercel.app/api/mobile-translate; web previews deploy `api/mobile-translate.js` at the same relative route. The separate legacy website API is not replaced. The mobile endpoint uses MyMemory and Upstash; both Redis variables must be configured in the intended environment. Anonymous translations have a shared 4,500-character daily budget, and successful translations are cached for 30 days. A failed or clearly incomplete translation leaves the original Turkish. This is a limited test service, not a production-scale translation SLA. Store support URL: https://tarihte-bugun-mobile-test.vercel.app/support.html. Run `node --test scripts/test-mobile-translation.cjs` with no secrets.


## Release candidate artifacts
CI builds the current 1.1.0 candidate with the same Android package and iOS bundle identifier. Android debug APK and unsigned AAB; iOS simulator app and unsigned device archive. Release build numbers use the CI workflow run number. Do not distribute the unsigned AAB/archive to stores; use enrolled developer accounts and secure signing credentials. See `PUBLISHER-CHECKLIST.md` for account and policy gates.

## 1.1 regression candidate

The existing 1.0.0 build 200301 came from a944ee3, manual upload run 50427638383. No upload or deployment command is part of these instructions. GitHub pushes to the release branch run the existing unsigned checks and Vercel previews. The review path is `/mobile-app/www/index.html`. The root preview API entry point delegates to the existing mobile endpoint, without copying its logic. Production remains on the separate mobile-pwa branch.

- Use `node --test scripts/test-*.cjs` for the provider, edition, reader and translation unit tests.
- With Playwright Chromium installed, run `python scripts/test_translation_scope.py` and `python scripts/test_special_days.py`. Both intercept external requests. The screenshot script also exercises navigation, bookmarks, reports and support with live public content.
- Run `node scripts/stage-mobile-web.cjs /path/to/new-directory` for an isolated, byte-checked copy in the web layout. It includes the app, its offline shell, support and policy documents and the dedicated mobile endpoint. Keep the legacy root website and translation API intact.
- The daily boundary is 00:01 in Istanbul. The source comparison used the public newspaper script at eea1f61. The app reads published articles and approved submissions. It never runs the newspaper's snapshot-writing RPC. The two history feeds, Ottoman chronology, period records, image attribution and source filters follow that revision.
- English uses exact built-in matches, then a session cache and the mobile endpoint. Turkish stops translation requests. The reader archive, captions, profiles, photo credits and citation labels are never translation inputs. Keep the shared quota and third-party retention disclosures in mind during testing.
- Before distribution, test a signed build on iPhone and iPad, compare a current and archived date with the live newspaper, review provider data flows and the hosted policies, and obtain explicit approval before production deployment or App Store submission.
