// Stage only the mobile paths of the mobile-pwa layout in a fresh local directory.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root=path.resolve(__dirname,"..");
if(!process.argv[2])throw Error("Pass the name of a new staging directory.");
const dest=path.resolve(process.argv[2]);
if(dest.startsWith(path.join(root,"www")+path.sep))throw Error("Keep staging outside www");
fs.mkdirSync(dest);
const paths=[];
for(const name of fs.readdirSync(path.join(root,"www")))paths.push(["www/"+name,"app/"+name]);
for(const name of ["privacy.html","support.html"])paths.push(["www/"+name,name]);
paths.push(["api/mobile-translate.js","api/mobile-translate.js"]);
for(const [from,to] of paths){
  const source=path.join(root,from), target=path.join(dest,to);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.copyFileSync(source,target,fs.constants.COPYFILE_EXCL);
  assert.ok(fs.readFileSync(source).equals(fs.readFileSync(target)),to);
}
console.log("Verified",paths.length,"mobile files. No remote writes.");
