# Review remediation — candidate, not submitted

Apple's December 21, 2026 notice cites 5.6 and apparently hidden functionality, without identifying a screen, device or feature. Build 200301 traces to commit a944ee3fbb9734c6b1f96dd228db2a5ba546d34a, manual workflow run 50427638383 (run 3, attempt 1). This branch is based on the existing v1.1 regression candidate, not on the submitted binary. These are risk-reduction corrections, not a verified explanation of Apple's detection.

## Source findings and corrections

- The submitted build targets iOS 15 but calls AbortSignal.timeout() for the database and several content feeds. That API is unavailable on iOS 15 WebKit (supported starting iOS 16), so every affected fetch can fail before reaching the network on supported older devices. The existing regression candidate replaces this with AbortController and setTimeout. Verify this path on an older device where available; Apple did not identify the review OS.
- The shipped English translation prompt depended on a stored user decision. This was optional consent, not reviewer detection. The existing regression branch uses automatic editorial translation on selecting English, with a visible failure/fallback indicator, and avoids sending reader submissions for translation. Keep both languages accessible to all users.
- In the submitted source, the reader/community area depends on the completion of a multi-service edition request. A slow, unavailable or incompatible service can leave membership/reader features missing on first launch. Always display the reader areas, their explicit external links, and loading/unavailable states, including when no records are returned.
- The administration link leads to a separate, account-restricted website. It is not a hidden native admin console. Retain the authorized link but label it clearly as an external website, distinguish sign-in and registration, submissions, profile and deletion, and state that reading requires no account. Keep the stock Capacitor external navigation policy explicit and avoid a second WebView navigation on native link clicks. Neither branch loads a remote app frontend through server.url.
- Add a return-to-app link to the bundled privacy page, which otherwise can strand users in a native WebView. The existing support page already includes a return link.
- No new payment, account, tracking, reviewer-only feature or remote executable functionality is introduced. Source data is fetched as data, escaped for rendering, and filtered; no changes to original newspaper services.
- The store description and review notes must describe all app and external website routes.

## Draft App Review notes — check against final signed build before use

Today in History (Tarihte Bugün) is a bilingual historical reference newspaper. No sign-in is required to read, browse, change languages, save items or use any in-app feature. Published articles and approved reader contributions are fetched from the source newspaper and public reference services. Content varies by date and network availability, not by reviewer identity. A slow or unavailable source now leaves the section and its links visible with a loading or retry message.

To exercise all in-app features:
1. Launch the app; Home shows the daily edition, countdown to special days and sixteen content sections. Choose Calendar and select another date. Explore scrolls to cultural sections on Home.
2. Open an article, save it, then open Saved. Use the language toggle at the top to switch between Turkish and English. Public editorial text is translated automatically where available, with source-language fallback. Approved reader contributions remain in their original language.
3. Scroll down Home to Reader Contributions and Through the Lens. Open Readers' Corner from Explore; group stories by author or category, expand a long story, hide a member and use Report to open a user-controlled email draft. Settings shows hidden members and lets users restore them.
4. Open Settings to view the translation explanation, membership/profile links, separate original-newspaper administration link, account deletion, device data, privacy and support. All membership, contribution submission, account deletion and restricted administration links open the original newspaper website; there is no administrative console or separate account system in the mobile app. The original website may be in Turkish and require its own credentials. Do not supply real administrator credentials. If Apple needs to inspect restricted website features, arrange a legitimate test account and coordinate access with the source owner.
5. Open the privacy policy or support page and return to the app. Clear saved device data from Settings if desired. Network interruptions should produce loading/unavailable messages, not a different feature set.

## Release gates

- Verify all 16 sections, links and UI in Turkish and English on a fresh iPhone and iPad install. Test slow/offline conditions, actual external browser handoff, account/deletion landing pages, privacy/support return links and successful translation.
- Verify native signed artifact against this commit, store metadata/screenshots and privacy disclosures. Use real screenshots from the exact candidate; do not present fixtures as live content.
- Source audit cannot determine Apple's internal finding. Do not blindly resubmit or imply Apple approved the changes. Request owner approval before uploading a new signed build or changing production; preserve build 200301, production and the original website.

## December 31 source parity
- Read-only synchronization with source revision 89764094761c6bb9ffd634ad99ffb4ef8a7fedfc: historical month/day and published unsuppressed daily records; visible empty/unavailable states. No new publishing or administration capability.
- Gregorian, Hijri and Rumi calendars change display only; the selected Gregorian ISO date still scopes public content requests. Calendar preference stays on-device.
- Visible edition/article sharing and clearly labelled external prayer time, music, archive and editorial links; all handoffs are user-initiated.
- Distribution signing: previous export timed out and reported missing provisioning profiles. Bounded export retry preserves approval and signing verification; successful export/upload still must be validated.
