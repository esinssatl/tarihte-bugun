// The generated native projects are not checked in; apply and validate release metadata after cap add.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const pkg = require(path.join(root, "package.json"));
const config = require(path.join(root, "capacitor.config.json"));
const version = pkg.version;
const build = process.env.RELEASE_BUILD_NUMBER || "1";
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error("Invalid marketing version");
if (!/^[1-9]\d{0,8}$/.test(build)) throw Error("Invalid build number");
if (!/^([a-z][a-z0-9]*\.)+[a-z][a-z0-9]*$/.test(config.appId)) throw Error("Invalid app identifier");
function read(file) { return fs.readFileSync(path.join(root, file), "utf8"); }
function write(file, value) { fs.writeFileSync(path.join(root,file),value); }
function replaceRequired(text, pattern, replacement, expected, label) {
  const matches = [...text.matchAll(pattern)];
  if (matches.length !== expected) throw Error("Unexpected generated template: " + label);
  return text.replace(pattern, replacement);
}
const platform = process.argv[2];
if (platform === "android") {
  const variables = read("android/variables.gradle");
  if (!/\btargetSdkVersion\s*=\s*36\b/.test(variables) || !/\bcompileSdkVersion\s*=\s*36\b/.test(variables)) throw Error("Android SDK 36 template required");
  const file = "android/app/build.gradle";
  let gradle = read(file);
  if (!gradle.includes('applicationId "' + config.appId + '"')) throw Error("Android package identifier mismatch");
  gradle = replaceRequired(gradle, /\bversionCode\s+\d+/g, "versionCode " + build, 1, "versionCode");
  gradle = replaceRequired(gradle, /\bversionName\s+"[^"]+"/g, 'versionName "' + version + '"', 1, "versionName");
  write(file, gradle);
} else if (platform === "ios") {
  const file = "ios/App/App.xcodeproj/project.pbxproj";
  let project = read(file);
  if (!project.includes("PRODUCT_BUNDLE_IDENTIFIER = " + config.appId + ";")) throw Error("iOS bundle identifier mismatch");
  if (!/IPHONEOS_DEPLOYMENT_TARGET\s*=\s*15\.0\s*;/.test(project)) throw Error("iOS 15 deployment target template required");
  project = replaceRequired(project, /CURRENT_PROJECT_VERSION\s*=\s*[^;]+;/g, "CURRENT_PROJECT_VERSION = " + build + ";", 2, "CURRENT_PROJECT_VERSION");
  project = replaceRequired(project, /MARKETING_VERSION\s*=\s*[^;]+;/g, "MARKETING_VERSION = " + version + ";", 2, "MARKETING_VERSION");
  write(file, project);
  require("./install-reader-translation.cjs").installReaderTranslation(root);
} else {
  throw Error("Usage: node scripts/configure-native-release.cjs android|ios");
}
console.log(platform + ": " + config.appId + " " + version + " (build " + build + ")");
