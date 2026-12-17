# Apple-first release plan — December 17, 2026
Review worksheet, not a submission. App Store record, signing and upload not yet performed.

## 1. Account activation and app record
- [ ] Esin confirms active Apple Developer Program membership (last observed: Enrollment Pending).
- [ ] Sign in at https://appstoreconnect.apple.com/ with the enrolled Apple Account. Account Holder reviews/accepts the applicable current agreement under Business.
- [ ] In https://developer.apple.com/account/resources/identifiers/list, register an explicit iOS App ID with description Tarihte Bugün and bundle identifier `com.esinssatl.tarihtebugun` (verify availability, preserve existing code ID). Enable only capabilities actually required.
- [ ] Apps > + > New App. Use iOS (iPhone and iPad); suggested name Tarihte Bugün; primary language Turkish; registered matching bundle ID; SKU TARIHTE-BUGUN-001; full access if account holder is sole user. Confirm name availability and choices before creating. This creates a draft, not a public listing.
- [ ] Review localized English name Today in History, subtitle, and keywords in STORE-METADATA.json. Candidate primary category Reference (daily historical reference rather than current-news reporting); confirm actual content and Apple category definitions before selection.
- [ ] Review territory availability, price and Digital Services Act declaration. Esin is interested in future commercial revenue; no payments, ads or subscriptions are implemented. Proposed first release free to download. Confirm final choices; individual EU traders can use a verified P.O. Box for display under Apple's DSA guidance.
- [ ] If monetization later uses Apple's in-app purchasing, review Paid Apps agreement, tax and banking setup, StoreKit and applicable review requirements before implementation.

## 2. Signing and upload
- Existing build checks: iOS archive and simulator, 1.0.0 build 38, iOS SDK 26.2: https://github.com/esinssatl/tarihte-bugun/actions/runs/49960655410. Archive unsigned and cannot install on iPad or be uploaded as-is. Package generation is reproducible in GitHub Actions macOS CI.
- After account activation, choose a supported signing path. For an iPad-only workflow, evaluate a manually triggered GitHub macOS CI build using appropriately scoped credentials and Apple-approved signing/provisioning. App Store Connect API access may require requesting approval; team keys cover all apps. Do not generate key or change access until account holder approves. Keep signing material in private, access-controlled storage; no secrets in Git, workflow YAML, chat, logs, artifacts or screenshots. Use separate build and explicit upload steps, no automatic public submission. User enters any credentials or accepts agreements directly. Verify API permissions, signing/export and SDK requirements against current Apple tooling.
- [ ] Verify distribution signing and iOS provisioning; validate signed archive and exported IPA, bundle ID, marketing version and new unique build number.
- [ ] Upload validated build to App Store Connect only with authorization. Wait for processing and inspect validation warnings, including privacy manifest and export-compliance questions.

## 3. TestFlight and review
- [ ] Use an internal TestFlight group for Esin's iPad/iPhone. TestFlight has no Google-style 12-tester/14-day prerequisite; external testing may require beta review.
- [ ] Device test: launch; navigation; calendar/date boundaries; live content and images; original-language fallback; saving and clearing bookmarks; hidden-member filtering/unhiding; reports and email draft; support and privacy links; external sign-in and deletion links; connectivity failure and offline behavior; VoiceOver and large text; iPad orientation/layout.
- [ ] Test account deletion only using an explicitly authorized disposable source account; confirm database and media cleanup. Confirm moderation/report intake, actual filter and blocking behavior and timely response before submission; review Apple 1.2 and 5.1.1.
- [ ] Validate translated data scope, provider retention, source permissions and third-party data flows. Do not send reader personal information to test provider without approved basis; do not claim translational accuracy or no data collection.
- [ ] Finalize publisher privacy policy and accessible public privacy URL plus in-app link, privacy questions, legal contact, rights and attribution, age rating based on actual content, export compliance, app access and review notes. Confirm support retention. No current public privacy URL.
- [ ] Capture real iOS app UI at required sizes: iPhone Dynamic Island medium 1206x2622 or 1179x2556; iPad 13-inch 2064x2752 or 2048x2732. Large display 1320x2868 optional, browser draft automation is not native screenshots. Check App Store Connect's current required slots when uploading. Review actual imagery rights.
- [ ] Evaluate Apple minimum-functionality guideline 4.2. Demonstrate app-specific date navigation, saved items, local reader blocking, language preference, device-specific layout and other real functionality; there is no guarantee of review acceptance.
- [ ] Prepare App Review contact and legitimate disposable reviewer account only if needed for login features. No passwords in Git or chat. Submit for review after Esin approves final listing and all release gates pass. Prefer manual release after approval so Esin controls launch timing.

## Draft review notes (validate against final signed build)
Tarihte Bugün is a historical reference newspaper app, localizing its interface in Turkish and English. Reading does not require membership. Use the bottom navigation to browse today's edition, choose another date, discover cultural features and save items on the device. Settings controls language, hidden reader contributions and device-local stored information. Reader submissions and member account management are handled by the original newspaper website with the source owner's permission. Approved reader content is displayed inside the app, with local hiding and report links. The report action opens an email draft rather than sending automatically. Machine translation has an original-language fallback. Do not submit these notes until each claim is verified in the final version and privacy policy is final.

## Reference
- App ID: https://developer.apple.com/help/account/identifiers/register-an-app-id/
- Create record: https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/
- API: https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api/
- Upload: https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/
- Internal testers: https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/
- Screenshots: https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/
- Privacy: https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/
- Review guidelines: https://developer.apple.com/app-store/review/guidelines/
- EU trader requirements: https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/
