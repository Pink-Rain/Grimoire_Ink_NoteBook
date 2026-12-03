/* Ink Notebook — ce que l'app ajoute à la maquette (chargé juste après elle, voir scripts/port-maquette.mjs).
   - un livre neuf ;
   - les vocaux, enregistrés et écoutés pour de vrai ;
   - les Réglages : synchronisation Google Drive et mises à jour ;
   - la synchronisation elle-même (fusion : app/merge.js). */
/* global db:writable, state, settings, form, sheetKind, persist, render, toast, uid, hash, $, $$, view, ICON, mmss,
   playSVG, waveSVG, findNote, setSheet, openSheet, currentTheme, NBHost, NBMerge, playing:writable,
   closeSheet, closePanel, refreshForm, drawer, openDrawer, ARC, closeArc, INL, endInline, LS, updateLS,
   nbPop, nbPopClose, nbArrange:writable, nbRerender */

/* ---------- un livre neuf ---------- */
/* « + Nouveau livre » : le livre est créé tout de suite et sa page s'ouvre, le titre prêt à écrire. */
function nbCreateBook() {
  const t = new Date().toISOString(), id = uid('b');
  db.books.push({ id, title: '', resume: '', seed: hash(id), createdAt: t, updatedAt: t, deleted: false });
  persist();
  state.book = id; state.view = 'book'; render();
  setTimeout(() => { const h = $('[data-bk-title]', view); if (h) h.focus(); }, 80);
}
/* toucher le sceau d'un livre qui n'a pas encore de page : sa page de livre s'ouvre */
function nbOpenEmptyBook(id) { state.book = id; state.view = 'book'; render(); }

/* ---------- les vocaux ---------- */
let nbRecording = null;
function nbRecLabel(el, s) { const sp = el.querySelector('span'); if (sp) sp.textContent = s; }
/* b : le bloc vocal (ou l'élément de galerie) ; redo : redessine la note */
async function nbRec(el, b, redo) {
  if (nbRecording) {
    const r = nbRecording; nbRecording = null; clearInterval(r.timer);
    r.b.dur = Math.max(1, Math.round((performance.now() - r.t0) / 1000));
    r.rec.stop();
    return;
  }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { toast('Le micro n’est pas accessible.'); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined), chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    stream.getTracks().forEach(t => t.stop());
    const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' }), rd = new FileReader();
    rd.onload = () => { b.audio = rd.result; redo(); };
    rd.readAsDataURL(blob);
  };
  const t0 = performance.now();
  nbRecording = { rec, b, t0, timer: setInterval(() => { const btn = document.querySelector('.rec.on') || el; nbRecLabel(btn, 'Arrêter · ' + mmss((performance.now() - t0) / 1000)); }, 250) };
  el.classList.add('on'); nbRecLabel(el, 'Arrêter · 0:00');
  rec.start(250);
}
/* écouter (remplace la lecture silencieuse de la maquette) */
function stopPlay() {
  if (!playing) return;
  if (playing.audio) { playing.audio.pause(); playing.audio.src = ''; }
  clearInterval(playing.t);
  if (playing.btn.isConnected) playing.btn.innerHTML = playSVG(false, playing.s);
  playing = null;
}
function togglePlay(btn) {
  const [pid, gi] = btn.dataset.play.split(':'), n = findNote(pid); if (!n) return;
  const b = gi != null ? n.blocks[0].items[+gi] : n.blocks[0], sd = gi != null ? n.seed + +gi * 13 : n.seed;
  if (playing && playing.btn === btn) { stopPlay(); return; }
  stopPlay();
  if (!b || !b.audio) { toast('Ce vocal n’a pas encore de son.'); return; }
  const row = btn.closest('.k-vocal'), audio = new Audio(b.audio), dur = () => (isFinite(audio.duration) && audio.duration) || b.dur || 1;
  btn.innerHTML = playSVG(true, sd);
  const tick = () => {
    const p = Math.min(1, audio.currentTime / dur()), wv = row && row.querySelector('.wave');
    if (wv) wv.outerHTML = waveSVG(sd, p);
    const vt = row && row.querySelector('.vt'); if (vt) vt.textContent = mmss(Math.max(0, dur() - audio.currentTime));
  };
  playing = { btn, s: sd, audio, t: setInterval(tick, 120) };
  audio.onended = () => { tick(); stopPlay(); };
  audio.play().catch(() => { stopPlay(); toast('Ce vocal ne peut pas être lu.'); });
}

/* ---------- Google Drive (le dossier caché de l'app) ---------- */
const NBDrive = (() => {
  const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3', F = 'id,name,modifiedTime';
  async function call(req) {
    const res = await NBHost.google.request(req);
    if (res.status >= 200 && res.status < 300) return res.body;
    let detail = ''; try { detail = JSON.parse(res.body).error.message || ''; } catch (e) { }
    const err = new Error(res.status === 0 ? 'Pas de connexion internet.'
      : res.status === 401 ? 'La connexion à Google a expiré. Reconnecte-toi.'
        : res.status === 403 ? 'Google refuse l’accès' + (detail ? ' (' + detail + ')' : '') + '.'
          : res.status === 429 || res.status >= 500 ? 'Google est momentanément indisponible.'
            : 'Erreur Google ' + res.status + (detail ? ' : ' + detail : ''));
    err.status = res.status; throw err;
  }
  return {
    async list() {
      const out = []; let tok = '';
      do {
        const q = new URLSearchParams({ spaces: 'appDataFolder', pageSize: '1000', fields: 'nextPageToken,files(' + F + ')' });
        if (tok) q.set('pageToken', tok);
        const d = JSON.parse(await call({ method: 'GET', url: API + '/files?' + q }));
        out.push(...(d.files || [])); tok = d.nextPageToken || '';
      } while (tok);
      return out;
    },
    download(id) { return call({ method: 'GET', url: API + '/files/' + encodeURIComponent(id) + '?alt=media' }); },
    async create(name, content, mime) {
      const bd = 'nb' + Math.random().toString(36).slice(2), meta = JSON.stringify({ name, parents: ['appDataFolder'], mimeType: mime });
      const body = `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${bd}\r\nContent-Type: ${mime}; charset=UTF-8\r\n\r\n${content}\r\n--${bd}--`;
      return JSON.parse(await call({ method: 'POST', url: UP + '/files?uploadType=multipart&fields=' + F, headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body }));
    },
    async update(id, content, mime) {
      return JSON.parse(await call({ method: 'PATCH', url: UP + '/files/' + encodeURIComponent(id) + '?uploadType=media&fields=' + F, headers: { 'Content-Type': mime + '; charset=UTF-8' }, body: content }));
    },
  };
})();

/* ---------- la synchronisation ---------- */
const NBSync = (() => {
  const S = { busy: false, error: null, account: null, configured: false, last: 0, signing: false };
  const MAIN = 'notebook.json';
  let again = null;
  const refs = (node, out) => {
    if (typeof node === 'string') { if (node.startsWith(NBHost.REF)) out.add(node.slice(NBHost.REF.length)); }
    else if (node && typeof node === 'object') for (const k in node) refs(node[k], out);
    return out;
  };
  async function info() {
    if (!NBHost.google) return;
    try { const i = await NBHost.google.info(); S.account = i.account; S.configured = i.configured !== false; } catch (e) { }
  }
  async function run() {
    if (!NBHost.google || !S.account || S.busy) return;
    S.busy = true; S.error = null; nbRefreshSettings();
    try {
      if (!NBHost.getItem()) persist();   /* un appareil neuf, qui n'a encore rien enregistré */
      await NBHost.flush();
      const snap = NBHost.getItem();
      const localDoc = JSON.parse(snap); NBHost.stampsNow(localDoc.db);
      const local = (await NBHost.outline(localDoc)).db;
      const files = await NBDrive.list(), byName = new Map(files.map(f => [f.name, f]));
      const main = byName.get(MAIN);
      const remote = main ? JSON.parse(await NBDrive.download(main.id)).db : null;
      const merged = NBMerge.merge(local, remote);
      /* les médias : ceux qui manquent ici, ceux qui manquent sur le Drive */
      for (const k of refs(merged, new Set())) {
        if (!NBHost.hasLocalMedia(k) && byName.has(k)) await NBHost.putMedia(k, await NBDrive.download(byName.get(k).id));
        if (!byName.has(k)) { const d = await NBHost.getMedia(k); if (d) await NBDrive.create(k, d, 'text/plain'); }
      }
      if (!remote || !NBMerge.same(merged, remote)) {
        const body = JSON.stringify({ format: 1, savedAt: new Date().toISOString(), db: merged });
        if (main) await NBDrive.update(main.id, body, 'application/json'); else await NBDrive.create(MAIN, body, 'application/json');
      }
      if (!NBMerge.same(merged, local)) {
        /* on n'applique que si rien n'a bougé ici entre-temps (sinon : une nouvelle synchro, juste après) */
        if (NBHost.getItem() !== snap || form.note) { schedule(4000); }
        else {
          const full = await NBHost.inline({ db: JSON.parse(JSON.stringify(merged)) });
          db = full.db; NBHost.learnStamps(db);
          persist(); render();
        }
      }
      S.last = Date.now(); settings.nbLastSync = S.last; persist(); S.snap = NBHost.getItem();
    } catch (e) {
      S.error = e.message || String(e);
      if (e.status === 401) await info();
    } finally {
      S.busy = false; nbRefreshSettings();
    }
  }
  function schedule(ms) { clearTimeout(again); again = setTimeout(run, ms); }
  async function signIn() {
    if (!NBHost.google || S.signing) return;
    S.signing = true; S.error = null; nbRefreshSettings();
    try { const a = await NBHost.google.signIn(); S.account = a && a.email != null ? a : { email: '' }; await run(); }
    catch (e) { S.error = e.message || String(e); }
    finally { S.signing = false; nbRefreshSettings(); }
  }
  async function signOut() { try { await NBHost.google.signOut(); } catch (e) { } S.account = null; nbRefreshSettings(); }
  return { S, info, run, schedule, signIn, signOut };
})();

/* ---------- les Réglages : la maquette, plus la synchronisation et les mises à jour ---------- */
function nbSince(t) {
  if (!t) return '';
  const s = Math.round((Date.now() - t) / 1000);
  return s < 60 ? 'à l’instant' : s < 3600 ? 'il y a ' + Math.round(s / 60) + ' min' : s < 86400 ? 'il y a ' + Math.round(s / 3600) + ' h' : 'le ' + new Date(t).toLocaleDateString('fr-FR');
}
function nbSettingsExtra() {
  let h = '';
  if (NBHost.google) {
    const S = NBSync.S;
    let line, chips;
    if (!S.configured) { line = 'Pas disponible dans cette version.'; chips = ''; }
    else if (!S.account) {
      line = S.signing ? 'Connexion dans ton navigateur…' : 'Tes livres sur ton PC et ton téléphone, par ton Google Drive.';
      chips = S.signing ? '' : '<button class="chip" data-nb-signin>Se connecter avec Google</button>';
    } else {
      line = (S.account.email || 'Connecté') + ' · ' + (S.busy ? 'synchronisation…' : S.last || settings.nbLastSync ? 'synchronisé ' + nbSince(S.last || settings.nbLastSync) : 'pas encore synchronisé');
      chips = (S.busy ? '' : '<button class="chip" data-nb-sync>Synchroniser</button>') + '<button class="chip" data-nb-signout>Se déconnecter</button>';
    }
    h += `<div class="sec"><span class="k">Synchronisation</span><p class="hint">${line}</p>${S.error ? `<p class="hint">${esc(S.error)}</p>` : ''}${chips ? `<div class="chips">${chips}</div>` : ''}</div>`;
  }
  if (NBHost.update) {
    const u = nbUpdateState(), v = NBHost.version || '';
    let line = 'Version ' + v, chip = '<button class="chip" data-nb-check>Vérifier</button>';
    if (u.status === 'checking') { line += ' · recherche…'; chip = ''; }
    else if (u.status === 'latest') line += ' · à jour';
    else if (u.status === 'downloading') { line += ' · téléchargement de la ' + u.version + '… ' + (u.percent || 0) + ' %'; chip = ''; }
    else if (u.status === 'available') { line += ' · la ' + u.version + ' est disponible'; chip = '<button class="chip" data-nb-install>Mettre à jour</button>'; }
    else if (u.status === 'apk-ready') { line += ' · la ' + u.version + ' est téléchargée'; chip = '<button class="chip" data-nb-install>Installer</button>'; }
    else if (u.status === 'ready') { line += ' · la ' + u.version + ' est prête'; chip = `<button class="chip" data-nb-install>${u.light ? 'Recharger' : 'Redémarrer'}</button>`; }
    else if (u.status === 'installing') { line += ' · installation…'; chip = ''; }
    else if (u.status === 'error') line += ' · ' + esc(u.message || 'erreur');
    h += `<div class="sec"><span class="k">Mises à jour</span><p class="hint">${line}</p>${chip ? `<div class="chips">${chip}</div>` : ''}</div>`;
  }
  return h;
}
/* P-H1 : Thème, Espacement des notes (juste sous le thème), Animations de l’encre et Vitesse (sur une ligne au PC, l'une sous
   l'autre au téléphone ; Vitesse seulement si les animations ne sont pas « Aucune »), Synchronisation, Mises à jour.
   Vitesse et Espacement : un curseur à crans (nbNotch, habit.js), le cran choisi clair, les autres pâles. */
function openSettings() {
  const t = currentTheme(), sec = (k, body, cls) => `<div class="sec${cls ? ' ' + cls : ''}"><span class="k">${k}</span>${body}</div>`;
  const speed = settings.anim === 'off' ? '' : sec('Vitesse', nbNotch('data-speed', [['rapide', 'Rapide'], ['normale', 'Normale'], ['lente', 'Lente']], settings.animSpeed || 'normale'), 'nbrgv');
  const html = `<div class="shead"><h2>Réglages</h2><button class="x" data-close aria-label="Fermer">${ICON.close(15)}</button></div>
    ${sec('Thème', `<div class="chips">${[['papier', 'Papier'], ['nuit', 'Nuit'], ['cafe', 'Café']].map(([k, v]) => `<button class="chip" data-theme-set="${k}" aria-pressed="${t === k}">${v}</button>`).join('')}</div>`)}
    ${sec('Espacement des notes', nbNotch('data-nbgap', NB_GAPS.map(([k, v]) => [k, v]), settings.nbGap || 'normal'), 'nbrge')}
    <div class="nbrgrow">${sec('Animations de l’encre', `<div class="chips">${[['on', 'Normale'], ['encre', 'Encre'], ['off', 'Aucune']].map(([k, v]) => `<button class="chip" data-anim="${k}" aria-pressed="${settings.anim === k}">${v}</button>`).join('')}</div>`)}${speed}</div>
    ${nbSettingsExtra()}`;
  if (sheetKind === 'settings') { setSheet(html); return; }
  openSheet('settings', html);
}
document.head.insertAdjacentHTML('beforeend', `<style id="nb-reglages-app">
/* les curseurs à crans des Réglages : chaque mot centré sous son cran (P-H1) */
#sheet .nbrge .nbnotch { width: 300px; max-width: 100%; padding: 4px 0 2px; }
#sheet .nbrgv .nbnotch { width: 230px; max-width: 100%; padding: 4px 0 2px; }
#sheet .nbrge .nbntrack, #sheet .nbrge .nbnlabels, #sheet .nbrgv .nbntrack, #sheet .nbrgv .nbnlabels { margin: 0 calc(50% / var(--n)); }
#sheet .nbrge .nbnl, #sheet .nbrgv .nbnl { transform: translateX(-50%) !important; margin-left: 0 !important; }
#sheet .nbrge .nbnknob, #sheet .nbrgv .nbnknob { width: 12px; height: 12px; margin: -6px 0 0 -6px; }
#sheet .nbrge .nbnl:not(.on), #sheet .nbrgv .nbnl:not(.on) { opacity: .5; }
.nbrgrow { display: flex; align-items: flex-start; gap: 44px; margin-top: 20px; }
.nbrgrow > .sec { margin-top: 0; }
#app.phone .nbrgrow { display: grid; gap: 0; margin-top: 0; }
#app.phone .nbrgrow > .sec { margin-top: 20px; }
</style>`);
function nbRefreshSettings() { if (sheetKind === 'settings') { openSettings(); if (window.inkify) inkify(document.getElementById('sheet')); } }

/* ---------- les mises à jour ---------- */
let nbUpd = NBHost.update ? (NBHost.update.get() || { status: 'idle' }) : { status: 'idle' }, nbToldUpd = '';
function nbUpdateState() { return nbUpd; }
function nbOnUpdate(s) {
  nbUpd = s || { status: 'idle' }; nbRefreshSettings();
  const key = nbUpd.status + nbUpd.version;
  if (nbToldUpd === key) return;
  if (nbUpd.status === 'ready') { nbToldUpd = key; toast('La version ' + nbUpd.version + ' est prête.', nbUpd.light ? 'Recharger' : 'Redémarrer', () => NBHost.update.install()); }
  if (nbUpd.status === 'available') { nbToldUpd = key; toast('La version ' + nbUpd.version + ' est disponible.', 'Mettre à jour', () => NBHost.update.install()); }
}
if (NBHost.update) { Promise.resolve(NBHost.update.get()).then(nbOnUpdate); NBHost.update.onChange(nbOnUpdate); }

/* ---------- les gestes des Réglages ---------- */
document.addEventListener('click', e => {
  const q = s => e.target.closest(s);
  if (q('[data-nb-signin]')) NBSync.signIn();
  else if (q('[data-nb-signout]')) NBSync.signOut();
  else if (q('[data-nb-sync]')) NBSync.run();
  else if (q('[data-nb-check]')) { nbUpd = { status: 'checking' }; nbRefreshSettings(); Promise.resolve(NBHost.update.check()).then(s => s && nbOnUpdate(s)); }
  else if (q('[data-nb-install]')) NBHost.update.install();
  else if (q('[data-nbgap]')) { settings.nbGap = q('[data-nbgap]').dataset.nbgap; persist(); relayout(); openSettings(); if (window.inkify) inkify(document.getElementById('sheet')); }
});

/* ---------- la synchro automatique ---------- */
(async () => {
  if (!NBHost.google) return;
  await NBSync.info();
  NBSync.S.last = settings.nbLastSync || 0;
  if (!NBSync.S.account) return;
  setTimeout(NBSync.run, 1500);
})();
/* après une modification (pas après l'enregistrement fait par la synchro elle-même) */
NBHost.onSaved(() => { if (NBSync.S.account && !NBSync.S.busy && NBHost.getItem() !== NBSync.S.snap) NBSync.schedule(15000); });
setInterval(() => { if (document.visibilityState === 'visible') NBSync.run(); }, 4 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') NBSync.schedule(1000); });

/* ---------- Android : le bouton Retour, et la couleur de la barre du haut selon le thème ---------- */
/* renvoie vrai si quelque chose a été refermé ; sinon Android quitte l'app.
   D'abord ce qui flotte (pop-up, arc du +), puis ce qu'on est en train de faire (note modifiée sur place, panneau du
   formulaire, fenêtre, menu, modes autocollants et « arranger »), enfin on revient en arrière.
   Les noms nbPop, nbArrange… viennent de fichiers chargés après celui-ci : on les regarde au moment de l'appui. */
window.nbBack = function () {
  if (typeof nbPop !== 'undefined' && nbPop) { nbPopClose(); return true; }
  if (ARC.open) { closeArc(); return true; }
  if (INL.id) { endInline(); return true; }
  if (sheetKind === 'form' && form.panel) { closePanel(); refreshForm(); return true; }
  if (sheetKind) { closeSheet(); return true; }
  if (drawer.classList.contains('open')) { openDrawer(false); return true; }
  if (LS.mode) { LS.mode = false; LS.pop = false; LS.sel = null; updateLS(); return true; }
  if (typeof nbArrange !== 'undefined' && nbArrange) { nbArrange = false; nbRerender(); return true; }
  /* l'Atelier d'un chapitre ramène au chapitre ; un chapitre, à celui qui le contient (ou au livre) */
  if (state.view === 'tags' && state.nbAtChap && nodeById(state.nbAtChap)) { nbGoChap(state.nbAtChap); return true; }
  if (state.view === 'chap') { const c = nodeById(state.chap); if (c && c.parentId) { nbGoChap(c.parentId); return true; } }
  /* Notes griffonnées (et son « Où le ranger ? ») : ce n'est pas un livre, on revient à la bibliothèque */
  if ((state.view === 'draft' || state.view === 'tri') && state.nbDraftBook === 'b-griffonnees') { state.view = 'library'; render(); return true; }
  if (state.view !== 'library' && state.view !== 'book' && bookById(state.book) && state.book !== 'b-griffonnees') { state.view = 'book'; render(); return true; }
  if (state.view !== 'library') { state.view = 'library'; render(); return true; }
  return false;
};
function nbChrome() {
  if (!window.NBAndroid) return;
  const bg = getComputedStyle(document.getElementById('app')).getPropertyValue('--paper').trim() || '#fbfbf8';
  NBAndroid.call('chrome', { bg, dark: currentTheme() === 'nuit' });
}
const nbApply0 = applySettings;
applySettings = function () { nbApply0(); nbChrome(); };
nbChrome();

/* ---------- les intégrations : la vraie page, quand on touche l'écran ---------- */
/* l'adresse « à intégrer » des sites connus (une vidéo YouTube s'intègre par /embed/…), sinon l'adresse telle quelle */
function nbEmbedSrc(url) {
  let u; try { u = new URL(url); } catch (e) { return ''; }
  const h = u.hostname.replace(/^www\.|^m\./, '');
  if (h === 'youtu.be') return 'https://www.youtube-nocookie.com/embed/' + u.pathname.slice(1);
  if (/youtube\.com$/.test(h)) {
    const id = u.searchParams.get('v') || (u.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/) || [])[1];
    if (id) return 'https://www.youtube-nocookie.com/embed/' + id;
  }
  if (h === 'vimeo.com') { const id = (u.pathname.match(/\/(\d+)/) || [])[1]; if (id) return 'https://player.vimeo.com/video/' + id; }
  if (h === 'open.spotify.com' && !u.pathname.startsWith('/embed')) return 'https://open.spotify.com/embed' + u.pathname;
  if (h === 'dailymotion.com') { const id = (u.pathname.match(/\/video\/([^_/?]+)/) || [])[1]; if (id) return 'https://www.dailymotion.com/embed/video/' + id; }
  if (h === 'deezer.com') { const m = u.pathname.match(/\/(track|album|playlist)\/(\d+)/); if (m) return 'https://widget.deezer.com/widget/auto/' + m[1] + '/' + m[2]; }
  return u.href;
}
const nbEmbed0 = embedHTML;
embedHTML = function (b, seed) {
  const h = nbEmbed0(b, seed), src = nbEmbedSrc(b.url || '');
  return src ? h.replace('<div class="screen"', `<div class="screen" data-nb-embed="${esc(src)}"`) : h;
};
document.addEventListener('click', e => {
  const sc = e.target.closest('[data-nb-embed]'); if (!sc || sc.querySelector('iframe')) return;
  e.stopPropagation();
  const f = document.createElement('iframe');
  f.src = sc.dataset.nbEmbed; f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.style.cssText = 'position:absolute;inset:6px;width:calc(100% - 12px);height:calc(100% - 12px);border:0;z-index:2;background:transparent';
  const play = sc.querySelector('.play'); if (play) play.style.visibility = 'hidden';
  if (getComputedStyle(sc).position === 'static') sc.style.position = 'relative';
  sc.appendChild(f);
}, true);

/* ---------- ouvrir un fichier joint (toucher sa fiche) ---------- */
function nbFileOf(card) {
  const art = card.closest('article.note'), n = art && findNote(art.dataset.id); if (!n) return null;
  const b = n.blocks[0];
  if (b.t === 'file') return b;
  if (b.t === 'gallery') {
    const gi = card.closest('.gi'), car = card.closest('.k-car'), its = b.items || [];
    if (car) { const L = its.length; return its[((GALI[n.id] || 0) % L + L) % L]; }
    const all = Array.from(art.querySelectorAll('.gi'));
    return its[all.indexOf(gi)];
  }
  return null;
}
async function nbOpenFile(f) {
  if (!f || !f.data) { toast('Ce fichier n’est pas sur cet appareil.'); return; }
  try {
    if (window.grimoireDesktop && window.grimoireDesktop.openFile) await window.grimoireDesktop.openFile(f.name || 'fichier', f.data);
    else if (window.NBAndroid) await NBAndroid.call('openFile', f.name || 'fichier', f.mime || '', f.data);
    else { const a = document.createElement('a'); a.href = f.data; a.download = f.name || 'fichier'; a.click(); }
  } catch (e) { toast('Ce fichier ne peut pas être ouvert ici.'); }
}
document.addEventListener('click', e => {
  const card = e.target.closest('.k-file'); if (!card || e.target.closest('label, input')) return;
  const f = nbFileOf(card); if (!f) return;
  e.stopPropagation(); nbOpenFile(f);
}, true);
