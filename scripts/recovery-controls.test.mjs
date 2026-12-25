import assert from "node:assert/strict";
import {test} from "node:test";
import {setImmediate as flush} from "node:timers/promises";
import {protectHistory,saveAttempt,sessionMonitor} from "../app/staff/recovery-controls.ts";

test("offline locks immediately, ignores late validation and requires fresh success",async()=>{
  const browser=Object.assign(new EventTarget(),{navigator:{onLine:true},setInterval(){},clearInterval(){}});
  const states=[],requests=[];
  const monitor=sessionMonitor(browser,signal=>new Promise((resolve,reject)=>{
    requests.push({resolve,reject,signal});
  }),state=>states.push(state));
  browser.dispatchEvent(new Event("focus"));
  browser.navigator.onLine=false;
  browser.dispatchEvent(new Event("offline"));
  assert.equal(states.at(-1),"failed");
  assert.ok(requests[0].signal.aborted);
  browser.navigator.onLine=true;
  browser.dispatchEvent(new Event("online"));
  requests[0].resolve();
  await flush();
  assert.equal(states.at(-1),"checking");
  requests[1].reject(Error("unreachable"));
  await flush();
  assert.equal(states.at(-1),"failed");
  assert.ok(!states.includes("ready"));
  const retry=monitor.check();
  requests[2].resolve();
  await retry;
  assert.equal(states.at(-1),"ready");
  monitor.stop();
  browser.dispatchEvent(new Event("focus"));
  assert.equal(requests.length,3);
});

for(const indexed of [true,false]){
  test("dirty Back supports Stay, then one Discard navigation "+(indexed?"with indices":"on legacy browsers"),()=>{
    const entry={index:2};
    const browser=Object.assign(new EventTarget(),{
      location:{href:"https://example.invalid/editor"},
      navigation:indexed?{currentEntry:entry}:undefined,
      history:{state:{editor:true},go(delta){
        entry.index+=delta;
        browser.dispatchEvent(new Event("popstate"));
      },pushState(state){
        assert.equal(state.editor,true);
        entry.index++;
      }}
    });
    const prompts=[],routes=[];
    const release=protectHistory(browser,discard=>prompts.push(discard));
    browser.addEventListener("popstate",()=>routes.push(entry.index));
    browser.history.go(-1);
    assert.equal(entry.index,2);
    assert.deepEqual(routes,[]);
    // Stay leaves the callback unused.
    browser.history.go(-1);
    assert.equal(prompts.length,2);
    prompts[1]();
    assert.deepEqual(routes,[1]);
    release();
    browser.history.go(1);
    assert.deepEqual(routes,[1,2]);
  });
}

test("delayed commit wins over a retry conflict only with its own receipt",async()=>{
  const conflict=async()=>{throw Error("409");};
  assert.equal(await saveAttempt().write(conflict),"409");
  const attempt=saveAttempt();
  assert.equal(await attempt.write(async()=>{throw Error("timeout");}),"check");
  assert.equal(attempt.receipt(false),"missing");
  assert.equal(await attempt.write(conflict),"check");
  assert.equal(attempt.receipt(true),"recover");
  assert.equal(attempt.receipt(false),"409");
});
