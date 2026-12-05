'use strict';
/* SUITE SHELL — Suite Config (Admin) · shell/core.js ke globals use karta hai · index.html me isi order me load
 * Links sheet ke Cfg_ tabs (Apps, Teams, Modules, Lists, Settings) yahin se dekho / badlo — code ya sheet kholne ki zaroorat nahi.
 * Server: Litpax_Suite_Core → cfgGet / cfgSave / cfgDel */

  var CFG = { tab: 'Cfg_Teams', d: null, edit: null, q: '' };
  var CFG_TABS = [
    ['Cfg_Teams', 'Teams', 'Login dropdown aur har app ki teams. "Login User" bhara ho to team login screen par dikhti hai.'],
    ['Cfg_Modules', 'Modules', 'Har app ki screens ke naam, order aur kaunsi team ko default milti hai. Nayi screen sirf wahi jo code me bani ho.'],
    ['Cfg_Apps', 'Apps', 'Apps ke naam aur order (Org Setup, menu).'],
    ['Cfg_Lists', 'Lists', 'Dropdown lists — status, stages, categories. Ek list = ek naam, har value ek row.'],
    ['Cfg_Settings', 'Settings', 'Chhoti settings (Key = Value).']
  ];

  function cfgCall(action, data) { return authApi(action, data); }

  VIEWS.config = function () {
    var el = $('#view-config');
    el.innerHTML = '<div class="wrap"><div class="loading">Loading…</div></div>';
    cfgCall('cfgGet').then(function (d) { CFG.d = d; CFG.edit = null; cfgDraw(); })
      .catch(function (e) { el.innerHTML = '<div class="wrap"><div class="empty">' + esc(e.message) + '</div></div>'; });
  };

  function cfgTab() { return CFG.d.tabs[CFG.tab]; }
  function cfgInfo() { return CFG_TABS.filter(function (t) { return t[0] === CFG.tab; })[0]; }
  function cfgIsKey(k) { return (CFG.d.keys[CFG.tab] || []).indexOf(k) !== -1; }
  function cfgYesNo(k) { return CFG.d.yesno.indexOf(k) !== -1; }

  function cfgDraw() {
    var el = $('#view-config'), t = cfgTab(), info = cfgInfo(), q = CFG.q.toLowerCase();
    var rows = t.rows.filter(function (r) { return !q || t.head.some(function (h) { return String(r[h]).toLowerCase().indexOf(q) !== -1; }); });
    var canDel = CFG.d.deletable.indexOf(CFG.tab) !== -1;
    el.innerHTML = '<div class="wrap"><div class="card"><div class="card-h"><div class="tabs">' +
      CFG_TABS.map(function (x) { return '<div class="tab' + (CFG.tab === x[0] ? ' active' : '') + '" data-cfgtab="' + x[0] + '">' + x[1] + ' <span class="hint">' + CFG.d.tabs[x[0]].rows.length + '</span></div>'; }).join('') +
      '</div></div><div class="card-b"><div class="hint" style="margin-bottom:10px">' + esc(info[2]) + ' Badlaav har app me 5 minute me dikhta hai.</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><input id="cfgQ" placeholder="Search" value="' + esc(CFG.q) + '" style="max-width:240px">' +
      '<button class="btn btn-sm" id="cfgAdd" style="margin-left:auto">+ Add</button></div>' +
      '<div id="cfgForm"></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + t.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (r) {
        var off = r.Active && !/^(yes|y|true)$/i.test(r.Active);
        return '<tr' + (off ? ' style="opacity:.5"' : '') + '>' + t.head.map(function (h) { return '<td' + (cfgIsKey(h) ? ' class="mono"' : '') + '>' + esc(r[h]) + '</td>'; }).join('') +
          '<td style="white-space:nowrap"><button class="btn btn-sm" data-cfgedit="' + r._row + '">Edit</button>' +
          (canDel ? ' <button class="btn btn-sm" data-cfgdel="' + r._row + '">Delete</button>' : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="' + (t.head.length + 1) + '" class="muted">Kuch nahi mila.</td></tr>') +
      '</tbody></table></div></div></div></div>';
    $$('#view-config [data-cfgtab]').forEach(function (x) { x.onclick = function () { CFG.tab = x.dataset.cfgtab; CFG.edit = null; CFG.q = ''; cfgDraw(); }; });
    $('#cfgQ').oninput = function () { CFG.q = this.value; var p = this.selectionStart; cfgDraw(); var i = $('#cfgQ'); i.focus(); i.setSelectionRange(p, p); };
    $('#cfgAdd').onclick = function () { cfgOpen(0); };
    $$('#view-config [data-cfgedit]').forEach(function (b) { b.onclick = function () { cfgOpen(Number(b.dataset.cfgedit)); }; });
    $$('#view-config [data-cfgdel]').forEach(function (b) { b.onclick = function () { cfgDelete(Number(b.dataset.cfgdel)); }; });
    if (CFG.edit !== null) cfgOpen(CFG.edit);
  }

  /** Form: row = 0 → naya. Pehchaan wale columns (App, Team, Key …) purani row me band. */
  function cfgOpen(row) {
    CFG.edit = row;
    var t = cfgTab(), cur = row ? t.rows.filter(function (r) { return r._row === row; })[0] : null, v = cur || {};
    if (!cur && CFG.tab !== 'Cfg_Settings' && CFG.tab !== 'Cfg_Lists') v = { Active: 'Yes', Order: String(t.rows.length + 1) };
    if (!cur && CFG.tab === 'Cfg_Lists') v = { Active: 'Yes' };
    var apps = CFG.d.tabs.Cfg_Apps.rows.map(function (a) { return a.App; });
    var field = function (h) {
      var lock = cur && cfgIsKey(h) && !(CFG.tab === 'Cfg_Lists' && h === 'Value'), val = v[h] == null ? '' : v[h], id = 'cfgF_' + h.replace(/\W/g, '');
      var lbl = '<label class="lbl" for="' + id + '">' + esc(h) + '</label>';
      if (lock) return '<div class="field">' + lbl + '<input id="' + id + '" value="' + esc(val) + '" disabled></div>';
      if (cfgYesNo(h)) return '<div class="field">' + lbl + '<select id="' + id + '">' + ['Yes', 'No'].map(function (o) { return '<option' + ((/^(yes|y|true)$/i.test(val) ? 'Yes' : (val ? 'No' : 'Yes')) === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div>';
      if (h === 'App' && CFG.tab !== 'Cfg_Apps') return '<div class="field">' + lbl + '<select id="' + id + '">' + apps.map(function (a) { return '<option' + (a === val ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('') + '</select></div>';
      if (h === 'Key' && CFG.tab === 'Cfg_Modules') return '<div class="field">' + lbl + '<select id="' + id + '"></select></div>';
      if (h === 'Default Teams') return '<div class="field" style="grid-column:1/-1">' + lbl + '<div id="' + id + '" class="row" style="flex-wrap:wrap;gap:10px"></div></div>';
      if (h === 'Value' && CFG.tab === 'Cfg_Settings') return '<div class="field" style="grid-column:1/-1">' + lbl + '<textarea id="' + id + '" rows="3">' + esc(val) + '</textarea></div>';
      return '<div class="field">' + lbl + '<input id="' + id + '" value="' + esc(val) + '"' + (h === 'Order' ? ' inputmode="numeric"' : '') + '></div>';
    };
    $('#cfgForm').innerHTML = '<div class="card" style="margin-bottom:12px"><div class="card-b"><div class="card-t" style="margin-bottom:8px">' + (cur ? 'Edit' : 'Add') + ' — ' + esc(cfgInfo()[1]) + '</div>' +
      '<div class="grid g2">' + t.head.map(field).join('') + '</div>' +
      '<div class="row" style="gap:8px;margin-top:10px"><button class="btn" id="cfgSave">Save</button><button class="btn btn-sm" id="cfgCancel">Cancel</button></div></div></div>';
    if (CFG.tab === 'Cfg_Modules') {
      var appSel = $('#cfgF_App'), keySel = $('#cfgF_Key'), teamsBox = $('#cfgF_DefaultTeams');
      var fill = function () {
        var app = cur ? cur.App : appSel.value, have = {};
        CFG.d.tabs.Cfg_Modules.rows.forEach(function (m) { if (m.App === app) have[m.Key] = 1; });
        var code = (CFG.d.codeModules[app] || []).filter(function (m) { return cur ? m.k === cur.Key : !have[m.k]; });
        if (keySel) keySel.innerHTML = code.length ? code.map(function (m) { return '<option value="' + esc(m.k) + '"' + (cur && m.k === cur.Key ? ' selected' : '') + '>' + esc(m.k) + ' (' + esc(m.l) + ')</option>'; }).join('') : '<option value="">— is app ki saari screens list me hain —</option>';
        if (cur && keySel) keySel.disabled = true;
        var on = String(v['Default Teams'] || '').split(',').map(function (x) { return x.trim(); });
        var teams = CFG.d.tabs.Cfg_Teams.rows.filter(function (x) { return x.App === app; }).map(function (x) { return x.Team; });
        teamsBox.innerHTML = teams.length ? teams.map(function (tm) { return '<label class="row" style="gap:4px"><input type="checkbox" data-cfgteam="' + esc(tm) + '"' + (on.indexOf(tm) !== -1 ? ' checked' : '') + '> ' + esc(tm) + '</label>'; }).join('') : '<span class="hint">Is app ki koi team nahi</span>';
      };
      if (appSel && !cur) appSel.onchange = fill;
      fill();
    }
    $('#cfgCancel').onclick = function () { CFG.edit = null; $('#cfgForm').innerHTML = ''; };
    $('#cfgSave').onclick = function () {
      var vals = {}, btn = this;
      t.head.forEach(function (h) {
        if (h === 'Default Teams') { vals[h] = $$('#cfgForm [data-cfgteam]').filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.cfgteam; }).join(', '); return; }
        var e = $('#cfgF_' + h.replace(/\W/g, '')); vals[h] = e ? e.value : '';
      });
      busy(btn, true, 'Saving…');
      cfgCall('cfgSave', { tab: CFG.tab, row: row, values: JSON.stringify(vals) }).then(function () {
        toast('Saved — har app me 5 minute me dikhega', 'ok'); VIEWS.config();
      }).catch(function (e) { busy(btn, false); toast(e.message, 'bad'); });
    };
  }

  function cfgDelete(row) {
    var r = cfgTab().rows.filter(function (x) { return x._row === row; })[0];
    if (!r || !confirm('Delete karna hai?\n' + cfgTab().head.map(function (h) { return h + ': ' + r[h]; }).join('\n'))) return;
    cfgCall('cfgDel', { tab: CFG.tab, row: row }).then(function () { toast('Deleted', 'ok'); VIEWS.config(); })
      .catch(function (e) { toast(e.message, 'bad'); });
  }
