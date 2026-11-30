const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const moduleObject={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/lib/drops.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:moduleObject,exports:moduleObject.exports,require:()=>({}),Date,Intl});
const {dropState,dropPrice}=moduleObject.exports;
const start=Date.parse('2026-12-02T15:00:00Z'),end=start+86400000;
const drop={version:'v1',phase:'scheduled',startsAt:new Date(start).toISOString(),endsAt:new Date(end).toISOString(),serverTime:new Date(start-60000).toISOString(),receivedAt:start-60000};
test('Drop clock waits for server authorization at start and ends exactly at its deadline',()=>{
 assert.equal(dropState(drop,start-1).phase,'scheduled');assert.equal(dropState(drop,start).phase,'checking');
 const active={...drop,phase:'active',serverTime:new Date(start).toISOString(),receivedAt:start};
 assert.equal(dropState(active,start).phase,'active');assert.equal(dropState(active,end-1).remainingMs,1);assert.equal(dropState(active,end).phase,'ended');
 assert.equal(dropState({...active,endsAt:'invalid'},start).phase,'unavailable');assert.equal(dropState(null,start).phase,'none');
});
test('server time prevents an incorrectly configured phone clock from unlocking an early Drop',()=>{
 const received=start+86400000;const wrongDevice={...drop,receivedAt:received};assert.equal(dropState(wrongDevice,received).phase,'scheduled');assert.equal(dropState(wrongDevice,received).remainingMs,60000);assert.equal(dropState(wrongDevice,received+60000).phase,'checking');
});
test('prices use the same configured currency in all app languages',()=>{for(const language of ['es','en','pt']){const text=dropPrice(7000,'usd',language);assert.match(text,/70/);assert.doesNotMatch(text,/7,000|7\.000/);}});
