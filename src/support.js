import { getPool } from "./db.js";
import { requireAdmin } from "./projects.js";
import { requireAdminMutation } from "./admin-elevation.js";
const categories=new Set(["security","account","privacy","technical","other"]),priorities=new Set(["low","normal","high","critical"]),statuses=new Set(["new","reviewing","resolved","rejected"]);
// Keep the server-side detector independent of the browser's advisory check.
const containsSecret=value=>{
  const text=String(value||"");
  return [
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/i,
    /\bauthorization\s*:\s*bearer\s+[A-Za-z0-9._~+\/=-]{16,}/i,
    /\b(?:access[_ -]?token|refresh[_ -]?token|api[_ -]?key|client[_ -]?secret|password|passwort|secret)\s*[:=]\s*["']?[A-Za-z0-9._~+\/=-]{12,}/i,
    /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/,
    /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{12,}\b/i,
    /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
    /https:\/\/(?:discord(?:app)?\.com)\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+/i
  ].some(pattern=>pattern.test(text));
};

export async function createSupportReport(body){
  const invalid=()=>({error:"INVALID_SUPPORT_REPORT",status:400});
  if(!body||typeof body!=="object"||Array.isArray(body))return invalid();
  const limits={submission_id:120,category:16,priority:16,contact_email:254,subject:140,message:4000,website:0,source_path:300};
  for(const [key,max] of Object.entries(limits)){
    const value=body[key];
    if(value!==undefined&&(typeof value!=="string"||value.length>max))return invalid();
  }
  const category=body.category??"technical",priority=body.priority??"normal";
  const subject=(body.subject??"").trim(),message=(body.message??"").trim();
  const email=(body.contact_email??"").trim(),submissionId=body.submission_id??"",source=body.source_path??"";
  if(!categories.has(category)||!priorities.has(priority)||subject.length<3||message.length<20||
    (email&&!/^[^\s@]+@[^\s@]+$/.test(email))||
    (submissionId&&!/^[A-Za-z0-9_-]+$/.test(submissionId))||
    (source&&(!source.startsWith("/")||source.startsWith("//")||source.includes("\\")))||
    [body.subject??"",body.contact_email??"",source].some(value=>/[\x00-\x1f\x7f]/.test(value))||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(body.message??""))return invalid();
  if([subject,message,email,submissionId,source].some(containsSecret))return{error:"SUPPORT_SECRET_DETECTED",status:400};
  // Keep the page path, never query parameters or fragments that may carry tokens.
  const sourcePath=source.split(/[?#]/,1)[0];
  const params=[submissionId||null,category,priority,email||null,subject,message,sourcePath];
  const pool=getPool();
  let r=await pool.query("insert into support_reports(submission_id,category,priority,contact_email,subject,message,source_path) values($1,$2,$3,$4,$5,$6,$7) on conflict(submission_id) do nothing returning id",params);
  if(!r.rows.length){
    if(!submissionId)throw new Error("SUPPORT_STORAGE_CONFIRMATION_INVALID");
    // Use a separate statement after the unique-key conflict, so a concurrent
    // committed insert is visible. Do not touch the ticket or its admin state.
    r=await pool.query("select id from support_reports where submission_id=$1 and category is not distinct from $2 and priority is not distinct from $3 and contact_email is not distinct from $4 and subject is not distinct from $5 and message is not distinct from $6 and source_path is not distinct from $7",params);
    if(!r.rows.length)return{error:"SUPPORT_SUBMISSION_CONFLICT",status:409};
  }
  if(r.rows.length!==1||typeof r.rows[0]?.id!=="string"||!r.rows[0].id.trim())throw new Error("SUPPORT_STORAGE_CONFIRMATION_INVALID");
  return{ok:true,reference:r.rows[0].id,message:"Deine Meldung wurde privat gespeichert."};
}
export async function listSupportReports(req,url){const a=await requireAdmin(req);if(a.error)return a;const status=String(url.searchParams.get("status")||"new"),category=String(url.searchParams.get("category")||"all"),query=String(url.searchParams.get("q")||"").trim();const values=[],where=[];if(status!=="all"&&statuses.has(status)){values.push(status);where.push(`status=$${values.length}`);}if(category!=="all"&&categories.has(category)){values.push(category);where.push(`category=$${values.length}`);}if(query){values.push(`%${query}%`);where.push(`(subject ilike $${values.length} or message ilike $${values.length} or coalesce(contact_email,'') ilike $${values.length})`);}const clause=where.length?`where ${where.join(" and ")}`:"";const r=await getPool().query(`select id,category,priority,contact_email,subject,message,source_path,status,admin_note,created_at,updated_at from support_reports ${clause} order by created_at desc limit 200`,values);const all=r.rows;return{ok:true,reports:all,summary:{total:all.length,new:all.filter(x=>x.status==='new').length,reviewing:all.filter(x=>x.status==='reviewing').length,resolved:all.filter(x=>x.status==='resolved').length,new_security:all.filter(x=>x.status==='new'&&x.category==='security').length,critical_open:all.filter(x=>x.priority==='critical'&&!['resolved','rejected'].includes(x.status)).length}};}
export async function updateSupportReport(req,id,body){
  const a=await requireAdminMutation(req);
  if(a.error)return a;
  const invalid=()=>({error:"INVALID_SUPPORT_UPDATE",status:400});
  if(typeof id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||
    !body||typeof body!=="object"||Array.isArray(body)||!statuses.has(body.status))return invalid();
  const note=body.admin_note;
  if(note!==undefined&&(typeof note!=="string"||note.length>2000||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(note)))return invalid();
  // An omitted note is not a request to erase it. An explicit empty string is.
  const r=await (a.pool||getPool()).query("update support_reports set status=$2,admin_note=coalesce($3,admin_note),updated_at=now() where id=$1 returning id,status,admin_note,updated_at",[id,body.status,note??null]);
  return r.rows[0]?{ok:true,report:r.rows[0]}:{error:"SUPPORT_REPORT_NOT_FOUND",status:404};
}
