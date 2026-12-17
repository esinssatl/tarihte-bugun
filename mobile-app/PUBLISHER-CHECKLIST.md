# Publisher setup / Mağaza yayıncı hesabı — REVIEW DRAFT

Updated December 16, 2026. No accounts or fees have been created or paid by this project.

## Confirmed by Esin
- Brand and desired developer account type: Tarihte Bugün, organization.
- Dedicated public support address: editor.todayinhistory@gmail.com. Esin will monitor support and content reports.
- The source newspaper owner granted permission for mobile distribution of text/images and submission of text for translation, as reported by Esin. Confirm third-party rights, license notices, permission scope for reader contributions, and the written publisher agreement separately.

## Organization enrollment gates
Both original developer-account setup and store upload require separate user authorization. Do not create an organization account if the organization is not a verified legal entity. Apple lists the legal entity as the seller, not merely a trademark; it requires legal authority, a D-U-N-S number, organization-domain email and a functional organization website. Google requires identity verification, a D-U-N-S number (exceptions apply), legal organization/payment profile and contact information. Public support Gmail is distinct from the organization-domain enrollment address Apple requires.
- Apple Developer Program: https://developer.apple.com/programs/enroll/ — US $99/year, regional pricing may differ.
- Apple enrollment details: https://developer.apple.com/help/account/membership/program-enrollment/
- D-U-N-S information: https://developer.apple.com/help/account/membership/D-U-N-S/
- Google Play Console: https://play.google.com/console/signup — US $25 one-time, regional conditions may differ.
- Google organization account information: https://support.google.com/googleplay/android-developer/answer/13628312
- If the publisher chooses personal accounts instead, Apple displays the personal legal name and new Google personal accounts must meet the closed-test requirement (12 continuously opted-in testers for 14 days) and device verification. https://support.google.com/googleplay/android-developer/answer/14151465

## Store record draft
- App name: Tarihte Bugün; localized English title candidate: Today in History (availability not yet checked).
- Package/bundle ID: com.esinssatl.tarihtebugun (unchanged).
- First release candidate: 1.0.0; increment unique build number for each store upload.
- Publisher display: Tarihte Bugün desired, subject to verified legal name and store acceptance.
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
