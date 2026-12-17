import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "@playwright/test";
import pg from "pg";
const db = new URL(process.env.DATABASE_URL || "invalid:");
if (process.env.CFS_CI_DATABASE_ACCEPTANCE !== "yes" || !["127.0.0.1","localhost"].includes(db.hostname))
  throw new Error("Requires explicitly authorized disposable local PostgreSQL");
const port=await new Promise((ok,fail)=>{const s=createServer();s.once("error",fail);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>ok(p));});});
const base="http://127.0.0.1:"+port;
const adminEmail="layout-admin-"+randomUUID()+"@example.test";
const server=spawn(process.execPath,["scripts/start.js"],{env:{...process.env,NODE_ENV:"test",CFS_CI_ADMIN_EMAILS:adminEmail,HOST:"127.0.0.1",PORT:String(port),MIGRATION_BASELINE_ON_START:"no"},windowsHide:true,stdio:"ignore"});
let browser;
try {
  let ready=false;
  for(let n=0;n<150;n++){try{if((await fetch(base+"/api/ready")).ok){ready=true;break;}}catch{} await new Promise(r=>setTimeout(r,100));}
  assert(ready,"Local server must start");
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext();
  const reg=await context.request.post(base+"/api/account/register",{headers:{origin:base},data:{email:"layout-"+randomUUID()+"@example.test",password:"LocalTestPassword_2026!",display_name:"Layout Test",terms_accepted:true,privacy_acknowledged:true,beta_acknowledged:true,age_18_confirmed:true}});
  assert.equal(reg.status(),201);
  const adminContext=await browser.newContext();
  const adminReg=await adminContext.request.post(base+"/api/account/register",{headers:{origin:base},data:{email:adminEmail,password:"LocalTestPassword_2026!",display_name:"Layout Admin",terms_accepted:true,privacy_acknowledged:true,beta_acknowledged:true,age_18_confirmed:true}});
  assert.equal(adminReg.status(),201);
  const adminId=(await adminReg.json()).account.id, pool=new pg.Pool({connectionString:db.href,ssl:false});
  try { await pool.query("update accounts set role='admin',email_verified_at=now() where id=$1 and email=$2",[adminId,adminEmail]); }
  finally { await pool.end(); }
  const adminPage=await adminContext.newPage();
  const page=await context.newPage(); const results=[];
  for(const [path,widths,selectors] of [
    ["/pages/widget-studio.html",[320,390,768],["#cfsMobileDock"]],
    ["/pages/website-studio.html",[320,390,768],[".studio-existing-page"]],
    ["/pages/universal-builder.html",[768,1024,1440],["#ub65Mode","#ub65Add","#ub94Undo"]]
  ]) for(const width of widths){
    const active=path.includes("website-studio")?adminPage:page;
    await active.setViewportSize({width,height:800});
    await active.goto(base+path,{waitUntil:"domcontentloaded"});
    await active.waitForTimeout(800);
    assert.equal(await active.evaluate(()=>innerWidth),width);
    const overflow=await active.evaluate(()=>({width:document.documentElement.scrollWidth,items:[...document.querySelectorAll("body *")].filter(n=>{const r=n.getBoundingClientRect();return r.width&&r.right>innerWidth+1&&getComputedStyle(n).position!=="fixed";}).slice(0,12).map(n=>({tag:n.tagName,id:n.id,cls:String(n.className).slice(0,80),right:Math.round(n.getBoundingClientRect().right)}))}));
    assert(overflow.width<=width+1,path+" overflow "+width+" "+JSON.stringify(overflow));
    let checked=0;
    for(const selector of selectors){
      const nodes=active.locator(selector);
      for(let i=0;i<await nodes.count();i++){
        const node=nodes.nth(i); if(!await node.isVisible())continue;
        if(selector==="#cfsMobileDock"){
          if(width>700)continue;
          const state=await node.evaluate(n=>[...n.children].map(c=>{const r=c.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height};}));
          assert.equal(state.length,5);
          for(let j=0;j<state.length;j++){assert(state[j].height>=44);assert(state[j].left>=0&&state[j].right<=width);if(j)assert(state[j].left>=state[j-1].right);}
        } else {
          await node.evaluate(n=>n.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));
          const hit=await node.evaluate(n=>{const r=n.getBoundingClientRect(),at=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {ok:!!at&&(at===n||n.contains(at)),at:at?.outerHTML.slice(0,200),rect:{x:r.x,y:r.y,w:r.width,h:r.height}};});
          assert(hit.ok,path+" "+selector+" obscured at "+width+" "+JSON.stringify(hit));
          const box=await node.boundingBox(); assert(box.x>=-1&&box.x+box.width<=width+1);
          if(await node.isEnabled()) { await node.focus(); assert(await node.evaluate(n=>document.activeElement===n)); }
        }
        checked++;
      }
    }
    results.push({path,width,checked});
  }
  assert(results.some(r=>r.path.includes("universal")&&r.checked>0),"Builder controls must be present");
  assert(results.some(r=>r.path.includes("widget")&&r.width===320&&r.checked>0),"Mobile dock must be present");
  assert(results.some(r=>r.path.includes("website-studio")&&r.checked>0),"Website Studio import controls must be present");
  const cut=await context.request.post(base+"/api/creator/cut-studio/projects",{headers:{origin:base},data:{title:"Timeline acceptance",format:"landscape"}});
  assert.equal(cut.status(),201);
  const cutId=(await cut.json()).project.id;
  await page.goto(base+"/pages/cut-studio.html?project="+cutId);
  await page.locator("#cutTimelineEditor > summary").click();
  await page.locator("[data-timeline-enable]").check();
  await page.locator("#cutTimelineEditor fieldset").first().getByRole("button",{name:"Hinzufügen"}).click();
  const saved=page.waitForResponse(r=>r.url().endsWith("/projects/"+cutId+"/save")&&r.request().method()==="PUT");
  await page.locator("#saveCutProject").click();
  assert.equal((await saved).status(),200);
  await page.reload();
  await page.locator("#cutTimelineEditor > summary").click();
  await page.locator("[data-timeline-enable]").waitFor({state:"visible"});
  assert(await page.locator("[data-timeline-enable]").isChecked());
  assert.equal(await page.locator("#cutTimelineEditor fieldset").first().locator("[data-field],input").count() > 0,true);
  assert.equal(await page.locator("#cutTimelineEditor fieldset").first().getByRole("button",{name:"Entfernen"}).count(),2);
  console.log(JSON.stringify({ok:true,results}));
} finally { await browser?.close();server.kill(); }
