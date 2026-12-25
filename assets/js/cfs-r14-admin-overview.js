/* R14: authenticated read-only aggregation of existing admin endpoints.
   Stripe financials require existing strong admin elevation. No secrets in DOM or storage. */
(()=>{'use strict';
 const by=id=>document.getElementById(id),put=(id,value)=>{const e=by(id);if(e)e.textContent=String(value)};
 const fmt=(minor,currency='EUR')=>new Intl.NumberFormat('de-DE',{style:'currency',currency}).format(Number(minor)/100);
 const request=async path=>{const r=await fetch(path,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});if(!r.ok){const e=new Error('HTTP '+r.status);e.code=r.status;throw e;}return r.json()};
 function renderAccounts(accounts){const root=by('r14-accounts');if(!root)return;root.replaceChildren();if(!accounts?.length){root.textContent='Noch keine Accounts registriert.';return}const table=document.createElement('table');table.className='r14-accounts-table';const head=document.createElement('thead');const hr=document.createElement('tr');['E-Mail','Name','Rolle','Plan','Verifiziert','Registriert'].forEach(label=>{const th=document.createElement('th');th.textContent=label;hr.append(th)});head.append(hr);const body=document.createElement('tbody');for(const account of accounts){const tr=document.createElement('tr');[account.email,account.display_name,account.admin?'admin':account.role||'creator',account.plan||'free',account.email_verified?'Ja':'Nein',account.created_at?new Date(account.created_at).toLocaleString('de-DE'):'–'].forEach(value=>{const td=document.createElement('td');td.textContent=String(value);tr.append(td)});body.append(tr)}table.append(head,body);root.append(table)}
 function financeReset(){for(const id of ['r14-gross','r14-refunds','r14-net','r14-invoices'])put(id,'–');by('r14-other-currencies')?.replaceChildren()}
 async function loadFinance(){financeReset();const month=by('r14-finance-month')?.value||'';if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))return;
   try{const data=await request('/api/admin/creator-suite/finance-report?month='+encodeURIComponent(month));const report=data.report||{}, rows=report.currencies||[];
     const euro=rows.find(x=>String(x.currency).toUpperCase()==='EUR');
     // A missing EUR row is not a confirmed zero, even if other currencies exist.
     if(euro){put('r14-gross',fmt(euro.gross_minor));put('r14-refunds',fmt(euro.refund_minor));put('r14-net',fmt(euro.net_before_fees_minor));}
     put('r14-invoices',report.invoice_count??'–');
     const other=by('r14-other-currencies');for(const x of rows.filter(x=>String(x.currency).toUpperCase()!=='EUR')){const p=document.createElement('p');p.className='r14-stat';p.textContent=String(x.currency).toUpperCase()+': '+fmt(x.gross_minor,x.currency)+' brutto · '+fmt(x.net_before_fees_minor,x.currency)+' vor Gebühren';other?.append(p)}
     put('r14-finance-state',(report.mode==='live'?'LIVE-Webhookdaten':'TESTMODUS · Keine echten Einnahmen')+' · Nur erfasste und zugeordnete Webhooks; keine vollständige Stripe-Historie, Steuern, Gebühren oder Auszahlungen.'+(report.truncated?' · Ereignisse abgeschnitten.':''));
   }catch(error){put('r14-finance-state',error.code===428?'GESCHÜTZT: Entsperre zuerst in Creator Control den Admin-Schutz und aktualisiere anschließend.':error.code===403?'Kein Zugriff auf vertrauliche Finanzdaten.':'Finanzdaten nicht verfügbar ('+String(error.message)+'). Es wird bewusst kein Umsatz geschätzt.');}
 }
 async function load(){const button=by('r14-refresh');if(button)button.disabled=true;
   put('r14-ops-state','Prüfe Eigentümer- und Adminberechtigung …');
   try{const me=await request('/api/account/me');if(!me?.authenticated||me?.admin!==true)throw Object.assign(new Error('Admin-Berechtigung fehlt'),{code:403});
     const [admin, accounts] = await Promise.all([request('/api/admin/status'), request('/api/admin/accounts')]);
     if(!admin?.ok)throw new Error('Kein bestätigter Adminstatus');
     put('adminDisplayName', admin.account?.display_name || 'Administrator');
     put('adminEmail', admin.account?.email || '–');
     const mailButton=by('r14-mail-test-send');if(mailButton)mailButton.disabled=false;
     put('r14-creators',accounts.total ?? accounts.accounts?.length ?? '–');
     renderAccounts(accounts.accounts || []);
     put('r14-ops-state','Berechtigt · '+(accounts.total ?? accounts.accounts?.length ?? 0)+' Accounts geladen');
     // Deliberately independent: one offline subsystem must not blank others.
     const results=[{status:'rejected'},{status:'rejected'}];
     if(results[0].status==='fulfilled') {const ai=results[0].value;put('r14-ai-gateway',ai.gateway?.enabled===true?'Konfiguriert / aktiv':'Deaktiviert');
       const service=ai.service?.ollama||ai.service;put('r14-ai-service',service?.online===true||service?.ok===true?'Online':'Nicht bestätigt');put('r14-transport',ai.gateway?.transport||'–');}
     else {put('r14-ai-gateway','Nicht erreichbar');put('r14-ai-service','Nicht bestätigt');}
     if(results[1].status==='fulfilled'){const d=results[1].value;const stamp=d.worker?.last_seen_at||d.worker?.updated_at;const fresh=stamp&&Date.now()-new Date(stamp).getTime()<45000&&Date.now()-new Date(stamp).getTime()>-120000;put('r14-bridge',fresh?'Online':'Nicht bestätigt');if(d.transport)put('r14-transport',d.transport)}
     else put('r14-bridge','Nicht erreichbar');
     await loadFinance();
   }catch(error){put('r14-ops-state',error.code===403?'Kein Admin-Zugriff. Zugang nur mit berechtigtem Account.':'Adminübersicht nicht erreichbar: '+error.message);}
   finally{if(button)button.disabled=false;}
 }
 async function sendMailTest(){const button=by('r14-mail-test-send');if(!button||button.disabled)return;button.disabled=true;put('r14-mail-test-state','Admin-Schutz und einmaligen Versand werden geprüft …');try{const response=await fetch('/api/admin/mail/test',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});const data=await response.json().catch(()=>({}));if(response.ok&&data.ok){put('r14-mail-test-state','Resend hat den Einzelversand angenommen. Bitte Posteingang und Spam-Ordner prüfen.');return}if(response.status===428)put('r14-mail-test-state','Admin-Schutz benötigt eine frische Sicherheitsfreigabe.');else if(data.error==='OWNER_TEST_MAIL_ALREADY_ATTEMPTED')put('r14-mail-test-state','Der systemweite Einzelversand wurde bereits versucht; es wird nichts erneut gesendet.');else if(data.error==='MAIL_DELIVERY_STATUS_UNKNOWN')put('r14-mail-test-state','Der Providerstatus ist unklar. Der Einmalversand bleibt gesperrt; bitte Zustellung manuell prüfen.');else if(data.error==='MAIL_NOT_CONFIGURED')put('r14-mail-test-state','Resend oder die Absenderdomain ist nicht versandbereit. Es wurde keine Mail gesendet.');else put('r14-mail-test-state','Testmail nicht gesendet ('+String(data.error||'Versandfehler')+').');}catch{put('r14-mail-test-state','Der Versandstatus ist unklar. Der Einmalversand bleibt gesperrt; bitte Zustellung manuell prüfen.');}}
 document.addEventListener('DOMContentLoaded',()=>{if(!by('r14-ops'))return;by('r14-finance-month').value=new Date().toLocaleDateString('sv-SE').slice(0,7);by('r14-refresh').addEventListener('click',load);by('r14-finance-month').addEventListener('change',loadFinance);by('r14-mail-test-send')?.addEventListener('click',sendMailTest);load();},{once:true});
})();
