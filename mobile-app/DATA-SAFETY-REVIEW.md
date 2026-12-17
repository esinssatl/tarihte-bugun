# App Store privacy / Google Play Data safety — review worksheet
**Do not submit these answers yet.** Based on source review, not completed native traffic inspection or legal review. Verify the final signed build and all third-party processing before answering the actual forms. The brand is Tarihte Bugün; individual publisher selected on December 17, 2026, with legal identity pending verification.

| Data or activity | Current handling | Store disclosure review |
|---|---|---|
| Language, bookmarks, hidden reader ID/name | Stored locally in browser/WebView storage; saved and blocked-reader data removable in Settings | Local-only unless traffic inspection shows otherwise |
| Publication date, public editorial text, content/image requests | Direct retrieval from source GitHub Pages, Supabase, public data/image services; request metadata may be logged by hosting services | Review logs, IP-derived approximate location, diagnostics, and applicable identifier categories; do not claim no data collected |
| Approved reader name/title/body/photos | Public contributions displayed from source; mobile app links to source member panel and does not create separate credentials | Confirm user-content disclosures and account deletion for shared public records; verify external browser vs controlled WebView behaviors |
| Translation | Only explicitly marked editorial text and previews are included in automatic translation requests to Vercel then MyMemory; reader submissions, nicknames, captions and source links are excluded. Redis cache TTL 30 days, IP hash/minute rate counter TTL 120 sec, global request/budget counters TTL 48 h | Synthetic browser regression test added; full execution and native traffic inspection remain pending. Confirm MyMemory terms and actual retention, consent, and protection of any personal data in editorial text. Assess earlier, broader preview translation and any prior provider records. |
| Support and reports | User chooses to send via mail app; email, message, optional contribution identifier received by monitored Gmail inbox | Review contact info/user content/customer support disclosures; confirm support retention and deletion process |
| Authentication | External source member site manages sign-in and deletion; no independent account in mobile frontend | Verify in-store account creation/deletion questions; do not assume external links exempt app |
| Payment, advertising, analytics | No separate payment or ads SDK declared in current app package | Audit signed binary and hosts before declaring none; store payments would require separate review |
| Permissions | No runtime location, microphone, contact or camera request in the current mobile JS | Inspect generated Android merged manifest and iOS privacy/usage descriptions; source external web pages may separately request permissions |

### Publication gates
- Finalize publisher legal identity, international processing and jurisdiction-specific notices.
- Confirm provider terms/data handling and retention for each service; source account and contributions deletion requires actual authorized disposable-account verification.
- Review PRIVACY-DRAFT.md, proposed 90-day email retention and moderation resolution; do not claim a closed inbox report is auto-submitted or automatically removed.
- Verify all external links, support contacts and privacy URL are reachable and linked inside app. 
- Verify Apple privacy manifest(s), actual SDK use and all App Privacy disclosures; review Google collection, sharing, security, deletion and pseudonymous processing definitions. Do not mark user data as fully anonymized just because an IP hash is used.
- Use https://developer.apple.com/app-store/app-privacy-details/ and https://support.google.com/googleplay/android-developer/answer/10787469; public privacy URL: https://developer.apple.com/help/app-store-connect/reference/app-information/app-privacy/ and https://support.google.com/googleplay/android-developer/answer/10144311.
- MyMemory terms: https://mymemory.translated.net/terms-and-conditions . Redis provider privacy: https://upstash.com/trust/privacy . Vercel runtime log documentation: https://vercel.com/docs/logs/runtime . These are source links, not proof of full provider compliance or contractual terms.
