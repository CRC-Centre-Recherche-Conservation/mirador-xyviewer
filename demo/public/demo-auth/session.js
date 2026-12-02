/**
 * Simulated IIIF Auth 1.0 sign-in, shared by every `<service>/login.html` and `token.html`.
 * The session is kept in this browser only; `demo-sw.js` reads it.
 */
(function () {
  // Short token, longer session: the token is renewed silently while the session lasts.
  var TOKEN_TTL_MS = 60000;
  var SESSION_TTL_MS = 3600000;
  var parts = location.pathname.split('/');
  var service = parts[parts.length - 2];
  var base = parts.slice(0, -2).join('/') + '/'; // …/demo-auth/
  var key = location.origin + base + 'session/' + service;
  function sessions() { return caches.open('demo-auth:' + base); }

  window.demoLogin = function () {
    return sessions()
      .then(function (c) { return c.put(key, new Response(String(Date.now() + SESSION_TTL_MS))); })
      .then(function () { window.close(); });
  };

  /** Token service: a token only with a live session, and only to this origin. */
  window.demoToken = function () {
    var message = { messageId: new URLSearchParams(location.search).get('messageId') };
    Promise.resolve()
      .then(sessions)
      .then(function (c) { return c.match(key); })
      .then(function (r) { return r ? r.text() : '0'; })
      .catch(function () { return '0'; })
      .then(function (expires) {
        if (Number(expires) > Date.now()) {
          message.accessToken = 'demo-token-' + service + '.' + (Date.now() + TOKEN_TTL_MS);
          message.expiresIn = TOKEN_TTL_MS / 1000;
        } else {
          message.error = 'missingCredentials';
        }
        (window.opener || window.parent).postMessage(message, location.origin);
      });
  };
})();
