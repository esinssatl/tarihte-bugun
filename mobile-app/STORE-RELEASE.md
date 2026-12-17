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
- Verified source membership and submission pages have no discoverable contact or deletion route in their current HTML. Obtain publisher-approved public support address and actual deletion workflow before creating a live reporting/deletion path.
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
- The support page may receive inquiries about account deletion but no actual account deletion endpoint or verified operational process exists yet. Keep this as a release blocker; do not designate the support page as a completed deletion mechanism.
- Confirm privacy policy and publish a publicly accessible, stable support URL before store submission; the Vercel preview is not a final store support URL.
