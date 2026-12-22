import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import contract from "../launcher/src/native-timeline.cjs";
import renderer from "../launcher/src/native-renderer.js";

const ffmpeg = process.env.CFS_FFMPEG_PATH, ffprobe = process.env.CFS_FFPROBE_PATH;
if (!ffmpeg || !ffprobe) throw new Error("Local FFmpeg and FFprobe paths are required");
function run(args) {
  return new Promise((ok, fail) => {
    const p = spawn(ffmpeg, ["-hide_banner", "-nostdin", "-y", ...args], { windowsHide:true });
    let err = ""; const output = [];
    p.stderr.on("data", b => err = (err + b).slice(-6000));
    p.stdout.on("data", b => output.push(b));
    p.on("error", fail);
    p.on("close", code => code === 0 ? ok(Buffer.concat(output)) : fail(new Error(err)));
  });
}
const dir = await mkdtemp(join(tmpdir(), "cfs-timeline-test-"));
try {
  const red=join(dir,"red.mp4"), blue=join(dir,"blue.mp4"), image=join(dir,"image.png"), audio=join(dir,"tone.wav");
  for (const [file,color] of [[red,"red"],[blue,"blue"]])
    await run(["-f","lavfi","-i","color="+color+":s=320x180:r=24","-t","1","-c:v","libx264","-pix_fmt","yuv420p",file]);
  await run(["-f","lavfi","-i","color=green:s=100x100","-frames:v","1","-threads","1",image]);
  await run(["-f","lavfi","-i","sine=frequency=440:sample_rate=48000","-t","1","-c:a","pcm_s16le",audio]);
  const full={x:0,y:0,width:10000,height:10000}, small={x:6000,y:1000,width:3000,height:3000};
  const timeline={version:1,duration_ms:800,video:[
    {source_key:"red",in_ms:0,start_ms:0,end_ms:800,rect:full,layer:0,opacity:1},
    {source_key:"blue",in_ms:0,start_ms:200,end_ms:600,rect:small,layer:1,opacity:1}
  ],overlays:[
    {kind:"image",source_key:"image",start_ms:200,end_ms:600,rect:{x:0,y:0,width:2000,height:2000},layer:2,opacity:1},
    {kind:"text",text:"CFS Test",color:"#ffffff",font_size:48,start_ms:0,end_ms:800,rect:{x:1000,y:7000,width:7000,height:2000},layer:3,opacity:1}
  ],audio:[{source_key:"tone",in_ms:0,start_ms:100,end_ms:700,gain_db:-6}]};
  assert.throws(()=>contract.validateTimeline({...timeline,video:[{...timeline.video[0],source_key:"../bad"}]}));
  assert.throws(()=>contract.validateTimeline({...timeline,overlays:[{...timeline.overlays[1],color:"bad"}]}));
  const result=await renderer.renderNative({format:"landscape",output_directory:dir,render_timeline:timeline,
    timeline_sources:[["red",red],["blue",blue],["image",image],["tone",audio]].map(([key,source_path])=>({key,source_path}))},
    {ffmpegPath:ffmpeg,ffprobePath:ffprobe,timeoutMs:180000});
  const output=result.outputs[0];
  assert(output.bytes>0);
  assert(output.probe.streams.some(s=>s.codec_type==="video"&&s.width===1920&&s.height===1080));
  assert(output.probe.streams.some(s=>s.codec_type==="audio"));
  await run(["-v","error","-i",output.path,"-f","null","-"]);
  const pixel=async (time,x,y)=>[...await run(["-ss",String(time),"-i",output.path,"-vf","crop=2:2:"+x+":"+y+",format=rgb24","-frames:v","1","-f","rawvideo","pipe:1"] )].slice(0,3);
  const a=await pixel(0.1,1000,500), b=await pixel(0.4,1300,200), c=await pixel(0.4,100,100);
  assert(a[0]>a[2]+80,JSON.stringify(a)); assert(b[2]>b[0]+80,JSON.stringify(b)); assert(c[1]>c[0]+40,JSON.stringify(c));
  console.log(JSON.stringify({ok:true,bytes:output.bytes,streams:output.probe.streams.map(s=>s.codec_type),pixels:[a,b,c]}));
} finally { await rm(dir,{recursive:true,force:true}); }
