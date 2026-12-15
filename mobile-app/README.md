# Tarihte Bugün mobile

Node 22, Java 21, Android SDK and Xcode are required for local native builds.

Run `npm install`, `npx cap add android`, `npx cap add ios`, then `npx cap sync`. Open the native projects with `npm run android` or `npm run ios`.

Release gate: verify source edition parity, production API URL and CORS, privacy disclosures, content rights, icons, accessibility, signing and device tests. Do not submit unsigned builds.
