/* =========================================================
   WEB-APP-SCHICHT (v1.4, 16.12.2026 – iPhone: Lücke unten ausgeglichen; Blockzeit-Kopfleiste fest oben gegen iOS-Schatten) – nur für die Web-Version (GitHub Pages), NICHT für Scriptable
   =========================================================
   WARUM: Die Apps sollen an fremde Familien gehen: per Link, ohne App Store, ohne Werbe-Einblendung,
   automatisch aktuell. Gespeichert wird nur auf dem Gerät (Datenschutz: keine Kinderdaten auf einem Server).
   Damit nichts verloren geht:
     • Sicherungs-Erinnerung nach X Minuten Lernzeit (Standard 30, höchstens 1× pro Tag, nur in ruhigen Momenten –
       nie mitten in einer Aufgabe). „💾 Sichern“ öffnet das Teilen-Menü → „In Dateien sichern“ (iCloud/Google Drive).
     • Leere App → „Ich habe eine Spielstand-Datei“ (auch die Profil-Datei aus der Scriptable-Version passt).
     • Import führt zusammen statt zu überschreiben (pro Teil gewinnt der neuere Stand) – eine alte Sicherung
       kann nie unbemerkt einen neueren Stand löschen.
     • Offline-Fähigkeit und Updates über den Service Worker (sw.js); Speicher wird als „dauerhaft“ angefragt.
   TECHNIK: Diese Datei wird von zeitreise.html, blockzeit.html (nach dem App-Skript) und index.html (Startseite)
   geladen. In den Apps hängt sie sich an VIEWS/ACT an (Login, Einstellungen, Startseite der App) – der App-Code
   selbst bleibt unverändert (gleiche Quelle wie die Scriptable-Version, gebaut mit build_web.py).
   Profile liegen wie im Browser-Modus der Apps in localStorage „zeitreise-profile-v2“ (beide Apps teilen sie).
   ========================================================= */
(function(){
'use strict';
const ZW_VERSION = '2026-12-16-c3bc69';
const PLS = 'zeitreise-profile-v2', LAST = 'zeitreise-zuletzt-v2', WK = 'zeitreise-web-v1';
const IN_APP = typeof VIEWS !== 'undefined' && typeof ACT !== 'undefined';
const APPN = IN_APP && typeof APP !== 'undefined' ? APP : '';
const $ = s => document.querySelector(s);
const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- kleine Helfer ---------- */
function readW(){ let w = {}; try { w = JSON.parse(localStorage.getItem(WK)) || {}; } catch(e) {}
  return Object.assign({learn: 0, every: 30, lastBackup: 0, lastRemind: 0, lastInstallHint: '', persisted: false}, w); }
let W = readW();
const writeW = () => { try { localStorage.setItem(WK, JSON.stringify(W)); } catch(e) {} };
function readProfilesLS(){ try { return JSON.parse(localStorage.getItem(PLS)) || {}; } catch(e) { return {}; } }
function writeProfilesLS(o, last){ localStorage.setItem(PLS, JSON.stringify(o)); if (last) localStorage.setItem(LAST, last); }
const fnv = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); };
const slug = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'kind';
const fileOf = n => 'zeitreise-profil-' + slug(n) + '.json';   // = profileFile() der Apps
const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const dateDE = t => t ? new Date(t).toLocaleDateString('de-DE', {day: 'numeric', month: 'long', year: 'numeric'}) : '';
const agoDE = t => { if (!t) return 'noch nie'; const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? 'heute' : d === 1 ? 'gestern' : `vor ${d} Tagen`; };
/* Profile zusammenführen – gleiche Regel wie mergeProfiles() in profil.js (pro Teil gewinnt der neuere). */
function merge(a, b){
  if (typeof mergeProfiles === 'function') return mergeProfiles(a, b);
  if (!a) return b; if (!b) return a;
  const out = JSON.parse(JSON.stringify(a)); out.t = out.t || {};
  for (const sec of ['shared','zeitreise','blockzeit']){ const ta = (a.t || {})[sec] || 0, tb = (b.t || {})[sec] || 0;
    if (b[sec] && (!a[sec] || tb > ta)){ out[sec] = JSON.parse(JSON.stringify(b[sec])); out.t[sec] = tb; } }
  out.updated = Math.max(a.updated || 0, b.updated || 0); out.name = (out.shared && out.shared.name) || out.name;
  out.migrated = Object.assign({}, a.migrated || {}, b.migrated || {});
  return out;
}
const norm = p => { p = (p && typeof p === 'object') ? p : {}; if (!p.format) p.format = 2; p.shared = p.shared || {}; p.t = p.t || {}; p.migrated = p.migrated || {}; if (!p.name) p.name = p.shared.name || ''; return p; };
const stages = p => { const lp = ((p || {}).shared || {}).lp || {}; return Object.keys(lp.done || {}).filter(k => lp.done[k]).length; };
const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- Überlagerung (eigene Box, unabhängig vom App-Layout) ---------- */
function overlay(html){
  closeOverlay();
  const d = document.createElement('div'); d.id = 'zw-ov';
  d.innerHTML = `<div class="zw-card" role="dialog" aria-modal="true">${html}</div>`;
  d.addEventListener('click', e => { const b = e.target.closest('[data-zw]'); if (b){ e.preventDefault(); e.stopPropagation(); const f = ZW_ACT[b.dataset.zw]; if (f) f(b.dataset); } else if (e.target === d && !d.dataset.sticky) closeOverlay(); });
  document.body.appendChild(d); return d;
}
function closeOverlay(){ const d = $('#zw-ov'); if (d) d.remove(); }
const css = document.createElement('style');
css.textContent = `#zw-ov{position:fixed;inset:0;z-index:99999;background:rgba(10,8,20,.6);display:flex;align-items:flex-end;justify-content:center;padding:12px 12px calc(12px + env(safe-area-inset-bottom))}
#zw-ov .zw-card{width:100%;max-width:440px;max-height:85vh;overflow:auto;background:var(--card,#1f1b2e);color:var(--text,#f1eefc);border-radius:20px;padding:18px 18px 14px;box-shadow:0 10px 40px rgba(0,0,0,.4);font:16px/1.45 system-ui,-apple-system,sans-serif;animation:zwUp .25s ease}
@keyframes zwUp{from{transform:translateY(30px);opacity:0}to{transform:none;opacity:1}}
#zw-ov h2{margin:0 0 6px;font-size:1.2rem}#zw-ov p{margin:6px 0}#zw-ov .zw-s{font-size:.88rem;opacity:.8}
#zw-ov .zw-b{display:block;width:100%;margin-top:10px;padding:13px 14px;border:0;border-radius:14px;font:600 1rem system-ui,-apple-system,sans-serif;background:var(--accent,#7c6cff);color:#fff;cursor:pointer}
#zw-ov .zw-b.sec{background:var(--chip,#2c2742);color:var(--text,#f1eefc)}
#zw-ov .zw-row{display:flex;gap:8px;flex-wrap:wrap}#zw-ov .zw-row .zw-b{flex:1}
#zw-ov .zw-p{border:1px solid var(--line,#3a3456);border-radius:12px;padding:10px 12px;margin:8px 0}`;
document.head.appendChild(css);
function note(t){ if (typeof toast === 'function') toast(t); else { const d = overlay(`<p>${t}</p><button class="zw-b" data-zw="close">OK</button>`); setTimeout(() => { if ($('#zw-ov') === d) closeOverlay(); }, 3500); } }

/* ---------- Sichern (Datei über das Teilen-Menü) ---------- */
function flushApp(){ try { if (IN_APP && typeof save === 'function' && typeof CUR !== 'undefined' && CUR) save(); } catch(e) {} }
function backupData(){
  flushApp();
  const profiles = readProfilesLS();
  const data = {type: 'zeitreise-spielstand', format: 1, created: Date.now(), version: ZW_VERSION, profiles, sum: fnv(JSON.stringify(profiles))};
  const names = Object.values(profiles).map(p => p.name || (p.shared || {}).name).filter(Boolean);
  return {data, n: Object.keys(profiles).length, fname: `Zeitreise-Spielstand-${slug(names[0])}-${day()}.json`};
}
function markBackup(){ W.lastBackup = Date.now(); W.learn = 0; writeW(); }
/* Muss direkt aus einem Tipp aufgerufen werden (sonst blockiert der Browser das Teilen-Menü). */
function exportBackup(after){
  const {data, n, fname} = backupData();
  if (!n){ note('Es gibt noch keinen Spielstand zum Sichern.'); return; }
  const json = JSON.stringify(data), blob = new Blob([json], {type: 'application/json'});
  let file = null; try { file = new File([blob], fname, {type: 'application/json'}); } catch(e) {}
  const done = () => { markBackup(); if (after) after(true); else note('✅ Gesichert! Bewahre die Datei in iCloud Drive oder Google Drive auf.'); };
  if (file && navigator.canShare && navigator.canShare({files: [file]})){
    navigator.share({files: [file], title: 'Zeitreise-Spielstand'}).then(done).catch(e => { if (e && e.name === 'AbortError'){ if (after) after(false); return; } download(blob, fname); done(); });
    return;
  }
  download(blob, fname); done();
}
function download(blob, fname){ const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

/* ---------- Laden (Spielstand-Datei) ---------- */
let INPUT = null, PENDING = null;
function pickImport(){
  if (!INPUT){ INPUT = document.createElement('input'); INPUT.type = 'file'; INPUT.accept = '.json,application/json,text/plain'; INPUT.style.display = 'none'; document.body.appendChild(INPUT);
    INPUT.addEventListener('change', () => { const f = INPUT.files && INPUT.files[0]; INPUT.value = ''; if (f) readImport(f); }); }
  INPUT.click();
}
function parseImport(text, fname){
  let o; try { o = JSON.parse(text); } catch(e) { throw new Error('Das ist keine Spielstand-Datei (kein lesbarer Inhalt).'); }
  if (o && o.type === 'zeitreise-spielstand' && o.profiles && typeof o.profiles === 'object'){
    if (o.sum && fnv(JSON.stringify(o.profiles)) !== o.sum) throw new Error('Die Datei ist beschädigt oder wurde verändert.');
    return {created: o.created || 0, list: Object.entries(o.profiles).map(([f, p]) => [f, norm(p)])};
  }
  if (o && o.profile && o.profile.shared) return {created: o.profile.updated || 0, list: [[o.file || fileOf(o.profile.name), norm(o.profile)]]};   // getProfileSave()-Format
  if (o && o.shared && (o.format || o.t)){   // eine Profil-Datei (z. B. aus der Scriptable-Version)
    const f = /^zeitreise-profil-[a-z0-9-]+\.json$/.test(fname || '') ? fname : fileOf(o.name || o.shared.name);
    return {created: o.updated || 0, list: [[f, norm(o)]]};
  }
  throw new Error('Diese Datei gehört nicht zu Zeitreise Englisch / Blockzeit.');
}
function readImport(file){
  const r = new FileReader();
  r.onload = () => { try { PENDING = parseImport(String(r.result || ''), file.name); showPreview(); } catch(e) { overlay(`<h2>⚠️ Das hat nicht geklappt</h2><p>${escH(e.message)}</p><button class="zw-b sec" data-zw="close">OK</button>`); } };
  r.onerror = () => note('⚠️ Die Datei ließ sich nicht lesen.');
  r.readAsText(file);
}
function showPreview(){
  const local = readProfilesLS();
  const rows = PENDING.list.map(([f, p]) => { const sh = p.shared || {}, l = local[f];
    let cmp = '';
    if (l){ const newer = (l.updated || 0) > (p.updated || 0);
      cmp = `<p class="zw-s">Auf diesem Gerät gibt es <b>${escH(l.name || '?')}</b> schon (Stand ${dateDE(l.updated)}). ${newer ? 'Der Stand hier ist <b>neuer</b> – neuere Teile bleiben erhalten, nur ältere werden ergänzt.' : 'Die Datei ist neuer – sie wird übernommen, Neueres auf dem Gerät bleibt erhalten.'}</p>`; }
    return `<div class="zw-p"><b>🙂 ${escH(p.name || sh.name || '?')}</b><p class="zw-s">⭐ ${sh.xp || 0} XP · 🪜 ${stages(p)} ${stages(p) === 1 ? 'Stufe' : 'Stufen'} geschafft${p.blockzeit ? ' · ⛏️ Blockzeit' : ''} · Stand ${dateDE(p.updated || PENDING.created)}</p>${cmp}</div>`; }).join('');
  overlay(`<h2>📂 Spielstand gefunden</h2>${rows}<div class="zw-row"><button class="zw-b sec" data-zw="close">Abbrechen</button><button class="zw-b" data-zw="applyImport">✅ Übernehmen</button></div>`).dataset.sticky = '1';
}
function applyImport(){
  if (!PENDING) return;
  const local = readProfilesLS(); let first = null;
  PENDING.list.forEach(([f, p]) => { local[f] = merge(local[f] ? norm(local[f]) : null, p); first = first || f; });
  try { writeProfilesLS(local, first); } catch(e) { note('⚠️ Speichern fehlgeschlagen – ist der Speicher voll?'); return; }
  W.lastBackup = W.lastBackup || Date.now(); writeW(); PENDING = null;
  /* In einer App: nichts Altes mehr zurückschreiben lassen, dann neu starten → die App liest die Profile neu ein. */
  if (IN_APP){ try { if (typeof CUR !== 'undefined') CUR = null; } catch(e) {} }
  overlay('<h2>✅ Übernommen!</h2><p>Einen Moment …</p>').dataset.sticky = '1';
  setTimeout(() => location.reload(), 500);
}

/* ---------- Erinnerung nach Lernzeit ---------- */
let lastInput = Date.now();
['pointerdown','keydown','touchstart'].forEach(ev => document.addEventListener(ev, () => { lastInput = Date.now(); }, {passive: true, capture: true}));
/* Ruhiger Moment = keine Aufgabe offen, kein Abbauen, keine Bonus-Runde. */
function quiet(){
  if (!IN_APP || $('#zw-ov')) return false;
  try {
    if (APPN === 'blockzeit') return (R.view === 'world' || R.view === 'feierabend' || R.view === 'sleeping') && !G.mining && !(typeof BX !== 'undefined' && BX) && !G.ghostFight && !(typeof MON !== 'undefined' && MON);
    return ['home','settings','cheat','lesson','stats'].includes(R.view) || (R.view === 'path' && PZ && PZ.done);
  } catch(e) { return false; }
}
function shouldRemind(){
  if (!IN_APP || !W.every || typeof CUR === 'undefined' || !CUR) return false;
  if (Date.now() - (W.lastRemind || 0) < 20 * 3600e3) return false;           // höchstens 1× pro Tag
  if (W.learn >= W.every * 60) return true;
  /* Feierabend im Spiel: lange nicht gesichert → einmal erinnern, auch wenn die Lernzeit noch nicht erreicht ist */
  return APPN === 'blockzeit' && (R.view === 'feierabend') && W.learn >= 600 && Date.now() - (W.lastBackup || 0) > 3 * 864e5;
}
function remind(){
  W.lastRemind = Date.now(); writeW();
  const mins = Math.round(W.learn / 60);
  overlay(`<h2>💪 Stark – ${mins >= 5 ? mins + ' Minuten' : 'gut'} gelernt!</h2>
   <p>Sichere jetzt deinen Spielstand. Am besten in <b>iCloud Drive</b> oder <b>Google Drive</b> – dann geht er nie verloren, auch nicht bei einem neuen Gerät.</p>
   <p class="zw-s">Zuletzt gesichert: ${agoDE(W.lastBackup)}</p>
   <button class="zw-b" data-zw="backupNow">💾 Jetzt sichern</button><button class="zw-b sec" data-zw="later">Später</button>
   <p class="zw-s" style="margin-top:10px">Tipp: Im Teilen-Menü „In Dateien sichern“ wählen – oder die Datei Mama oder Papa schicken.</p>`).dataset.sticky = '1';
}
setInterval(() => {
  if (document.hidden) return;
  if (Date.now() - lastInput < 60e3 && IN_APP && typeof CUR !== 'undefined' && CUR){ W.learn += 5; writeW(); }   // nur aktive Zeit zählt
  if (shouldRemind() && quiet()) remind();
  if (UPDATE_READY && quiet()) offerUpdate();
}, 5000);

/* ---------- iPhone-Fehler ausgleichen: App sitzt zu hoch, unten bleibt ein Streifen frei (v1.2, 16.12.2026) ----------
   WARUM: Rückmeldung „für mein Handy ist die App einen Tick zu weit oben“. Bekannter WebKit-Fehler (Bug 237961/236445):
   Bei installierter Web-App mit durchsichtiger Statusleiste („black-translucent“) enden fixierte Elemente um etwa
   die Höhe der Statusleiste zu früh.
   GESCHICHTE: v1.1 maß die Lücke UND setzte dabei eine Mindesthöhe. Die Mindesthöhe beseitigte die Lücke schon selbst →
   v1.1 maß „keine Lücke“, nahm alles zurück → Lücke wieder da → … Rückmeldung: „Leiste springt im Sekundentakt hoch und runter“.
   JETZT zwei getrennte Stufen, die sich NICHT gegenseitig beeinflussen können:
   1) FEST (ändert sich nie): html{min-height:calc(100% + env(safe-area-inset-top))} – der bekannte Ausgleich (Apple-Forum 744327).
   2) NUR falls danach noch eine Lücke gemessen wird: App-Teile per Versatz nach unten. Der Versatz verändert die Messung nicht
      (Messpunkt = eigenes unsichtbares Element ohne Versatz) → keine Schaukel.
   Sicherungen: Wert wird nur übernommen, wenn zwei Messungen im Abstand von 300 ms übereinstimmen; nur echte Größenänderungen
   lösen Messungen aus (nicht unser eigenes resize-Signal ans Spiel); NOTBREMSE: mehr als 3 Änderungen in 20 s → Versatz bleibt
   für diese Sitzung bei 0 stehen. Nur iPhone (beim iPad können Fenster absichtlich kleiner sein). */
const IOS_APP = /iPhone|iPod/.test(navigator.userAgent) && standalone();
const GAP = { now: 0, changes: [], frozen: false };
function measureGap(){
  const pr = document.createElement('div'); pr.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;visibility:hidden;pointer-events:none';
  document.body.appendChild(pr); const bottom = pr.getBoundingClientRect().bottom; pr.remove();
  const portrait = !window.matchMedia || matchMedia('(orientation: portrait)').matches;
  const H = portrait ? Math.max(screen.height, screen.width) : Math.min(screen.height, screen.width);   // iOS dreht screen.* nicht mit
  const g = Math.round(H - bottom); return g > 4 && g < 120 ? g : 0;
}
function setGap(g){
  const root = document.documentElement; GAP.now = g;
  root.style.setProperty('--zw-gap', g + 'px'); root.classList.toggle('zw-gapfix', g > 0);
  window.dispatchEvent(new Event('resize'));   // Spiel rechnet die Spielfläche neu (unser Listener ignoriert dieses Signal)
}
function fixIOSGap(){
  if (!IOS_APP || GAP.frozen) return;
  const a = measureGap();
  setTimeout(() => {
    if (GAP.frozen) return;
    const b = measureGap();
    if (Math.abs(a - b) > 2 || Math.abs(b - GAP.now) <= 2) return;   // unruhig oder unverändert → nichts anfassen
    const t = Date.now(); GAP.changes = GAP.changes.filter(x => t - x < 20000); GAP.changes.push(t);
    if (GAP.changes.length > 3) { GAP.frozen = true; setGap(0); return; }   // Notbremse
    setGap(b);
  }, 300);
}
if (IOS_APP) {
  const gapCss = document.createElement('style');
  gapCss.textContent = `html{min-height:calc(100% + env(safe-area-inset-top))}
html.zw-gapfix #game,html.zw-gapfix #panel,html.zw-gapfix nav#tabs{bottom:calc(-1 * var(--zw-gap))!important}
html.zw-gapfix #toast,html.zw-gapfix #dictpop{margin-bottom:calc(-1 * var(--zw-gap))}
html.zw-gapfix #zw-ov{bottom:calc(-1 * var(--zw-gap))}`;
  document.head.appendChild(gapCss);
  fixIOSGap(); setTimeout(fixIOSGap, 1200);
  window.addEventListener('orientationchange', () => setTimeout(fixIOSGap, 500));
  window.addEventListener('resize', e => { if (!e.isTrusted) return; clearTimeout(GAP.t); GAP.t = setTimeout(fixIOSGap, 400); });
}

/* ---------- iOS: obere Leiste in Blockzeit „schummrig“ (v1.4, 16.12.2026) ----------
   WARUM: Screenshot der Mutter: Blockzeit-Kopfleiste (Ort, ⭐, 🌳, ⚙️) wirkte abgedunkelt/verwaschen. In der App selbst dunkelt
   NICHTS ab (geprüft: keine Deckschicht, Deckkraft 1). Ursache ist iOS 26: Unter der Statusleiste legt iOS einen Schatten über
   den Inhalt – AUSSER oben liegt ein Element mit position:fixed und eigener deckender Farbe (≠ Seitenhintergrund); dann färbt
   iOS die Statusleiste in dieser Farbe ein (WebKit-Bug 305546 beschreibt genau dieses Verhalten). Unsere Kopfleiste #hud war nur
   ein Kind des Vollbild-Containers #game → iOS erkannte keine Kopfleiste → Schatten.
   LÖSUNG: Nur in der installierten iOS-App wird #hud selbst position:fixed oben; #game bekommt oben Platz in Höhe der Leiste
   (--zw-hud, per ResizeObserver gemessen, abgerundet: die Leiste liegt oben drüber, so entsteht keine Haarlinie), danach rechnet das Spiel seine Fläche neu (resize-Signal, vom Lücken-Ausgleich ignoriert).
   v1.3 (dunkler Streifen hinter der Uhr in der Zeitreise) wurde ZURÜCKGENOMMEN: beruhte auf einer falschen Vermutung – iOS passt
   die Farbe von Uhr/Akku offenbar selbst an, ein dunkler Streifen hätte dort eher geschadet. */
if (isIOS() && standalone() && APPN === 'blockzeit' && document.getElementById('hud')) {
  const hud = document.getElementById('hud'), root = document.documentElement;
  const hc = document.createElement('style');
  hc.textContent = `#hud{position:fixed;top:0;left:0;right:0;z-index:6}
#game{padding-top:var(--zw-hud,0px)}`;
  document.head.appendChild(hc);
  const setHud = () => {
    const h = Math.floor(hud.getBoundingClientRect().height) + 'px';
    if (root.style.getPropertyValue('--zw-hud') !== h) { root.style.setProperty('--zw-hud', h); window.dispatchEvent(new Event('resize')); }
  };
  setHud();
  if (window.ResizeObserver) new ResizeObserver(setHud).observe(hud); else window.addEventListener('orientationchange', () => setTimeout(setHud, 500));
}

/* ---------- Installieren (Home-Bildschirm) ---------- */
let DEFER = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); DEFER = e; document.dispatchEvent(new Event('zw-install')); });
function installSteps(){
  if (standalone()) return '<p>✅ Die App ist installiert.</p>';
  if (isIOS()) return `<ol style="padding-left:20px;margin:6px 0">
     <li>Tippe auf <b>Teilen</b> <span style="display:inline-block;border:1.5px solid currentColor;border-radius:5px;padding:0 5px;font-size:.85em">⬆︎</span> – in Safari unten (bei manchen iOS-Versionen im ⋯-Menü).</li>
     <li>Wähle <b>„Zum Home-Bildschirm“</b> (evtl. etwas nach unten scrollen).</li>
     <li>Tippe auf <b>„Hinzufügen“</b> – fertig! Ab jetzt die App über das neue Symbol öffnen.</li></ol>`;
  if (DEFER) return '<p>Mit einem Tipp als App auf dein Gerät:</p><button class="zw-b btn" data-zw="install">📲 Als App installieren</button>';
  if (/Android/i.test(navigator.userAgent)) return '<p>Im Browser-Menü <b>⋮</b> → <b>„App installieren“</b> oder <b>„Zum Startbildschirm hinzufügen“</b>.</p>';
  return '<p>Am Computer einfach im Browser nutzen. In Chrome oder Edge kannst du sie über das Installieren-Symbol in der Adressleiste als App anlegen.</p>';
}

/* ---------- Updates (Service Worker) ---------- */
let UPDATE_READY = false, REG = null;
if ('serviceWorker' in navigator && location.protocol !== 'file:'){
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => { REG = r; }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadController) return; if (IN_APP) UPDATE_READY = true; else location.reload(); });   // Startseite hat keinen Zustand → sofort neu laden
  document.addEventListener('visibilitychange', () => { if (!document.hidden && REG) REG.update().catch(() => {}); });
}
function offerUpdate(){
  UPDATE_READY = false;
  overlay('<h2>✨ Neue Version da</h2><p>Dein Spielstand bleibt erhalten.</p><div class="zw-row"><button class="zw-b sec" data-zw="close">Später</button><button class="zw-b" data-zw="reload">Jetzt laden</button></div>');
}
/* Dauerhaften Speicher anfragen (der Browser löscht ihn dann nicht von selbst). */
if (navigator.storage && navigator.storage.persist && !W.persisted) navigator.storage.persist().then(ok => { if (ok){ W.persisted = true; writeW(); } }).catch(() => {});

/* ---------- Aktionen der Überlagerung ---------- */
const ZW_ACT = {
  close: () => closeOverlay(),
  later: () => { W.learn = Math.max(0, W.learn - 10 * 60); writeW(); closeOverlay(); },
  backupNow: () => exportBackup(ok => { if (ok) overlay('<h2>✅ Gesichert!</h2><p>Super. Bewahre die Datei gut auf – mit ihr holst du deinen Stand jederzeit zurück.</p><button class="zw-b" data-zw="close">Weiter</button>'); }),
  applyImport: () => applyImport(),
  install: () => { if (DEFER){ DEFER.prompt(); DEFER.userChoice.finally(() => { DEFER = null; closeOverlay(); document.dispatchEvent(new Event('zw-install')); }); } },
  reload: () => { flushApp(); location.reload(); }
};

/* Knöpfe mit data-zw auch außerhalb der Überlagerung (z. B. „Als App installieren“ auf der Startseite) */
document.addEventListener('click', e => { const b = e.target.closest('[data-zw]'); if (!b || b.closest('#zw-ov')) return; const f = ZW_ACT[b.dataset.zw]; if (f){ e.preventDefault(); f(b.dataset); } });

/* ---------- Einbau in die Apps ---------- */
function saveCard(){
  return `<section class="card"><h2>💾 Spielstand sichern</h2>
   <p class="small">Gespeichert wird automatisch <b>nur auf diesem Gerät</b>. Sichere ab und zu eine Datei – z. B. in iCloud Drive oder Google Drive. Mit ihr holst du deinen Stand auf jedes Gerät zurück.</p>
   <p class="small muted">Zuletzt gesichert: ${agoDE(W.lastBackup)}</p>
   <div class="row"><button class="btn" data-a="zwBackup">💾 Jetzt sichern</button><button class="btn sec" data-a="zwImport">📂 Datei laden</button></div>
   <label class="lbl" style="display:block;margin-top:10px">Erinnerung ans Sichern (für Eltern)</label>
   <div class="seg">${[[15,'15 Min'],[30,'30 Min'],[60,'60 Min'],[0,'aus']].map(([v, l]) => `<button class="${W.every === v ? 'on' : ''}" data-a="zwEvery" data-v="${v}">${l}</button>`).join('')}</div>
   <p class="small muted">Erinnert nach so viel aktiver Lernzeit – höchstens einmal am Tag und nie mitten in einer Aufgabe.</p></section>`;
}
const switchCard = () => `<section class="card"><div class="row">${APPN === 'blockzeit'
  ? '<button class="btn sec" data-a="zwGo" data-v="zeitreise.html">⏳ Zur Zeitreise-App</button>'
  : '<button class="btn sec" data-a="zwGo" data-v="blockzeit.html">⛏️ Zu Blockzeit</button>'}<button class="btn sec" data-a="zwGo" data-v="index.html">🏠 Startseite</button></div></section>`;
if (IN_APP){
  Object.assign(ACT, {
    zwBackup: () => exportBackup(ok => { if (ok){ note('✅ Gesichert!'); try { render(); } catch(e) {} } }),
    zwImport: () => pickImport(),
    zwEvery: d => { W.every = +d.v; writeW(); try { render(); } catch(e) {} },
    zwGo: d => { flushApp(); location.href = d.v; }
  });
  const wrap = (name, f) => { const o = VIEWS[name]; if (typeof o === 'function') VIEWS[name] = function(){ return f(o.apply(this, arguments)); }; };
  const WEBTXT = /ℹ️ Gespeichert wird[^<]*/;
  wrap('login', h => Object.keys(readProfilesLS()).length ? h : h + `<section class="card"><h2>📂 Schon mal gespielt?</h2><p class="small">Hast du eine <b>Spielstand-Datei</b> (z. B. aus iCloud Drive oder von einem anderen Gerät)? Dann hol deinen Stand zurück.</p><button class="btn sec block" data-a="zwImport">📂 Ich habe eine Spielstand-Datei</button></section>`);
  wrap('settings', h => switchCard() + h.replace(WEBTXT, 'ℹ️ Web-App: gespeichert wird auf diesem Gerät – sichere ab und zu eine Datei (unten).').replace('<section class="card"><h2>💾 Speichern & Sichern</h2>', saveCard() + '<section class="card"><h2>🔑 Sicherungs-Code</h2>'));
  wrap('gset', h => switchCard() + h.replace(WEBTXT, 'ℹ️ Web-App: gespeichert wird auf diesem Gerät.') + saveCard());
  wrap('home', h => h + switchCard());
  try { render(); } catch(e) {}
  /* Im Safari-Tab (nicht installiert): einmal am Tag sanft auf das Installieren hinweisen – sonst kann iOS Daten löschen. */
  if (!standalone() && isIOS() && W.lastInstallHint !== day()) setTimeout(() => {
    if ($('#zw-ov')) return; W.lastInstallHint = day(); writeW();
    overlay(`<h2>📲 Tipp: Als App installieren</h2><p>Leg die App auf deinen Home-Bildschirm. Dann startet sie wie eine echte App – und dein Spielstand ist besser geschützt.</p>${installSteps()}<button class="zw-b sec" data-zw="close">Später</button>`);
  }, 2500);
}

/* ---------- Für die Startseite (index.html) ---------- */
window.ZW = {version: ZW_VERSION, readProfiles: readProfilesLS, exportBackup, pickImport, installSteps, standalone, isIOS, agoDE, W: () => W, stages, overlay, closeOverlay};
})();
