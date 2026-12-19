'use strict';
/* SUITE SHELL — Settings (Admin) · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------- Settings (Admin) — ERP GAS: Links sheet + ERP Users ---------- */
  VIEWS.settings = function () {
    var el = $('#view-settings');
    el.innerHTML = '<div class="wrap"><div class="loading">Loading settings…</div></div>';
    Promise.all([authApi('suiteLinks'), authApi('suiteUsers'),
                 authApi('suiteStaff').catch(function (e) { return { success: false, err: e.message }; })]).then(function (res) {
      var L = res[0], U = res[1];
      SET.U = U; SET.ST = res[2];
      var modeKeys = L.config.filter(function (c) { return /^MODE_/.test(c.key); });
      var other = L.config.filter(function (c) { return !/^MODE_/.test(c.key); });
      var html = '<div class="wrap">' +
        '<div class="notice">Start with every mode on SHADOW and compare with the manual entries. Switch one area to LIVE at a time, and set CUTOVER to the moment you switch.</div>' +
        '<div class="card"><div class="card-h"><div class="card-t">Automation modes</div></div><div class="tbl-wrap"><table class="tbl"><tbody>' +
        modeKeys.map(function (c) {
          return '<tr><td><b>' + esc(c.key) + '</b><div class="hint">' + esc(c.note) + '</div></td><td style="width:170px"><select data-key="' + esc(c.key) + '">' +
            ['OFF', 'SHADOW', 'LIVE'].map(function (m) { return '<option' + (m === c.value ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<div class="card"><div class="card-h"><div class="card-t">General</div></div><div class="tbl-wrap"><table class="tbl"><tbody>' +
        other.map(function (c) {
          return '<tr><td><b>' + esc(c.key) + '</b><div class="hint">' + esc(c.note) + '</div></td><td style="width:340px"><div class="row" style="flex-wrap:nowrap"><input data-key="' + esc(c.key) + '" value="' + esc(c.value) + '">' +
            '<button class="btn btn-sm" data-save="' + esc(c.key) + '">Save</button></div></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<div class="card"><div class="card-h"><div class="card-t">Connected apps</div></div><div class="tbl-wrap"><table class="tbl"><tbody>' +
        ['ERP', 'IMS', 'PLT', 'SOMS', 'SERVICE'].map(function (a) {
          var v = (L.urls || {})[a];
          return '<tr><td><b>' + a + '</b></td><td class="mono">' + (v ? esc(v) : '<span class="chip chip-bad">Not registered</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<div class="card"><div class="card-h"><div><div class="card-t">Team logins</div><div class="card-s">' +
          (U.central ? 'One login per team (sales, store, purchase…). People inside a team pick their own name + PIN (Staff below).' +
                       ' Job, IMS / SOMS / ERP role and PLT Supervisor here are used only for logins without an Org Setup job role. Org Setup decides for everyone else.'
                     : 'Users still come from the Opportunities (ERP) sheet. Run <b>suiteCentralSetup</b> once in the ERP script to move them here.') +
          '</div></div>' + (U.central ? '<button class="btn btn-sm btn-primary" id="userAdd">+ Add login</button>' : '') + '</div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>User</th><th>Active</th><th>Job</th><th></th></tr></thead><tbody>' +
        U.users.map(function (u) {
          return '<tr><td><b>' + esc(u.name) + '</b><div class="hint mono">' + esc(u.username) + '</div></td><td>' + (u.active ? '<span class="chip chip-ok">Yes</span>' : '<span class="chip chip-off">No</span>') +
            '</td><td>' + jobsOf(u).map(function (j) { return '<span class="chip">' + esc(JOBS[j].label) + '</span>'; }).join(' ') +
            '</td><td style="white-space:nowrap"><button class="btn btn-sm" data-edit="' + esc(u.username) + '">Edit</button>' +
            (U.central && u.username !== S.user.username ? ' <button class="btn btn-sm" data-udel="' + esc(u.username) + '">Delete</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div><div id="userForm"></div></div>' +
        staffCard(SET.ST) + workLogCard() + '</div>';
      el.innerHTML = html;
      staffWire(); workLogWire();
      if ($('#userAdd')) $('#userAdd').onclick = function () { userForm(null); };
      $$('#view-settings select[data-key]').forEach(function (x) { x.onchange = function () { saveCfg(x.dataset.key, x.value, x); }; });
      $$('#view-settings [data-save]').forEach(function (b) { b.onclick = function () { var i = $('#view-settings input[data-key="' + b.dataset.save + '"]'); saveCfg(b.dataset.save, i.value, b); }; });
      $$('#view-settings [data-edit]').forEach(function (b) { b.onclick = function () { userForm(U.users.filter(function (u) { return u.username === b.dataset.edit; })[0]); }; });
            $$('#view-settings [data-udel]').forEach(function (b) { b.onclick = function () { delRow(b, { kind: 'user', username: b.dataset.udel }, 'login "' + b.dataset.udel + '"'); }; });
    }).catch(function (e) { el.innerHTML = '<div class="wrap"><div class="notice bad">' + esc(e.message) + '</div></div>'; });
  };
  function saveCfg(key, value, el) {
    if (/^MODE_/.test(key) && value === 'LIVE' && !confirm(key + ' → LIVE\n\nThis will start writing into the apps through their existing actions. Continue?')) { VIEWS.settings(); return; }
    el.disabled = true;
    authApi('suiteSaveLink', { key: key, value: value }).then(function () { toast(key + ' saved', 'ok'); el.disabled = false; })
      .catch(function (e) { toast(e.message, 'bad'); el.disabled = false; });
  }
