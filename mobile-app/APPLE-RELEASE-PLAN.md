# Apple-first release plan — December 18, 2026
Review worksheet, not a submission. App Store Connect record created; signed build and upload pending.

## 1. Account activation and app record
- [x] Esin confirms active Apple Developer Program membership (welcome email and App Store Connect access).
- [x] Signed in at https://appstoreconnect.apple.com/ with the enrolled Apple Account.
- [ ] Account Holder reviews/accepts any applicable current agreement under Business.
- [x] Explicit iOS App ID registered: `com.esinssatl.tarihtebugun`.
- [x] iOS App Store Connect record created: Tarihte Bugün: Tarih Gazetesi; primary language Turkish; Apple ID `6849183983`; SKU `TARIHTE-BUGUN-IOS-001`; status Prepare for Submission.
- [x] Primary category Reference, secondary Education; Turkish/English draft listings prepared. English localized name Today in History: Newspaper.
- [ ] Review territory availability, price and Digital Services Act declaration. Esin is interested in future commercial revenue; no payments, ads or subscriptions are implemented. Proposed first release free to download. Confirm final choices; individual EU traders can use a verified P.O. Box for display under Apple's DSA guidance.
- [ ] If monetization later uses Apple's in-app purchasing, review Paid Apps agreement, tax and banking setup, StoreKit and applicable review requirements before implementation.

## 2. Signing and upload
- Existing build checks: latest previously verified iPhone/iPad simulator startup tests and unsigned iOS archive: https://github.com/esinssatl/tarihte-bugun/actions/runs/50226748417. Archive unsigned and cannot install on iPad or be uploaded as-is. Package generation is reproducible in GitHub Actions macOS CI.
- After account activation, choose a supported signing path. For an iPad-only workflow, evaluate a manually triggered GitHub macOS CI build using appropriately scoped credentials and Apple-approved signing/provisioning. App Store Connect API access may require requesting approval; team keys cover all apps. Do not generate key or change access until account holder approves. Keep signing material in private, access-controlled storage; no secrets in Git, workflow YAML, chat, logs, artifacts or screenshots. Use separate build and explicit upload steps, no automatic public submission. User enters any credentials or accepts agreements directly. Verify API permissions, signing/export and SDK requirements against current Apple tooling.
- [x] Prepared `.github/workflows/ios-signing.yml` for manually dispatched signing verification on main. Workflow exports an IPA locally on the ephemeral runner, checks bundle ID, team, build/version, SDK, signature, entitlements and privacy manifest syntax, then deletes local IPA/archive. It does not upload any artifact or submit to Apple. Workflow syntax checked; Xcode signing execution still untested.
- [ ] Before adding credentials: configure GitHub environment `ios-signing` with required approval by account holder and deployment branch restricted to main. Do not store a team key as a repository-level secret. The repository is public; review write access, code/lockfile and workflow before every approved signing run. If protection cannot be enforced, use a separate private controlled signing environment instead. No pull request or push triggers.
- [ ] Account Holder explicitly authorizes Apple API access and reviews role scope. Team keys cover all apps; individual keys do not support provisioning. Cloud certificate signing may need Admin privileges; do not elevate automatically. Generate a dedicated, revocable key only after confirmation of sufficient role and secure storage. The Account Holder enters `ASC_KEY_ID`, `ASC_ISSUER_ID`, and `ASC_PRIVATE_KEY` directly into the protected environment, never via chat or Git. No secrets in artifacts, logs, or screenshots. Remove/revoke temporary signing access when no longer needed.
- [ ] Verify distribution signing and iOS provisioning; confirm App Store version matches marketing version and validate signed archive and exported IPA, bundle ID, marketing version and new unique build number. If the automatic route cannot provision without registered devices or suitable role, stop and evaluate manual signing rather than escalate.
- [ ] Upload validated build to App Store Connect only with authorization. Wait for processing and inspect validation warnings, including privacy manifest and export-compliance questions.

## 3. TestFlight and review
- [ ] Use an internal TestFlight group for Esin's iPad/iPhone. TestFlight has no Google-style 12-tester/14-day prerequisite; external testing may require beta review.
- [ ] Device test: launch; navigation; calendar/date boundaries; live content and images; original-language fallback; saving and clearing bookmarks; hidden-member filtering/unhiding; reports and email draft; support and privacy links; external sign-in and deletion links; connectivity failure and offline behavior; VoiceOver and large text; iPad orientation/layout.
- [ ] Test account deletion only using an explicitly authorized disposable source account; confirm database and media cleanup. Confirm moderation/report intake, actual filter and blocking behavior and timely response before submission; review Apple 1.2 and 5.1.1.
- [ ] Validate translated data scope, provider retention, source permissions and third-party data flows. Do not send reader personal information to test provider without approved basis; do not claim translational accuracy or no data collection.
- [ ] Finalize publisher privacy policy and accessible public privacy URL plus in-app link, privacy questions, legal contact, rights and attribution, age rating based on actual content, export compliance, app access and review notes. Confirm support retention. Approved bilingual privacy URL: https://tarihte-bugun-mobile-test.vercel.app/privacy.html; app store entry prepared. Confirm details and data declarations against final release.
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
