import assert from "node:assert/strict";
import { mkdtemp, copyFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test, after, beforeEach } from "node:test";

// Exercise the real support module against isolated authorization and DB substitutes.
const dir=await mkdtemp(join(tmpdir(),"support-admin-"));
after(()=>rm(dir,{recursive:true,force:true}));
await writeFile(join(dir,"package.json"),'{"type":"module"}');
await copyFile(new URL("../src/support.js",import.meta.url),join(dir,"support.js"));
await writeFile(join(dir,"db.js"),`export const calls=[];
export const state={row:null};
export const pool={query:async(sql,params)=>{calls.push({sql,params});return {rows:state.row?[state.row]:[]};}};
export function getPool(){throw new Error("unexpected default pool");}`);
await writeFile(join(dir,"projects.js"),'export async function requireAdmin(){throw new Error("unexpected read authorization");}');
await writeFile(join(dir,"admin-elevation.js"),`import {pool} from "./db.js";
export const auth={calls:0,error:null};
export async function requireAdminMutation(){auth.calls++;return auth.error||{pool};}`);
const {updateSupportReport}=await import(pathToFileURL(join(dir,"support.js")));
const {calls,state}=await import(pathToFileURL(join(dir,"db.js")));
const {auth}=await import(pathToFileURL(join(dir,"admin-elevation.js")));
const id="12345678-1234-4234-8234-123456789abc";
const req={};
beforeEach(()=>{calls.length=0;auth.calls=0;auth.error=null;state.row={id,status:"reviewing",admin_note:"existing note"};});
async function reject(body,ticket=id){
  assert.deepEqual(await updateSupportReport(req,ticket,body),{error:"INVALID_SUPPORT_UPDATE",status:400});
  assert.equal(calls.length,0);
}

test("authorization denial precedes validation and prevents writes",async()=>{
  auth.error={error:"ADMIN_REAUTH_REQUIRED",status:403};
  assert.deepEqual(await updateSupportReport(req,"invalid",null),auth.error);
  assert.equal(auth.calls,1);
  assert.equal(calls.length,0);
});
test("malformed bodies and invalid or missing statuses never reset a ticket",async()=>{
  for(const body of [null,[],"text",{}, {status:""},{status:"resolvedd"},{status:[]},{status:42}])await reject(body);
});
test("invalid ticket IDs do not reach the database",async()=>{
  for(const ticket of [null,"invalid","12345678-1234-4234-8234-123456789abz"])await reject({status:"resolved"},ticket);
});
test("omitted notes are preserved atomically in the update",async()=>{
  const result=await updateSupportReport(req,id,{status:"reviewing"});
  assert.deepEqual(result,{ok:true,report:state.row});
  assert.equal(auth.calls,1);
  assert.equal(calls.length,1);
  assert.match(calls[0].sql,/admin_note=coalesce\(\$3,admin_note\)/i);
  assert.deepEqual(calls[0].params,[id,"reviewing",null]);
});
test("explicit empty and nonempty notes remain supported",async()=>{
  for(const admin_note of ["","Neue Notiz\nZweite Zeile","x".repeat(2000)]){
    calls.length=0;
    await updateSupportReport(req,id,{status:"resolved",admin_note});
    assert.deepEqual(calls[0].params,[id,"resolved",admin_note]);
  }
});
test("invalid or oversized notes are rejected instead of coerced or truncated",async()=>{
  for(const admin_note of [null,42,[],{},"x".repeat(2001),"Notiz\0mit NUL"])await reject({status:"reviewing",admin_note});
});
test("a missing ticket is not confirmed as updated",async()=>{
  state.row=null;
  assert.deepEqual(await updateSupportReport(req,id,{status:"rejected",admin_note:""}),{error:"SUPPORT_REPORT_NOT_FOUND",status:404});
  assert.equal(calls.length,1);
});
