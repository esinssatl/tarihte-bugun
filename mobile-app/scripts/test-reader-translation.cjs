const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=['translation.js','readers.js'].map(f=>fs.readFileSync(path.join(__dirname,'../www',f),'utf8')).join('\n');
function setup(platform='ios', native=true){
  const requests=[], calls=[];
  const plugin={
    translate:async ({texts})=>{calls.push([...texts]);return {translations:texts.map(v=>'EN '+v)}},
    cancel:async()=>({})
  };
  const context=vm.createContext({Map,Set,WeakMap,TextEncoder,window:{Capacitor:{
    isNativePlatform:()=>native,getPlatform:()=>platform,isPluginAvailable:()=>true,Plugins:{ReaderTranslation:plugin}
  }}, en:true,fetch:(...args)=>{requests.push(args);throw Error('network prohibited')}});
  vm.runInContext(source,context);
  return {context,requests,calls,plugin};
}
test('only an iOS native plugin is eligible, no web or Android cloud fallback',()=>{
  for(const [platform,native,expected] of [['ios',true,true],['ios',false,false],['android',true,false],['web',false,false]]){
    const {context,requests}=setup(platform,native);
    assert.equal(vm.runInContext('!!readerBridge()',context),expected);
    assert.equal(requests.length,0);
  }
});
test('member translation preserves paragraphs, batches long Turkish text and never fetches',async()=>{
  const {context,requests,calls}=setup();
  const original='Bir okurun öyküsü.\n\n'+('Uzun bir Türkçe hikâye. '.repeat(950))+'\nSon.';
  context.input=original;
  const result=await vm.runInContext('translateReaderSource(input,readerBridge(),readerTranslation.epoch)',context);
  assert.ok(result.startsWith('EN Bir okurun öyküsü.\n\n'));
  assert.ok(result.endsWith('\nEN Son.'));
  assert.ok(calls.length>1);
  assert.ok(calls.every(batch=>batch.length<=12&&batch.every(t=>Buffer.byteLength(t,'utf8')<=3200)));
  assert.equal(requests.length,0);
});
test('rejects incomplete native output without contacting MyMemory',async()=>{
  const {context,requests,plugin}=setup();
  plugin.translate=async()=>({translations:[]});
  await assert.rejects(vm.runInContext("translateReaderSource('Türkçe öykü',readerBridge(),0)",context),/Incomplete/);
  assert.equal(requests.length,0);
});
test('switching away from English prevents translation of further member fields',async()=>{
  const {context,calls,requests}=setup();
  context.en=false;
  await assert.rejects(vm.runInContext("translateReaderSource('Türkçe öykü',readerBridge(),0)",context),/Stopped/);
  assert.equal(calls.length,0);assert.equal(requests.length,0);
});
