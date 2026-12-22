import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const root=process.cwd();
const visible=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{encoding:'utf8'})
  .split(/\r?\n/).filter(Boolean);
const forbiddenTopLevel=[/^mobile\//i,/^backend\//i,/^public-demo\//i,/^expo\//i];
const activeRoots=['src/','server.js','pages/','assets/','migrations/','scripts/','launcher/','index.html','package.json','package-lock.json'];
const forbiddenMarkers=[
  ['React Native dependency',/\breact-native\b|expo-(?:sqlite|file-system|image-picker|document-picker|sharing)\b/i],
  ['household application database',/haushaltsplaner\.db|CREATE TABLE\s+IF\s+NOT\s+EXISTS\s+households\b/i],
  ['household application module',/SharedHouseholds|listFinancialAccounts|saveExpenseWithReceipt|pendingSync/i],
  ['household application repository marker',/haushaltsapp-konsolidiert|public-demo\/|mobile\/App\.js/i]
];
const failures=[];
for(const relative of visible){
  const normalized=relative.replaceAll('\\','/');
  if(normalized==='scripts/test-project-boundaries.mjs')continue;
  if(forbiddenTopLevel.some(pattern=>pattern.test(normalized)))failures.push(`forbidden project path: ${normalized}`);
  if(!activeRoots.some(prefix=>normalized===prefix||normalized.startsWith(prefix)))continue;
  let source;
  try{source=fs.readFileSync(path.join(root,relative),'utf8')}catch{continue}
  for(const [label,pattern] of forbiddenMarkers)if(pattern.test(source))failures.push(`${label}: ${normalized}`);
}
if(failures.length){
  console.error('Project boundary: FAIL');
  for(const failure of failures)console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`Project boundary: PASS (${visible.length} tracked/visible paths scanned; CFS-only markers intact).`);
