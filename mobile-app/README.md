# Tarihte Bugün mobile

Node 22, Java 21, Android SDK and Xcode are required for local native builds.

Run `npm install`, `npx cap add android`, `npx cap add ios`, then `npx cap sync`. Open the native projects with `npm run android` or `npm run ios`.

Release gate: verify source edition parity, production API URL and CORS, privacy disclosures, content rights, icons, accessibility, signing and device tests. Do not submit unsigned builds.

## Shared web/native release procedure
Use `mobile-app/www` as the canonical frontend for future releases. Deploy the same frontend files to Vercel together with the server-side translation endpoint. Do not copy HTML back from rendered Vercel previews: injected feedback scripts can break inline application code. Native builds use the configured remote translation endpoint; web uses the relative API route. Verify both against the same source newspaper date before promoting a preview. Never include server credentials in frontend files.
