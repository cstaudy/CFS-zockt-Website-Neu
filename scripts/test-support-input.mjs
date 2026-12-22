import assert from "node:assert/strict";
import { mkdtemp, copyFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test, after } from "node:test";

// Run the actual support module with isolated dependency substitutes. No database or network.
const dir=await mkdtemp(join(tmpdir(),"support-input-"));
after(()=>rm(dir,{recursive:true,force:true}));
await writeFile(join(dir,"package.json"),'{"type":"module"}');
await copyFile(new URL("../src/support.js",import.meta.url),join(dir,"support.js"));
await writeFile(join(dir,"db.js"),`export const calls=[],responses=[];
export function getPool(){calls.push("pool");return {query:async(sql,params)=>{calls.push({sql,params});return responses.shift()??{rows:[{id:"12345678-1234-4234-8234-123456789abc"}]};}};}`);
await writeFile(join(dir,"projects.js"),'export async function requireAdmin(){throw new Error("unexpected admin call");}');
await writeFile(join(dir,"admin-elevation.js"),'export async function requireAdminMutation(){throw new Error("unexpected admin mutation");}');
const {createSupportReport}=await import(pathToFileURL(join(dir,"support.js")));
const {calls,responses}=await import(pathToFileURL(join(dir,"db.js")));
const valid={submission_id:"fixture-123",category:"technical",priority:"normal",contact_email:"",subject:"Login-Problem",message:"Die Anmeldung funktioniert nicht.",website:"",source_path:"/pages/support.html"};
async function reject(body,code="INVALID_SUPPORT_REPORT"){
  calls.length=0;
  assert.deepEqual(await createSupportReport(body),{error:code,status:400});
  assert.deepEqual(calls,[],"Invalid report must not obtain a database pool");
}

test("malformed bodies and field types are rejected before database access",async()=>{
  for(const body of [null,[],"text",42,{},...Object.keys(valid).map(key=>({...valid,[key]:{value:"x"}}))]) await reject(body);
});
test("form bounds reject short, oversized and invalid fields instead of truncating",async()=>{
  for(const change of [{subject:"ab"},{subject:"x".repeat(141)},{message:"x".repeat(19)},{message:"x".repeat(4001)},
    {category:"unknown"},{priority:"urgent"},{contact_email:"invalid"},{contact_email:"x".repeat(255)},
    {submission_id:"x".repeat(121)},{submission_id:"with spaces"},{source_path:"https://example.test/"},
    {source_path:"/"+"x".repeat(300)},{message:"Valid description\0with invalid NUL"}]) await reject({...valid,...change});
});
test("nonempty honeypot rejects the submission before storage",async()=>{
  for(const website of ["bot"," ","https://example.test"]) await reject({...valid,website});
});
test("recognized secret patterns in persisted fields are rejected without echoing them",async()=>{
  for(const message of ["password="+"x".repeat(16),"-----BEGIN PRIVATE KEY-----", "Authorization: Bearer "+"x".repeat(20),"ghp_"+"x".repeat(24)])
    await reject({...valid,message:"Problem with this value: "+message},"SUPPORT_SECRET_DETECTED");
  await reject({...valid,subject:"api_key="+"x".repeat(16)},"SUPPORT_SECRET_DETECTED");
  await reject({...valid,source_path:"/pages/support.html#access_token="+"x".repeat(16)},"SUPPORT_SECRET_DETECTED");
});
test("valid reports retain parameterized storage, normalization and confirmation",async()=>{
  calls.length=0;
  const result=await createSupportReport({...valid,subject:"  Login-Problem  ",contact_email:" user@example.test ",message:"  Erste Zeile\nZweite Zeile der Meldung.  "});
  assert.equal(result.ok,true);
  assert.equal(result.reference,"12345678-1234-4234-8234-123456789abc");
  assert.equal(calls.length,2);
  assert.match(calls[1].sql,/values\(\$1,\$2,\$3,\$4,\$5,\$6,\$7\)/);
  assert.deepEqual(calls[1].params,["fixture-123","technical","normal","user@example.test","Login-Problem","Erste Zeile\nZweite Zeile der Meldung.","/pages/support.html"]);
});
test("optional legacy fields remain optional and URL queries/fragments are not stored",async()=>{
  calls.length=0;
  assert.equal((await createSupportReport({subject:"abc",message:"x".repeat(20),source_path:"/pages/support.html?view=1#support-report"})).ok,true);
  assert.deepEqual(calls[1].params,[null,"technical","normal",null,"abc","x".repeat(20),"/pages/support.html"]);
});
test("exact form limits remain accepted",async()=>{
  calls.length=0;
  assert.equal((await createSupportReport({...valid,subject:"x".repeat(140),message:"x".repeat(4000),submission_id:"x".repeat(120)})).ok,true);
  assert.equal(calls[1].params[4].length,140);
  assert.equal(calls[1].params[5].length,4000);
});

test("same submission and normalized content can recover the original reference without updating the ticket",async()=>{
  calls.length=0;responses.push({rows:[]},{rows:[{id:"original-id"}]});
  try{
    const result=await createSupportReport({...valid,subject:"  Login-Problem  ",source_path:"/pages/support.html#support-report"});
    assert.equal(result.ok,true);
    assert.equal(result.reference,"original-id");
    assert.equal(calls.length,3);
    assert.match(calls[1].sql,/on conflict\(submission_id\) do nothing returning id/);
    assert.doesNotMatch(calls[1].sql,/\bupdate\b/i);
    assert.match(calls[2].sql,/^select id from support_reports where submission_id=\$1/);
    for(const [index,field] of ["category","priority","contact_email","subject","message","source_path"].entries()){
      assert.ok(calls[2].sql.includes(`${field} is not distinct from $${index+2}`),field);
    }
    assert.deepEqual(calls[2].params,calls[1].params);
  }finally{responses.length=0;}
});
test("conflict with unmatched content returns no reference or success",async()=>{
  calls.length=0;responses.push({rows:[]},{rows:[]});
  try{
    const result=await createSupportReport({...valid,message:"Eine andere Beschreibung des Problems."});
    assert.deepEqual(result,{error:"SUPPORT_SUBMISSION_CONFLICT",status:409});
    assert.equal(calls.length,3);
    assert.equal(calls[2].params[5],"Eine andere Beschreibung des Problems.");
  }finally{responses.length=0;}
});
test("an unexpected empty insert without a submission ID fails without lookup",async()=>{
  calls.length=0;responses.push({rows:[]});
  try{
    await assert.rejects(createSupportReport({...valid,submission_id:""}),/SUPPORT_STORAGE_CONFIRMATION_INVALID/);
    assert.equal(calls.length,2);
  }finally{responses.length=0;}
});
