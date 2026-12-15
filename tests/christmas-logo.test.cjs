const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(path,require,extra={}){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,{module,exports:module.exports,require,Date,...extra});return module.exports;}
const season=load('src/lib/christmasLogo.ts',()=>{});
test('Christmas branding ends at midnight January 2 in New York and does not return next year',()=>{
 for(const [date,expected] of [['2026-11-30T23:59:59-05:00',false],['2026-12-01T00:00:00-05:00',true],['2026-12-31T23:59:59.999-05:00',true],['2027-01-01T00:00:00-05:00',true],['2027-01-01T23:59:59.999-05:00',true],['2027-01-02T00:00:00-05:00',false],['2027-12-15T12:00:00-05:00',false]])assert.equal(season.christmasLogoActive(Date.parse(date)),expected,date);
 assert.equal(season.christmasLogoActive(Date.parse('2027-01-02T01:00:00-03:00')),true,'A traveler in Chile follows the NY season boundary');
 assert.equal(season.nextChristmasLogoCheck(season.CHRISTMAS_LOGO_END-25),25);
 assert.equal(season.nextChristmasLogoCheck(season.CHRISTMAS_LOGO_END),3600000);
});
test('an open app removes the hat at expiry, checks again on resume, and cleans up timers',()=>{
 let now=season.CHRISTMAS_LOGO_END-25,active,listener,timer,removed=false;
 const FakeDate=class extends Date{static now(){return now;}};
 const data=load('src/lib/christmasLogo.ts',()=>{},{Date:FakeDate});
 let cleanup;
 const React={useState:init=>{active=init();return[active,value=>{active=value;}];},useEffect:fn=>{cleanup=fn();}};
 const hook=load('src/hooks/useChristmasLogo.ts',name=>name==='react'?React:name==='react-native'?{AppState:{addEventListener:(_,fn)=>{listener=fn;return{remove(){removed=true;}};}}}:data,{Date:FakeDate,setTimeout:(fn,ms)=>{timer={fn,ms};return timer;},clearTimeout:()=>{timer=null;}});
 assert.equal(hook.useChristmasLogo(),true);assert.equal(timer.ms,25);
 now=season.CHRISTMAS_LOGO_END;timer.fn();assert.equal(active,false);
 now=season.CHRISTMAS_LOGO_END-10;listener('active');assert.equal(active,true);
 now=season.CHRISTMAS_LOGO_END+1;listener('active');assert.equal(active,false);
 cleanup();assert.equal(timer,null);assert.equal(removed,true);
});
