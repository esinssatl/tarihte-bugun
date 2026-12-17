# Publisher setup / Mağaza yayıncı hesabı — REVIEW DRAFT

Updated December 17, 2026. Apple-first release is the current plan. Esin completed the account enrollment steps herself; this project has not accepted agreements, paid fees, created signing credentials, or uploaded anything.

## Confirmed by Esin
- Brand: Tarihte Bugün. Esin confirmed on December 17 that no company exists and chose personal/individual developer accounts for the first release. Future conversion to organization is optional.
- Dedicated public support address: editor.todayinhistory@gmail.com. Esin will monitor support and content reports.
- The source newspaper owner granted permission for mobile distribution of text/images and submission of text for translation, as reported by Esin. Confirm third-party rights, license notices, permission scope for reader contributions, and the written publisher agreement separately.

## Personal enrollment gates — current plan
- Apple Developer Program: https://developer.apple.com/programs/enroll/ — individual membership, $99/year. Apple lists the verified individual's legal name as seller; app name remains Tarihte Bugün / Today in History.
- Google Play Console: https://play.google.com/console/signup — personal account, $25 one-time. Public developer name chosen in Play Console: ESDevelops, but verified personal legal name, country, and developer email also appear publicly; full address appears when monetizing through Google Play. Regional trader disclosures can apply.
- Google requires identity and physical Android device verification plus at least 12 testers opted into a closed test continuously for 14 days before applying for production access. https://support.google.com/googleplay/android-developer/answer/14151465 and https://support.google.com/googleplay/android-developer/answer/14316361
- Identity disclosure and contact requirements: https://support.google.com/googleplay/android-developer/answer/13628312
- Do not enroll, accept agreements, purchase membership, or submit an app without explicit authorization. Esin must enter legal identity and verify accounts directly through official portals. The app brand and identifier are unchanged.

## Optional future conversion to organization
If a registered legal entity is created, consider converting the existing accounts, subject to platform verification and rules. Apple requires founder/cofounder status, D-U-N-S number and possibly business documentation. Google requires verified individual account, official verified organization website, organization payments profile and additional identity details.
- Apple: https://developer.apple.com/help/account/membership/updating-your-account-information/
- Google: https://support.google.com/googleplay/android-developer/answer/16260648
Do not assume approval or transfer is automatic. No company registration or account conversion has been initiated.

## Store record draft
- App name: Tarihte Bugün; localized English title candidate: Today in History (availability not yet checked).
- Package/bundle ID: com.esinssatl.tarihtebugun (unchanged).
- First release candidate: 1.0.0; increment unique build number for each store upload.
- Publisher display: Apple — verified personal legal name; Google — ESDevelops, with verified legal name and required contact disclosures. No company is represented.
- Support: https://tarihte-bugun-mobile-test.vercel.app/support.html
- Account deletion: https://4mevsimsarkilar-star.github.io/tarihte-bugun/uye-paneli.html#close-member-account (actual deletion/cleanup remains unverified).
- Public privacy URL: pending approval and deployment. Google needs an accessible web page and in-app link; Apple needs the public URL and accurate privacy declarations.
- Category: to confirm as history/reference or News & Magazine according to actual content and description, not to avoid policy. If News & Magazine, prepare content-source/editorial disclosures and self-declaration. https://support.google.com/googleplay/android-developer/answer/9935326/news

## Before the first store upload
1. Confirm legal publisher and verified account details. Do not share passwords, OTP codes, signing private keys or identity documents in chat. Enroll and accept terms directly through official account portals.
2. Finalize privacy policy, provider terms and retention, rights/attribution, moderation and actual account deletion verification.
3. Run device acceptance tests with current 1.0.0 SDK builds and final screenshots. Confirm age-rating, data safety, privacy disclosures, app access instructions and country availability.
4. Generate/store upload key and enroll in Play App Signing; sign iOS archive with Apple-issued credentials/provisioning. Keep signing secrets in controlled storage, not source code. Test distribution through appropriate store test channels before public release.
5. Review store metadata and obtain explicit go-ahead before any submission.

## Enrollment status and release sequence (December 17, 2026)
- iOS/iPadOS first, Android deferred at Esin's request. Apple Developer app showed Enrollment Pending after Esin's individual enrollment. Wait for Apple to confirm active membership; then use the same Apple Account in App Store Connect.
- Google Play personal developer account ESDevelops created by Esin; uploaded identity documents pending Google review, phone verification blocked until prerequisite checks complete, physical Android verification outstanding. Trader was selected during setup; confirm final saved declaration separately. No Android device currently available. Android release waits for these steps and closed testing.
- ESDevelops is the Play developer display name, not a registered company. App name remains Tarihte Bugün. No personal addresses, phone numbers, credentials, identity documents or account IDs are recorded in the repository.
- Follow APPLE-RELEASE-PLAN.md for the next Apple steps. Public release, paid apps, subscriptions and ads are not enabled.
