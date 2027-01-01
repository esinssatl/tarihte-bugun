// The native project is generated via cap add; register our local plugin without
// depending on unstable Xcode project UUIDs. Fail closed on template changes.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function installReaderTranslation(root) {
  const app = path.join(root, 'ios/App/App');
  const delegate = path.join(app, 'AppDelegate.swift');
  const storyboard = path.join(app, 'Base.lproj/Main.storyboard');
  const original = fs.readFileSync(delegate, 'utf8');
  const story = fs.readFileSync(storyboard, 'utf8');
  const swift = fs.readFileSync(path.join(root, 'native/ios/ReaderTranslation.swift'), 'utf8');
  const pattern = /customClass="CAPBridgeViewController"\s+customModule="Capacitor"(?:\s+customModuleProvider="target")?/g;
  const matches = [...story.matchAll(pattern)];
  const replacement = 'customClass="TBReaderViewController" customModule="App" customModuleProvider="target"';
  const marker = '// BEGIN TARIHTE BUGUN READER TRANSLATION';
  // Idempotent during a repeated configure step; reject inconsistent changes.
  if (original.includes(marker)) {
    assert.ok(story.includes(replacement) && matches.length === 0, 'Inconsistent reader translation installation');
    return;
  }
  assert.equal(matches.length, 1, 'Expected one Capacitor storyboard bridge class');
  assert.ok(original.includes('class AppDelegate:'), 'Unexpected generated app delegate');
  const output = original + '\n' + marker + '\n' + swift + '\n';
  fs.writeFileSync(delegate, output);
  fs.writeFileSync(storyboard, story.replace(pattern, replacement));
}
module.exports = { installReaderTranslation };
