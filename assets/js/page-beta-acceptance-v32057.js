(function () {
  'use strict';
  const VERSION = '3.20.57';
  const STORAGE = 'cfs_beta_acceptance_v32057';
  let catalog = { groups: [] }, state = load(), serverSession = null, serverSessions = [], serverSessionCursor = null, serverSessionsHaveMore = false, serverSessionsLoading = false;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  function blank() { return { version: VERSION, target: '', tester: '', items: {}, itemNotes: {}, notes: {}, references: {}, testedAt: {} }; }
  function load() {
    try { const data = JSON.parse(localStorage.getItem(STORAGE) || 'null'); return data && data.version === VERSION ? { ...blank(), ...data, itemNotes: data.itemNotes || {}, testedAt: data.testedAt || {} } : blank(); }
    catch { return blank(); }
  }
  function saveQuiet() {
    state.target = $('acceptanceTarget')?.value || state.target || '';
    state.tester = $('acceptanceTester')?.value || state.tester || '';
    localStorage.setItem(STORAGE, JSON.stringify(state));
  }
  function resolved(item, status) { return status === 'pass' || (item.requirement === 'conditional' && status === 'skip'); }
  function itemNote(id) { return String(state.itemNotes[id] || '').trim(); }
  function ref(id) { return String(state.references[id] || '').trim(); }
  function validState(item, status) {
    if (status === 'pass') return ref(item.id).length > 0;
    if (status === 'skip') return item.requirement === 'conditional' && (itemNote(item.id).length >= 8 || ref(item.id).length > 0);
    if (status === 'fail' || status === 'blocked') return itemNote(item.id).length >= 8 || ref(item.id).length > 0;
    return true;
  }
  function setStatus(item, status) {
    if (!validState(item, status)) {
      state.items[item.id] = 'pending'; state.testedAt[item.id] = null; saveQuiet();
      document.querySelector(`[data-accept-reference="${CSS.escape(item.id)}"]`)?.focus();
      alert(status === 'pass' ? 'Für PASS zuerst eine Evidence-Referenz eintragen.' : 'Für diesen Status bitte eine kurze Begründung oder Evidence-Referenz eintragen.');
      return false;
    }
    state.items[item.id] = status; state.testedAt[item.id] = status === 'pending' ? null : new Date().toISOString(); saveQuiet(); return true;
  }
  function row(item) {
    const value = state.items[item.id] || 'pending', conditional = item.requirement === 'conditional';
    return `<div class="acceptance-item"><input type="checkbox" data-accept-check="${esc(item.id)}" ${value === 'pass' ? 'checked' : ''} aria-label="Bestätigt ${esc(item.title)}"><span><strong>${esc(item.title)} <i class="acceptance-requirement ${conditional ? 'conditional' : ''}">${conditional ? 'CONDITIONAL' : 'PFLICHT'}</i></strong><p>${esc(item.copy)}</p></span><select data-accept-state="${esc(item.id)}" aria-label="Status ${esc(item.title)}"><option value="pending" ${value === 'pending' ? 'selected' : ''}>OFFEN</option><option value="pass" ${value === 'pass' ? 'selected' : ''}>BESTÄTIGT</option><option value="fail" ${value === 'fail' ? 'selected' : ''}>FEHLER</option><option value="blocked" ${value === 'blocked' ? 'selected' : ''}>BLOCKER</option>${conditional ? `<option value="skip" ${value === 'skip' ? 'selected' : ''}>NICHT VERFÜGBAR / SKIP</option>` : ''}</select><div class="acceptance-evidence-fields"><label class="acceptance-reference"><span>EVIDENCE-REFERENZ</span><input data-accept-reference="${esc(item.id)}" value="${esc(state.references[item.id] || '')}" placeholder="z. B. evidence/beta-3.20.57/twitch-oauth.txt"></label><label class="acceptance-reference"><span>NOTIZ / BEGRÜNDUNG</span><input data-accept-item-note="${esc(item.id)}" value="${esc(state.itemNotes[item.id] || '')}" placeholder="Pflicht bei FAIL/BLOCKER/SKIP ohne Evidence"></label></div></div>`;
  }
  function findItem(id) { return catalog.groups.flatMap(group => group.items).find(item => item.id === id); }
  function bind() {
    document.querySelectorAll('[data-accept-check]').forEach(node => node.onchange = () => { const item = findItem(node.dataset.acceptCheck); if (!item) return; if (node.checked) { if (!setStatus(item, 'pass')) { node.checked = false; return; } } else setStatus(item, 'pending'); render(); });
    document.querySelectorAll('[data-accept-state]').forEach(node => node.onchange = () => { const item = findItem(node.dataset.acceptState); if (item) { setStatus(item, node.value); render(); } });
    document.querySelectorAll('[data-accept-reference]').forEach(node => node.oninput = () => { state.references[node.dataset.acceptReference] = node.value; saveQuiet(); });
    document.querySelectorAll('[data-accept-item-note]').forEach(node => node.oninput = () => { state.itemNotes[node.dataset.acceptItemNote] = node.value; saveQuiet(); });
    document.querySelectorAll('[data-accept-note]').forEach(node => node.oninput = () => { state.notes[node.dataset.acceptNote] = node.value; saveQuiet(); });
  }
  function render() {
    const root = $('acceptanceBlocks'); if (!root) return;
    root.innerHTML = catalog.groups.map(group => {
      const values = group.items.map(item => state.items[item.id] || 'pending');
      const done = group.items.every((item, index) => resolved(item, values[index]) && validState(item, values[index]));
      const blocked = values.includes('blocked') || values.includes('fail');
      return `<section class="acceptance-block ${done ? 'complete' : ''} ${blocked ? 'blocked' : ''}"><header class="acceptance-block-head"><div><span>BLOCK ${esc(group.code)}</span><h2>${esc(group.title)}</h2><p>${esc(group.copy)}</p></div><strong class="acceptance-block-state">${blocked ? 'BLOCKER' : done ? 'ABGESCHLOSSEN' : 'OFFEN'}</strong></header><div class="acceptance-list">${group.items.map(row).join('')}</div><footer class="acceptance-block-foot"><label>BLOCK-NOTIZEN<textarea class="acceptance-note" data-accept-note="${esc(group.id)}" placeholder="Gerät, Versionen, Ticket, Besonderheiten …">${esc(state.notes[group.id] || '')}</textarea></label></footer></section>`;
    }).join('');
    bind(); summary();
  }
  function summary() {
    const items = catalog.groups.flatMap(group => group.items), values = items.map(item => state.items[item.id] || 'pending');
    const count = items.filter((item, index) => resolved(item, values[index]) && validState(item, values[index])).length;
    const blocked = values.filter(value => value === 'blocked' || value === 'fail').length;
    $('acceptanceTotal').textContent = items.length; $('acceptancePassed').textContent = count;
    $('acceptanceOpen').textContent = Math.max(0, items.length - count - blocked); $('acceptanceBlocked').textContent = blocked;
    const ready = count === items.length && blocked === 0;
    document.querySelector('.acceptance-finish')?.classList.toggle('ready', ready);
    $('acceptanceDecision').textContent = ready ? 'MATRIX VOLLSTÄNDIG · MANUELLES GO/NO-GO' : 'NOCH NICHT BETA ABGENOMMEN';
    $('acceptanceDecisionCopy').textContent = ready ? 'Alle Pflichtpunkte haben Evidence und alle Conditional-SKIPs sind begründet. Finale Freigabe bleibt bewusst manuell.' : 'Arbeite die aktiven Blöcke A–I vollständig ab. PASS braucht immer Evidence.';
    saveQuiet();
  }
  function serverStatus(message, kind = '') { const node = $('acceptanceServerStatus'); if (node) { node.textContent = message; node.dataset.kind = kind; } }
  async function serverRequest(path, options = {}) {
    const response = await fetch(path, { credentials: 'same-origin', ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } });
    const data = await response.json().catch(() => ({ error: 'INVALID_SERVER_RESPONSE' }));
    if (!response.ok) throw Object.assign(new Error(data.error || `HTTP_${response.status}`), { status: response.status, code: data.error });
    return data;
  }
  function refreshServerSessions() {
    const select = $('acceptanceSessions'); if (!select) return;
    const selectedId = serverSession?.id || select.value;
    select.innerHTML = '<option value="">Neue Session</option>' + serverSessions.map(session => `<option value="${esc(session.id)}" ${selectedId === session.id ? 'selected' : ''}>${esc(session.app_version)} · ${esc(session.status)} · ${new Date(session.updated_at).toLocaleString('de-DE')}</option>`).join('');
    const more = $('loadMoreAcceptanceSessions');
    if (more) { more.hidden = !serverSessionsHaveMore; more.disabled = serverSessionsLoading; more.textContent = serverSessionsLoading ? 'SESSIONS WERDEN GELADEN …' : 'ÄLTERE SESSIONS LADEN'; }
  }
  function recordsForServer() {
    return catalog.groups.flatMap(group => group.items.map(item => ({ id: item.id, group: group.id, title: item.title, requirement: item.requirement, status: state.items[item.id] || 'pending', reference: ref(item.id), notes: itemNote(item.id), tested_at: state.testedAt[item.id] || null })));
  }
  function applyServerSession(session) {
    const prior = localStorage.getItem(STORAGE);
    if (prior) localStorage.setItem(`${STORAGE}_preserved_${new Date().toISOString().replace(/[:.]/g, '-')}`, prior);
    const next = blank(); next.target = session.target || ''; next.tester = session.tester_label || '';
    for (const step of session.steps || []) { next.items[step.id] = step.status; next.itemNotes[step.id] = step.notes || ''; next.references[step.id] = step.reference || ''; next.testedAt[step.id] = step.tested_at || null; }
    try { next.notes = JSON.parse(session.overall_comment || '{}'); } catch { next.notes = {}; }
    state = next; serverSession = session;
    $('acceptanceTarget').value = state.target; $('acceptanceTester').value = state.tester;
    $('acceptanceEnvironment').value = session.environment || ''; $('acceptanceCohort').value = session.cohort_id;
    render(); refreshServerSessions(); setSessionControls(session); serverStatus(`Server-Session geöffnet · Revision ${session.revision}. Der bisherige lokale Stand wurde separat gesichert.`, 'ok');
  }
  function setSessionControls(session) {
    const closed = session?.status === 'completed';
    $('saveAcceptanceSession').disabled = closed; $('completeAcceptanceSession').disabled = closed;
    $('reopenAcceptanceSession').hidden = !closed;
  }
  async function reopenServerSession() {
    if (!serverSession || serverSession.status !== 'completed') return;
    if (!confirm('Abgeschlossene Session wieder zur Bearbeitung öffnen? Die bisherige Abschlussfassung bleibt über die Revision nachvollziehbar.')) return;
    try {
      const data = await serverRequest(`/api/creator/beta-test-sessions/${encodeURIComponent(serverSession.id)}`, { method: 'PUT', body: JSON.stringify({ expected_revision: serverSession.revision, records: recordsForServer(), overall_comment: JSON.stringify(state.notes), reopen: true }) });
      serverSession = data.session; const item = serverSessions.find(row => row.id === serverSession.id); if (item) { item.status = serverSession.status; item.revision = serverSession.revision; item.updated_at = serverSession.updated_at; }
      setSessionControls(serverSession); refreshServerSessions(); serverStatus(`Session wieder geöffnet · Revision ${serverSession.revision}.`, 'ok');
    } catch (error) { serverStatus(`Wiederöffnen fehlgeschlagen: ${error.message}`, 'error'); }
  }
  async function loadServerSessions() {
    serverSessionCursor = null; serverSessionsHaveMore = false; serverSessionsLoading = false;
    try {
      const data = await serverRequest('/api/creator/beta-test-sessions?limit=50'); serverSessions = data.sessions || [];
      serverSessionCursor = data.pagination?.next_cursor || null; serverSessionsHaveMore = data.pagination?.has_more === true;
      const cohort = $('acceptanceCohort');
      cohort.innerHTML = (data.cohorts || []).map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('') || '<option value="">Keine aktive Kohorte</option>';
      refreshServerSessions(); serverStatus(data.cohorts?.length ? 'Konto verbunden. Lokale Daten bleiben getrennt; Server-Sessions werden nur manuell angelegt.' : 'Keine aktive Testkohorte f\u00fcr dieses Konto.', 'ok');
    } catch (error) {
      refreshServerSessions(); serverStatus(error.code === 'BETA_SESSION_SCHEMA_NOT_APPLIED' ? 'Server-Persistenz ist noch nicht verf\u00fcgbar; lokaler Fortschritt und JSON-Export bleiben nutzbar.' : `Server-Sessions nicht erreichbar: ${error.message}`, 'error');
    }
  }
  async function loadMoreServerSessions() {
    if (!serverSessionCursor || serverSessionsLoading) return;
    serverSessionsLoading = true; refreshServerSessions();
    try {
      const data = await serverRequest(`/api/creator/beta-test-sessions?limit=50&cursor=${encodeURIComponent(serverSessionCursor)}`);
      const existing = new Set(serverSessions.map(item => item.id));
      serverSessions.push(...(data.sessions || []).filter(item => !existing.has(item.id)));
      serverSessionCursor = data.pagination?.next_cursor || null; serverSessionsHaveMore = data.pagination?.has_more === true;
    } catch (error) { serverStatus(`Ältere Sessions konnten nicht geladen werden: ${error.message}`, 'error'); }
    finally { serverSessionsLoading = false; refreshServerSessions(); }
  }
  async function saveServerSession(complete = false) {
    saveQuiet(); const cohortId = $('acceptanceCohort').value, environment = $('acceptanceEnvironment').value.trim();
    const selectedSession = $('acceptanceSessions').value;
    if (serverSession && selectedSession && selectedSession !== serverSession.id) { serverStatus('Öffne die ausgewählte Session zuerst; dadurch werden Änderungen nicht versehentlich in eine andere Session geschrieben.', 'error'); return; }
    if (!selectedSession) serverSession = null;
    if (!serverSession && !cohortId) { serverStatus('Wähle zuerst eine aktive Kohorte.', 'error'); return; }
    if (!environment) { serverStatus('Trage vor dem Speichern die Testumgebung ein.', 'error'); $('acceptanceEnvironment').focus(); return; }
    const records = recordsForServer();
    try {
      let data;
      if (serverSession) {
        data = await serverRequest(`/api/creator/beta-test-sessions/${encodeURIComponent(serverSession.id)}`, { method: 'PUT', body: JSON.stringify({ expected_revision: serverSession.revision, records, overall_comment: JSON.stringify(state.notes), complete }) });
      } else {
        if (!confirm('Dies erstellt ausdrücklich eine neue Server-Session aus dem angezeigten lokalen Fortschritt. Der vorhandene LocalStorage wird nicht gelöscht. Fortfahren?')) return;
        data = await serverRequest('/api/creator/beta-test-sessions', { method: 'POST', body: JSON.stringify({ cohort_id: cohortId, app_version: VERSION, matrix_version: String(catalog.version || VERSION), environment, target: state.target, tester_label: state.tester, records, catalog_snapshot: { version: catalog.version || VERSION, groups: catalog.groups } }) });
        serverSession = data.session;
        if (complete) data = await serverRequest(`/api/creator/beta-test-sessions/${encodeURIComponent(serverSession.id)}`, { method: 'PUT', body: JSON.stringify({ expected_revision: serverSession.revision, records, overall_comment: JSON.stringify(state.notes), complete: true }) });
      }
      serverSession = data.session;
      setSessionControls(serverSession);
      const summary = { id: serverSession.id, cohort_id: serverSession.cohort_id, status: serverSession.status, app_version: serverSession.app_version, matrix_version: serverSession.matrix_version, environment: serverSession.environment, target: serverSession.target, tester_label: serverSession.tester_label, revision: serverSession.revision, started_at: serverSession.started_at, completed_at: serverSession.completed_at, updated_at: serverSession.updated_at };
      const index = serverSessions.findIndex(item => item.id === summary.id); if (index < 0) serverSessions.unshift(summary); else serverSessions[index] = summary;
      refreshServerSessions(); serverStatus(complete ? 'Session gespeichert und abgeschlossen.' : `Session dauerhaft gespeichert · Revision ${serverSession.revision}.`, 'ok');
    } catch (error) {
      serverStatus(error.code === 'BETA_SESSION_REVISION_CONFLICT' ? 'Die Session wurde zwischenzeitlich geändert. Öffne sie erneut, bevor du weiter speicherst.' : `Speichern fehlgeschlagen: ${error.message}`, 'error');
    }
  }
  async function openServerSession() {
    const id = $('acceptanceSessions').value; if (!id) { serverStatus('Wähle eine gespeicherte Session.', 'error'); return; }
    if (!confirm('Beim Öffnen wird der aktuelle lokale Fortschritt zuerst unverändert als lokale Sicherungskopie abgelegt. Fortfahren?')) return;
    try { const data = await serverRequest(`/api/creator/beta-test-sessions/${encodeURIComponent(id)}`); applyServerSession(data.session); }
    catch (error) { serverStatus(`Session konnte nicht geöffnet werden: ${error.message}`, 'error'); }
  }
  function exportJson() {
    saveQuiet(); const records = [];
    for (const group of catalog.groups) for (const item of group.items) { const status = state.items[item.id] || 'pending'; records.push({ ...item, group: group.id, group_title: group.title, status, notes: itemNote(item.id), reference: ref(item.id), tested_at: status === 'pending' ? null : (state.testedAt[item.id] || new Date().toISOString()) }); }
    const payload = { schema: 1, version: VERSION, launcher: catalog.launcher || '0.47.31', database_schema: catalog.database_schema || 80, created_at: null, updated_at: new Date().toISOString(), target: state.target || '', tester: state.tester || '', records, block_notes: state.notes, warning: 'Manual operator confirmation; automated code checks never create PASS.' };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `cfs-beta-acceptance-${VERSION}-${new Date().toISOString().slice(0, 10)}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  }
  async function init() {
    try { const response = await fetch('/assets/data/beta-acceptance-v32057.json', { cache: 'no-store' }); if (!response.ok) throw Error('Testmatrix konnte nicht geladen werden.'); catalog = await response.json(); }
    catch (error) { $('acceptanceBlocks').innerHTML = `<div class="acceptance-warning"><strong>FEHLER</strong><p>${esc(error.message)}</p></div>`; return; }
    $('acceptanceTarget').value = state.target || ''; $('acceptanceTester').value = state.tester || '';
    $('acceptanceTarget').addEventListener('input', saveQuiet); $('acceptanceTester').addEventListener('input', saveQuiet);
    $('exportAcceptance').addEventListener('click', exportJson); $('saveAcceptanceSession').addEventListener('click', () => saveServerSession(false));
    $('completeAcceptanceSession').addEventListener('click', () => { if (confirm('Session ausdrücklich als abgeschlossen markieren?')) saveServerSession(true); });
    $('openAcceptanceSession').addEventListener('click', openServerSession);
    loadMoreAcceptanceSessions.addEventListener('click', loadMoreServerSessions);
    const reopenButton = document.createElement('button'); reopenButton.id = 'reopenAcceptanceSession'; reopenButton.className = 'btn'; reopenButton.type = 'button'; reopenButton.textContent = 'ABGESCHLOSSENE SESSION WIEDERÖFFNEN'; reopenButton.hidden = true;
    $('completeAcceptanceSession').insertAdjacentElement('afterend', reopenButton);
    reopenButton.addEventListener('click', reopenServerSession);
    setSessionControls(null);
    $('resetAcceptance').addEventListener('click', () => { if (!confirm('Lokalen Acceptance-Fortschritt wirklich löschen?')) return; localStorage.removeItem(STORAGE); state = blank(); serverSession = null; $('acceptanceTarget').value = ''; $('acceptanceTester').value = ''; render(); });
    render(); loadServerSessions();
  }
  init();
})();
