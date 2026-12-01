/**
 * Le script glissé dans la page avant qu'elle démarre (Android) : il crée window.NBAndroid,
 * le pont entre l'app (app/host.js, app/ext.js) et Android (Host.tsx), et permet à la page de lire
 * ses propres fichiers (file://), ce que fetch() ne sait pas faire dans une WebView.
 */
export function bridgeScript(appVersion: string): string {
  return `(function () {
  var seq = 0, waits = {}, on = { update: [], pause: [] };
  function call(op) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (res, rej) {
      var id = ++seq; waits[id] = { res: res, rej: rej };
      window.ReactNativeWebView.postMessage(JSON.stringify({ id: id, op: op, args: args }));
    });
  }
  var upd = { status: 'idle' };
  window.NBAndroid = {
    appVersion: ${JSON.stringify(appVersion)},
    call: call,
    _reply: function (id, ok, v) { var w = waits[id]; if (!w) return; delete waits[id]; ok ? w.res(v) : w.rej(new Error(v)); },
    _event: function (kind, v) {
      if (kind === 'update') upd = v;
      var r = (on[kind] || []).map(function (f) { try { return f(v); } catch (e) { } });
      if (kind === 'pause') Promise.all(r).then(function () { call('paused'); });
    },
    onPause: function (f) { on.pause.push(f); },
    update: {
      get: function () { return upd; },
      onChange: function (f) { on.update.push(f); return function () { on.update = on.update.filter(function (g) { return g !== f; }); }; },
      check: function () { return call('updateCheck'); },
      install: function () { call('updateInstall'); },
    },
    google: {
      info: function () { return call('googleInfo'); },
      signIn: function () { return call('googleSignIn'); },
      signOut: function () { return call('googleSignOut'); },
      request: function (r) { return call('googleRequest', r); },
    },
  };
  var f0 = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url, abs = new URL(url, location.href);
    if (abs.protocol !== 'file:') return f0.apply(this, arguments);
    /* après une mise à jour légère, les dessins restent ceux de l'APK */
    var live = abs.href.match(new RegExp('/web-live/[^/]+/((?:encre|menu/illustrations)/.*)$'));
    if (live) abs = new URL('file:///android_asset/web/' + live[1]);
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest();
      x.open('GET', abs.href); x.responseType = 'arraybuffer';
      x.onload = function () { res(new Response(x.response, { status: x.status && x.status !== 0 ? x.status : 200 })); };
      x.onerror = function () { rej(new TypeError('Chargement impossible : ' + abs.pathname)); };
      x.send();
    });
  };
})(); true;`;
}
