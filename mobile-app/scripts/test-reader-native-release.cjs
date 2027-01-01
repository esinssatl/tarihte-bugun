const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {installReaderTranslation} = require('./install-reader-translation.cjs');
function fixture(t,story) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'reader-native-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const target=path.join(dir,'ios/App/App');
  fs.mkdirSync(path.join(target,'Base.lproj'),{recursive:true});
  fs.mkdirSync(path.join(dir,'native/ios'),{recursive:true});
  fs.copyFileSync(path.join(__dirname,'../native/ios/ReaderTranslation.swift'),path.join(dir,'native/ios/ReaderTranslation.swift'));
  fs.writeFileSync(path.join(target,'AppDelegate.swift'),'import UIKit\nimport Capacitor\nclass AppDelegate: UIResponder {}\n');
  fs.writeFileSync(path.join(target,'Base.lproj/Main.storyboard'),story);
  return {dir,target};
}
test('installs the local native plugin exactly once and preserves app delegate',t=>{
  const {dir,target}=fixture(t,'<viewController customClass="CAPBridgeViewController" customModule="Capacitor" sceneMemberID="viewController" />');
  installReaderTranslation(dir); installReaderTranslation(dir);
  const source=fs.readFileSync(path.join(target,'AppDelegate.swift'),'utf8');
  assert.match(source,/class AppDelegate: UIResponder/);
  assert.equal(source.split('BEGIN TARIHTE BUGUN READER TRANSLATION').length,2);
  assert.match(source,/registerPluginInstance\(ReaderTranslationPlugin\(\)\)/);
  assert.match(source,/TranslationSession\(installedSource:/);
  assert.doesNotMatch(source,/URLSession\s*[.(]|https?:\/\//);
  const storyboard=fs.readFileSync(path.join(target,'Base.lproj/Main.storyboard'),'utf8');
  assert.match(storyboard,/customClass="TBReaderViewController" customModule="App" customModuleProvider="target"/);
});
test('fails closed when a generated storyboard has changed',t=>{
  const {dir,target}=fixture(t,'<viewController customClass="Unexpected" />');
  assert.throws(()=>installReaderTranslation(dir),/Expected one Capacitor storyboard/);
  assert.doesNotMatch(fs.readFileSync(path.join(target,'AppDelegate.swift'),'utf8'),/BEGIN TARIHTE BUGUN/);
});
