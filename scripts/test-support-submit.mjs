import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const source=readFileSync(new URL("../assets/js/support.js",import.meta.url),"utf8");
const reference="12345678-1234-4234-8234-123456789abc";
const success=()=>({ok:true,json:async()=>({ok:true,reference,message:"Deine Meldung wurde privat gespeichert."})});
function fixture(replies,hash=""){
  const fields={subject:"Login-Problem",message:"Die Anmeldung funktioniert nicht.",category:"account",priority:"normal"};
  const requests=[],classes=new Set();
  let listener,resetCount=0,id=0;
  const button={disabled:false};
  const status={textContent:"",classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name)}};
  const form={querySelector:s=>s.includes("submit")?button:status,reportValidity:()=>true,
    addEventListener:(name,fn)=>{assert.equal(name,"submit");listener=fn;},reset:()=>{resetCount++;}};
  runInNewContext(source,{document:{querySelector:()=>form},crypto:{randomUUID:()=>`id-${++id}`},
    FormData:class{get(name){return fields[name]??null;}},location:{pathname:"/pages/support.html",hash},
    fetch:async(url,options)=>{requests.push({url,body:JSON.parse(options.body)});return replies.shift()();}});
  return {fields,requests,button,status,classes,get resetCount(){return resetCount;},
    send:()=>listener({preventDefault(){}})};
}

test("malformed or unconfirmed success keeps report and submission ID",async()=>{
  for(const payload of [{},{ok:false,reference},{ok:true},{ok:true,reference:"   "},{ok:true,reference:123},null]){
    const f=fixture([()=>({ok:true,json:async()=>payload}),success]);
    await f.send();
    assert.equal(f.resetCount,0,JSON.stringify(payload));
    assert.ok(f.classes.has("bad"));
    assert.equal(f.button.disabled,false);
    await f.send();
    assert.equal(f.requests[0].body.submission_id,f.requests[1].body.submission_id);
    assert.equal(f.resetCount,1);
  }
});
test("non-JSON response does not imply saved",async()=>{
  const f=fixture([()=>({ok:true,json:async()=>{throw new SyntaxError("HTML");}})]);
  await f.send();
  assert.equal(f.resetCount,0);
  assert.ok(f.classes.has("bad"));
});
test("parallel submit event is ignored until request settles",async()=>{
  let resolve;
  const f=fixture([()=>new Promise(r=>{resolve=r;}),success]);
  const first=f.send();
  assert.equal(f.button.disabled,true);
  await f.send();
  assert.equal(f.requests.length,1);
  assert.equal(f.button.disabled,true);
  resolve(success());await first;
  assert.equal(f.resetCount,1);
  assert.equal(f.button.disabled,false);
});
test("confirmed response resets form and rotates submission ID",async()=>{
  const f=fixture([success,success]);
  await f.send();
  assert.equal(f.resetCount,1);
  assert.match(f.status.textContent,/Referenz: 12345678/);
  assert.ok(f.classes.has("ok"));
  await f.send();
  assert.notEqual(f.requests[0].body.submission_id,f.requests[1].body.submission_id);
  assert.equal(f.resetCount,2);
});
test("HTTP and network errors preserve retry ID",async()=>{
  const f=fixture([()=>({ok:false,json:async()=>({error:"UNAVAILABLE"})}),()=>{throw new Error("offline");},success]);
  await f.send();await f.send();
  assert.equal(f.resetCount,0);
  assert.ok(f.classes.has("bad"));
  await f.send();
  assert.equal(new Set(f.requests.map(r=>r.body.submission_id)).size,1);
  assert.equal(f.resetCount,1);
});
test("existing secret warning still blocks a request",async()=>{
  const f=fixture([]);
  f.fields.message="password="+"x".repeat(16);
  await f.send();
  assert.equal(f.requests.length,0);
  assert.ok(f.classes.has("bad"));
});

test("server validation errors explain how to correct the report without clearing it",async()=>{
  const f=fixture([()=>({ok:false,json:async()=>({error:"INVALID_SUPPORT_REPORT"})}),()=>({ok:false,json:async()=>({error:"SUPPORT_SECRET_DETECTED"})}),success]);
  await f.send();
  assert.match(f.status.textContent,/Thema.*Beschreibung/);
  assert.ok(f.classes.has("bad"));
  await f.send();
  assert.match(f.status.textContent,/Passwörter oder Tokens/);
  assert.equal(f.resetCount,0);
  await f.send();
  assert.equal(new Set(f.requests.map(r=>r.body.submission_id)).size,1);
  assert.equal(f.resetCount,1);
});
test("source metadata contains only the page path",async()=>{
  const f=fixture([success],"#private-fragment");
  await f.send();
  assert.equal(f.requests[0].body.source_path,"/pages/support.html");
});

test("rate limit and limiter outage retain fields and retry ID with clear guidance",async()=>{
  const f=fixture([()=>({ok:false,status:429,json:async()=>({error:"RATE_LIMITED"})}),()=>({ok:false,status:503,json:async()=>({error:"SUPPORT_RATE_LIMIT_UNAVAILABLE"})}),success]);
  await f.send();
  assert.match(f.status.textContent,/Zu viele.*später/);
  assert.ok(f.classes.has("bad"));
  await f.send();
  assert.match(f.status.textContent,/vorübergehend nicht verfügbar/);
  assert.equal(f.resetCount,0);
  await f.send();
  assert.equal(new Set(f.requests.map(r=>r.body.submission_id)).size,1);
  assert.equal(f.resetCount,1);
});

test("content conflict retains fields and rotates ID only for a later explicit submission",async()=>{
  const f=fixture([()=>({ok:false,status:409,json:async()=>({error:"SUPPORT_SUBMISSION_CONFLICT"})}),success]);
  await f.send();
  assert.match(f.status.textContent,/bereits gespeichert.*erneut/i);
  assert.ok(f.classes.has("bad"));
  assert.equal(f.resetCount,0);
  assert.equal(f.requests.length,1);
  await f.send();
  assert.notEqual(f.requests[0].body.submission_id,f.requests[1].body.submission_id);
  assert.equal(f.resetCount,1);
});
test("edits made during an in-flight request are not erased by its confirmation",async()=>{
  let resolve;
  const f=fixture([()=>new Promise(r=>{resolve=r;}),success]);
  const first=f.send();
  f.fields.message="Ergänzung während der Übermittlung.";
  resolve(success());await first;
  assert.equal(f.resetCount,0);
  assert.match(f.status.textContent,/Änderungen.*nicht gesendet/);
  await f.send();
  assert.equal(f.requests[1].body.message,"Ergänzung während der Übermittlung.");
  assert.notEqual(f.requests[0].body.submission_id,f.requests[1].body.submission_id);
  assert.equal(f.resetCount,1);
});
