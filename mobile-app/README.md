# Tarihte Bugün mobile

Node 22+, Java 21, Android SDK 36, and Xcode 26+ with iOS 26+ SDK are required for this release candidate. Capacitor 8.7.1 supports iOS 15+ and Android 7+.

Run `npm ci`, `npx cap add android`, `npx cap add ios --packagemanager CocoaPods`, then `npx cap sync`. Run `node scripts/configure-native-release.cjs android` and `node scripts/configure-native-release.cjs ios` to apply version metadata to the generated projects. Open the native projects with `npm run android` or `npm run ios`.

Release gate: verify source edition parity, production API URL and CORS, privacy disclosures, content rights, icons, accessibility, signing and device tests. Do not submit unsigned builds.

## Shared web/native release procedure
Use `mobile-app/www` as the canonical frontend for future releases. Deploy the same frontend files to Vercel together with the server-side translation endpoint. Do not copy HTML back from rendered Vercel previews: injected feedback scripts can break inline application code. Native builds use the configured remote translation endpoint; web uses the relative API route. Verify both against the same source newspaper date before promoting a preview. Never include server credentials in frontend files.


## Mobile translation and support
Native apps use https://tarihte-bugun-mobile-test.vercel.app/api/mobile-translate; web previews deploy `api/mobile-translate.js` at the same relative route. The separate legacy website API is not replaced. The mobile endpoint uses MyMemory and Upstash; both Redis variables must be configured in the intended environment. Anonymous translations have a shared 4,500-character daily budget, and successful translations are cached for 30 days. A failed or clearly incomplete translation leaves the original Turkish. This is a limited test service, not a production-scale translation SLA. Store support URL: https://tarihte-bugun-mobile-test.vercel.app/support.html. Run `node --test scripts/test-mobile-translation.cjs` with no secrets.


## Release candidate artifacts
CI builds the current 1.0.0 source with the same Android package and iOS bundle identifier. Android debug APK and unsigned AAB; iOS simulator app and unsigned device archive. Release build numbers use the CI workflow run number. Do not distribute the unsigned AAB/archive to stores; use enrolled developer accounts and secure signing credentials. See `PUBLISHER-CHECKLIST.md` for account and policy gates.
