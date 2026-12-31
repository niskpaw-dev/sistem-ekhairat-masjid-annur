/** auth.js: token admin (admin.html sahaja). Menghantar event 'session-expired' bila sesi tamat. */
(function () {
  'use strict';
  const KEY = window.AppConfig.TOKEN_STORAGE_KEY;
  let token = null;

  function saveToken(t) { token = t; try { sessionStorage.setItem(KEY, t); } catch (e) { /* mod peribadi */ } }
  function loadToken()  { try { token = sessionStorage.getItem(KEY); } catch (e) { token = null; } return token; }
  function clearToken() { token = null; try { sessionStorage.removeItem(KEY); } catch (e) { /* mod peribadi */ } }

  async function post(action, body) {
    try {
      return await window.Api.apiPost(action, Object.assign({}, body, { token }));
    } catch (e) {
      if (e.code === 'SESSION') {
        clearToken();
        window.dispatchEvent(new CustomEvent('session-expired'));
      }
      throw e;
    }
  }

  window.Auth = { saveToken, loadToken, clearToken, getToken: () => token, post };
})();
