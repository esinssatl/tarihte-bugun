# Shared account deletion — pre-release verification

**Do not run this procedure on Esin's, the publisher's, or any existing reader's account.** Use a publisher-approved disposable test member and synthetic contributions only. The mobile app links to the original site's authenticated member panel; it never calls the destructive endpoint itself.

## Preparation

- Confirm the source deployment includes `supabase/functions/member-account-delete/index.ts` and the migration `supabase/migrations/20261216210000_member_submissions_delete_with_account.sql`.
- Confirm the actual database foreign keys for reader submissions, profiles, member visuals and roles, and any other account-associated data. Confirm the source publisher's applicable retention obligations and cleanup process.
- Use a separate test email controlled by the publisher. Do not use a real reader's identity or submit existing private information.
- Register the disposable reader through the usual website, confirm its email, and sign in. Confirm the account is not an administrator. Record its synthetic account ID and test content IDs in a private test log.
- Create synthetic text and photo submissions, including pending and approved samples where permitted; create a test avatar if supported.

## Native and desktop path

1. On a device build, open Settings → Account deletion → Open account deletion page. Verify the original newspaper's member panel opens (authentication is required). Also verify the same web link while signed out and outside the app.
2. Cancel the source website's initial confirmation; verify the disposable account and its records still exist.
3. Begin again and cancel or enter a wrong confirmation phrase. Verify the account and records remain unchanged.
4. On the approved disposable account only, confirm by typing KAPAT exactly as the website requests.
5. Verify the user is signed out and cannot log in with the deleted account. Verify the account is no longer listed in the source system.
6. With authorized admin access verify the test profile, text contributions, visual records, roles and related data are actually removed, and associated storage objects are cleaned. Verify the public feed no longer returns approved test contributions. Retention exceptions must be justified and documented.
7. If the source reports a file-cleanup warning or any data remains, record the failure, clean up the disposable files using the publisher's authorized process, and fix/retest the source before release.
8. Verify the app's separate device-only data-clear button removes saved items and the hidden-member list without affecting the source account. Language preference is retained.

## Acceptance record

| Check | Result |
| --- | --- |
| Android/native direct-link navigation | Pending |
| iOS/native direct-link navigation | Pending |
| External link while signed out | Pending |
| Cancel confirmation preserves account and contributions | Pending |
| Authorized disposable account deleted and sign-in rejected | Pending |
| All associated database/test storage data verified | Pending |
| Public feed and cache behavior verified | Pending |
| Publisher confirmed retention and privacy statement | Pending |

The source page and function source code have been inspected, and the publicly accessible HTML/JS and a CORS preflight responded successfully. No real account or content has been deleted by the mobile app development work. Do not mark a test passed on the basis of source code or HTTP reachability alone.
