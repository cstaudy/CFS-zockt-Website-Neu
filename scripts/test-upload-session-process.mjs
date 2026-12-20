import pg from "pg";
import { PART_BYTES, syntheticMp4, digest } from "./upload-session-test-fixture.mjs";
import { claimUploadSessionFinalize, createUploadSession, putUploadSessionPart } from "../src/upload-sessions.js";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.UPLOAD_SESSION_TEST_DATABASE_URL, ssl: false, max: 1, connectionTimeoutMillis: 5000 });
try {
  if(process.env.UPLOAD_SESSION_TEST_MODE==="reserve"){
    try{
      const session=await createUploadSession(pool,process.env.UPLOAD_SESSION_TEST_ACCOUNT_ID,{
        target_kind:"media",folder:"clips",name:`process-reserve-${process.pid}.mp4`,mime_type:"video/mp4",
        expected_bytes:16*1024*1024,expected_sha256:"a".repeat(64)
      });
      process.stdout.write(JSON.stringify({ok:true,session_id:session.id,account_id:process.env.UPLOAD_SESSION_TEST_ACCOUNT_ID}));
    }catch(error){
      if(error?.code!=="UPLOAD_RESERVATION_LIMIT")throw error;
      process.stdout.write(JSON.stringify({ok:false,error:error.code}));
    }
    process.exitCode=0;
  }else if(process.env.UPLOAD_SESSION_TEST_MODE==="finalize"){
    try{
      const result=await claimUploadSessionFinalize(pool,process.env.UPLOAD_SESSION_TEST_ACCOUNT_ID,process.env.UPLOAD_SESSION_TEST_SESSION_ID);
      process.stdout.write(JSON.stringify({ok:true,session_id:process.env.UPLOAD_SESSION_TEST_SESSION_ID,bytes:result.content.length}));
    }catch(error){
      if(error?.code!=="UPLOAD_SESSION_FINALIZING")throw error;
      process.stdout.write(JSON.stringify({ok:false,error:error.code}));
    }
    process.exitCode=0;
  }else{
  const bytes = syntheticMp4();
  const session = await createUploadSession(pool, process.env.UPLOAD_SESSION_TEST_ACCOUNT_ID, {
    target_kind: "media", folder: "videos", name: "process-restart-fixture.mp4", mime_type: "video/mp4",
    expected_bytes: bytes.length, expected_sha256: digest(bytes), duration_ms: 1000
  });
  await putUploadSessionPart(pool, process.env.UPLOAD_SESSION_TEST_ACCOUNT_ID, session.id, 0, bytes.subarray(0, PART_BYTES));
  process.stdout.write(JSON.stringify({ session_id: session.id }));
  }
} finally { await pool.end(); }
