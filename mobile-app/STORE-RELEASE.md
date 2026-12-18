# Mağaza yayın hazırlığı / Store release preparation

## Taslak mağaza açıklaması (TR)
Tarihte Bugün ile geçmişin izlerini keşfedin. Türkiye ve dünyadan tarihî olayları günlük gazete biçiminde okuyun, takvimden farklı tarihleri seçin ve favorilerinizi saklayın. Günün şiirini, fıkrasını, kelimesini ve diğer kültür köşelerini keşfedin. Mürekkebin İzinde ve Kadrajın İzinde bölümlerinde onaylanmış okur yazılarını ve fotoğraflarını inceleyin. Üyelik ve katkı işlemleri orijinal gazetenin web sitesinde yürütülür.

## Draft store description (EN)
Explore the past with Today in History. Read historical events from Türkiye and around the world in a daily newspaper format, browse dates and save your favorites. Discover daily poetry, humor, vocabulary and cultural features, and browse approved reader stories and photographs. Membership and contributions are managed on the original newspaper website.

## Release blockers
- Verify identical news titles, text and order against the source for matching dates.
- Verify native networking, translation endpoint and CORS.
- Verify content and image redistribution rights with the source owner.
- Confirm privacy policy, support contact, data collection and store disclosures.
- Produce licensed final icon and screenshots from real device builds.
- Test offline behavior, accessibility, local dates and Istanbul refresh.
- Generate signed Android AAB and iOS archive using developer accounts.
- Verify current Apple and Google submission requirements before release.
- Verify external member links, account deletion, user-generated content reporting, blocking and moderation requirements for both stores; do not assume external account management exempts the app.
- Confirm the publisher's support contact and authorization to distribute reader contributions.
- No store submission until these checks pass.

## Reader safety / Okur güvenliği
- Implemented local, reversible member hiding by member ID in both stories and gallery; the setting applies to reader detail and preview as well. No server-side moderation or account deletion was implemented. Local filtering does not remove the original contribution.
- Verified JavaScript parsing and simulated hide/unhide, persistence, same-display-name isolation and filtering across stories and photos; native UI testing remains pending.
- Historical finding: the previous source membership page did not have a deletion control. The updated source website now implements an authenticated account-deletion path (see below).
- Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/ (sections 1.2 and 5.1.1); Google Play account deletion: https://support.google.com/googleplay/android-developer/answer/13327111; Google Play user-generated content: https://support.google.com/googleplay/android-developer/answer/9876937.
- Confirm reporting intake, review ownership, response process and deletion of associated data. Do not publish placeholder links or claim report delivery without a verified receiver.

## Browser screenshot draft automation
- GitHub Actions **Store screenshot drafts** uses the actual current mobile HTML and Chromium; it verifies date navigation, fixed bottom navigation, saved bookmarks across reload, language selection and Settings.
- The initial complete run produced 21 RGB PNG drafts: iPhone 6.9-inch (1320 × 2868), iPad 13-inch (2064 × 2752), and Android phone (1080 × 1920), with separate TR/EN folders. English captures cover static translated UI only; the production translation endpoint is not simulated.
- The first run exposed a real fixed-navigation stacking defect. It was corrected, and the subsequent run passed. Tablet width and card readability were then refined; verify the latest run and inspect images before submission.
- Store specs: https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications and https://support.google.com/googleplay/android-developer/answer/9866151
- These are browser-rendered draft assets, not images from signed native builds. Do not submit them without reviewing native device results, image/content rights, and final publisher approval.
- The Android debug build and iOS unsigned simulator build both succeeded after retry on run 49864038020; neither is a signed release artifact. Build the latest code and test on actual devices.
- See SUPPORT-DRAFT.md for the bilingual support copy. No live support or deletion functionality is claimed before publisher confirmation.

## Dedicated support contact and reporting
- Esin approved editor.todayinhistory@gmail.com as the dedicated public support and content-reporting email address.
- Bilingual support.html and in-app Settings link implemented. Reader stories and each gallery image have a Report link that opens a local email draft containing a contribution identifier and a prompt for the reason. The user must send the message manually; there is no automated report delivery or moderation queue.
- Email link structure and encoding were checked without sending any email. Validate external email handling in the signed Android/iOS builds and confirm who monitors and resolves these messages.
- The latest source website implements authenticated account deletion. The mobile app routes directly to that existing page; actual end-to-end deletion and associated data/file cleanup must still be verified before submission.
- Public support URL: https://tarihte-bugun-mobile-test.vercel.app/support.html (HTTP 200; approved email displayed). Confirm final privacy policy and monitored support intake before store submission.

## Shared account deletion — latest source integration
- Public source member panel and JavaScript both returned HTTP 200 and contained the deletion control and authenticated edge function call. The edge function's CORS preflight returned HTTP 200 for the original website origin. No destructive request was made.
- Mobile Settings and both support-page languages link directly to https://4mevsimsarkilar-star.github.io/tarihte-bugun/uye-paneli.html#close-member-account. The source site handles sign-in, user confirmation, permanent deletion, and error reporting. The app does not carry the service role key and does not call the destructive endpoint itself.
- Source function checks the caller identity and authorization, prevents ordinary members from deleting other accounts and protects admin accounts. It attempts to remove associated visual files and can return a storage-cleanup warning. Verify database cascading relationships, file cleanup and retention behavior using an authorized disposable account before claiming complete deletion.
- Device-only preferences can be cleared separately from Settings (saved items and hidden-member list; language retained). This never deletes the source member account.
- Google Play external deletion link candidate: https://4mevsimsarkilar-star.github.io/tarihte-bugun/uye-paneli.html#close-member-account. Confirm the link can be reached from native builds and from the public store listing, including when signed out; source requires sign-in.
- Apple guidance: https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/ ; Google Play guidance: https://support.google.com/googleplay/android-developer/answer/13327111.
- Remaining release gate: verify actual deletion for an explicitly authorized disposable member with representative test contributions, check database and storage cleanup, confirm store metadata URLs and final privacy disclosures. No existing user's account was deleted.

- Source migration `supabase/migrations/20261216210000_member_submissions_delete_with_account.sql` explicitly changes the reader-submissions foreign key to ON DELETE CASCADE; its comments describe existing profile and visual-record cascade relationships. This verifies intended source behavior, not migration deployment or actual deletion results.

## Mobile translation release checks
- The dedicated public native endpoint is https://tarihte-bugun-mobile-test.vercel.app/api/mobile-translate. Public root and its legacy API are unchanged. Verified native-origin preflight and live Turkish-to-English sample responses after restoring Redis variables to the production environment. A poor provider sample exposed a severe truncation case, now guarded; machine translation accuracy cannot be guaranteed.
- Redis-backed request and daily character limits, 30-day translation cache, and Turkish fallback are implemented. The anonymous MyMemory test budget is 4,500 characters shared per day; cached articles need no provider call. Confirm an adequate provider quota, translation quality, and terms before broad public release.
- Android debug and iOS unsigned simulator run 49958902658 passed on the endpoint-updated frontend; test new SDK migration builds and signed builds on real devices. No store upload has been made.

## 1.0.0 release candidate — December 16, 2026
- Publisher decision updated December 17, 2026: Esin confirmed no registered company and selected individual/personal developer accounts on both stores, with optional future organization conversion. Tarihte Bugün remains the app brand; personal identity verification and required public disclosures remain enrollment gates. The source owner authorized mobile distribution and sending text for translation, as reported by Esin. Esin will monitor editor.todayinhistory@gmail.com; confirm the moderation process and support retention prior to submission.
- Preserve app ID `com.esinssatl.tarihtebugun` on both stores. Proposed first public version 1.0.0 with build number from the CI run number (future uploads must have a unique increasing number). The version does not indicate the app has been publicly released.
- Apple requires Xcode 26+ and the iOS 26+ SDK for uploads. Google Play requires target API 36 for new apps as of this release preparation. Updated Capacitor to 8.7.1, which targets Android 36 and supports iOS 15+ and Android 7+. The CI checks the target/API, package IDs, version and archive metadata, and produces *unsigned* release artifacts. Pin package dependencies and lockfile for repeatable installation.
- Verify any packaged native libraries and run a 16 KB Android emulator/device compatibility test before Play upload. Review the iOS archive privacy manifests and API-reason disclosures; passing plist parse is not a privacy certification.
- No purchase, developer enrollment, upload, signing credential creation or production deployment was performed for this SDK update.
- Apple requirements: https://developer.apple.com/support/upcoming-requirements/
- Play target SDK: https://developer.android.com/google/play/requirements/target-sdk
- Android 16 KB compatibility: https://developer.android.com/guide/practices/page-sizes
- Capacitor upgrade: https://capacitorjs.com/docs/updating/8-0
- News & Magazine policy if applicable to final category/description: https://support.google.com/googleplay/android-developer/answer/9935326/news . History/reference positioning must be accurate, not chosen to circumvent policies. Confirm original publisher/author and source attribution for each article and image, plus a public in-app contact URL.

## Verified release-candidate build result
Workflow run https://github.com/esinssatl/tarihte-bugun/actions/runs/49960655410 succeeded on both Android and iOS for commit `112c70b26870c4af7f3461d01fdf564fc1bd338a`. Android APK manifest: `com.esinssatl.tarihtebugun`, version 1.0.0, code 38, target/compile SDK 36. Unsigned release AAB ZIP integrity verified; no base/lib native shared libraries were listed. iOS 1.0.0 archive build 38: same bundle ID, iphoneos26.2, simulator build succeeded. Capacitor and Cordova SDK privacy manifests parsed successfully. These are compile/package checks, not physical device, signing, policy or distribution approval. Runtime-only npm audit reported zero known vulnerabilities at the time of check; that does not guarantee security. The unrelated, pre-existing GitHub Pages configuration failure remains; the Vercel public website and support URL returned HTTP 200.

## Store listing and artwork review
`STORE-METADATA.json` contains proposed TR/EN title, subtitle, short descriptions, keywords, long copy and metadata. Character limits checked against official Apple and Google requirements. Privacy URL intentionally not filled; final publisher details, store category, legal/policy review and name availability remain pending. `store-assets/` contains two localized 1024x500 JPEG feature-graphic drafts and 512x512 RGBA Play icon draft from the approved source logo. Screenshots in the feature graphic came from the browser preview, not signed builds. Verify imagery rights and actual native UI before publication.

- Individual release path: Google Play requires physical Android device verification and a closed test with at least 12 opted-in testers for 14 continuous days before the production-access application. Apple seller name will be the verified individual's legal name. No enrollment, fee, or upload performed. See PUBLISHER-CHECKLIST.md.

## Apple-first release — December 17, 2026
- Esin requested Apple-first distribution. Apple enrollment submitted by account holder, active membership not yet confirmed. Google Play account ESDevelops created, but identity/phone and physical Android device verification remain outstanding. No store app records or signed uploads have been verified.
- Checked Apple's current screenshot specification: it now explicitly calls for iPhone Dynamic Island medium display (1179 × 2556 or 1206 × 2622 portrait) and iPad 13-inch display. Added a 1206 × 2622 browser draft target to screenshot automation; retain the 1320 × 2868 large-display and Android targets. Verify CI and native screenshots before submission. https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
- See APPLE-RELEASE-PLAN.md for registration, signing, TestFlight, review and submission gates. The privacy policy, translation privacy/provider, authorized disposable-account deletion test, content rights and final app information still require resolution.


## Editorial-only translation and privacy draft — December 17, 2026
- Esin approved excluding reader submissions, nicknames and photo captions from automatic translation. Only explicitly marked editorial fields and editorial previews are eligible; unknown sections default to no translation. Source links remain intact. English reader views explain that reader content stays in its original language.
- Added a synthetic Playwright regression test that intercepts traffic and checks both editorial and reader sections. JavaScript syntax checked; browser test is pending GitHub Actions because the local Chromium executable is unavailable. Verify the CI outcome and signed native traffic before release.
- `PRIVACY-DRAFT.md` is the bilingual review draft. Proposed support retention is 90 days after case closure; final publisher approval and third-party processing, retention, consent and deletion verification remain open. No public privacy URL or production website change is authorized until the draft is approved.
- Apple developer enrollment was last observed pending. New preview and build artifacts, if successful, are for review only; no upload to App Store Connect.


## Approved privacy policy and opt-in — December 17, 2026
- Esin approved the bilingual policy, including retention of resolved support correspondence for up to 90 days with necessary legal/security/dispute exceptions. See PRIVACY-POLICY.md and MODERATION-PLAYBOOK.md. The approved retention procedure is manual, not automatic email deletion.
- Public policy URL for the mobile-app listing: https://tarihte-bugun-mobile-test.vercel.app/privacy.html. Added bundled bilingual privacy.html with in-app Settings and Support links. Publish only the new privacy.html at the root of the public Vercel deployment branch; retain existing root website, support route and APIs. Verify HTTP 200 and unchanged base deployment tree before release.
- Added separate opt-in and withdrawal for optional editorial translation, independent of English UI; original Turkish content remains available. No reader contributions are included. Abort stale in-flight requests on rerender or opt-out and clear the session cache when withdrawing. Updated synthetic regression tests for no requests before permission or after withdrawal, and both policy languages. Prior editorial-only browser tests succeeded (50127622775); new tests pending.
- Apple enrollment and verified publisher identity, actual third-party protections/retention and native traffic, support operations, prior preview provider records and source-account deletion verification remain release gates. First prior simulator boot timed out after 360 seconds on run 50125306669; unsigned iOS compile succeeded, but simulator launch was not verified. Do not claim a signed or reviewed native release.

- Verification: 2026-12-17 GitHub Actions [browser regression and screenshot drafts](https://github.com/esinssatl/tarihte-bugun/actions/runs/50129535733) succeeded, including explicit consent/no-transmission-before-opt-in, editorial-only scope, withdrawal, source-link integrity and bilingual policy navigation. Production Vercel deployment commit `94caeb683df5f0669e7bdf00c9af387255b611af` added only privacy.html (verified Git compare); existing root, support route and privacy route each returned HTTP 200 via authenticated deployment fetch. The production domain uses standard Vercel protection (preview URLs protected). Standalone review preview: https://tarihte-bugun-mobile-test-29ln1k580-saglamesin-6498.vercel.app. Native build checks [50129535678](https://github.com/esinssatl/tarihte-bugun/actions/runs/50129535678) were still running when recorded. No store submission.


## Special-day countdown — December 17, 2026
- Added a compact bilingual countdown to Home and Calendar, matching the source newspaper’s selected-issue date behavior. Expand it to see the next six dates. Day arithmetic is calendar-based, independent of DST.
- Uses the original source’s recurring calendar and supplied 2027–2028 religious dates, with published `special_day` entries and archived suppressions from the same public editorial data. Future religious dates require editorial updates. When that feed is unavailable, the built-in calendar remains available and the expanded list notes the limitation. Custom titles remain in the original language; no reader content or external translation requests are involved.
- Pure calendar checks passed, including December 16 → 16 days to January 1, same-day, leap/date rollover, floating weekdays, and editorial overrides. Browser regression is included in the screenshot workflow; confirm its result before native release. Service-worker cache v024 includes the new script. Original website and production API remain unchanged.


## Administrator link — December 17, 2026
- Added bilingual **Yönetici Girişi / Admin Login** under Settings, pointing directly to the original newspaper’s `admin-login.html`. Existing server-side administrator access and data management remain unchanged. The mobile app neither collects nor stores administrator credentials and does not grant admin rights. The external page remains in its original language; only the mobile link and description are bilingual.
- Updated cache v025 and added browser coverage for both languages, trusted external URL, absence of an app credential form, and Settings-only placement. No admin login or database write is performed by the tests. Preview only; verify opening the external login on real iOS and Android devices before release.


## Native simulator timeout follow-up — December 17, 2026 (ET)
- Run [50224986201](https://github.com/esinssatl/tarihte-bugun/actions/runs/50224986201): Android APK/AAB package checks passed; unsigned iOS simulator compilation, device archive, archive metadata and privacy manifest checks passed. iPhone simulator `simctl install` timed out at 120 seconds (job 154901264030); no successful native launch was verified in that run. Browser regression/screenshot workflow [50224986191](https://github.com/esinssatl/tarihte-bugun/actions/runs/50224986191) passed.
- Increase simulator installation timeout to 300 seconds and boot-status timeout to 420 seconds; allow one bounded retry only for timeouts, then require successful installation, launch process alive, and screenshot dimensions on both iPhone and iPad. Actual command failures remain failures. Attempt both devices when one fails, record failures in the report, and avoid masking the result with cosmetic overrides/cleanup. Keep the existing Intel runner and 40-minute overall limit. Syntax and synthetic retry/terminal-failure/cleanup checks passed locally; a new real hosted simulator result is pending. No change to mobile app content, web deployment, or store submission.
