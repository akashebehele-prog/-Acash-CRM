/**
 * ACash Calling CRM — backend (Google Apps Script)
 * Data lives in the Google Sheet this script is attached to.
 * One tab per table: Team, Leads, Calls, Reasons, Batches, Settings.
 */

var SCHEMA = {
  Team:     ['id', 'name', 'phone', 'pin', 'role', 'active', 'createdAt', 'callTarget', 'accountTarget'],
  Leads:    ['id', 'batchId', 'batchDate', 'name', 'phone', 'extra', 'assignedTo', 'stage', 'status',
             'lastReason', 'lastNote', 'lastCallAt', 'followUpAt', 'attempts', 'createdAt', 'updatedAt'],
  Calls:    ['id', 'time', 'at', 'leadId', 'callerId', 'callerName', 'leadName', 'phone', 'picked',
             'reasonId', 'reason', 'action', 'note', 'followUpAt', 'stageBefore'],
  Reasons:  ['id', 'label', 'picked', 'action', 'delayHours', 'color', 'sort'],
  Batches:  ['id', 'date', 'name', 'source', 'total', 'perMember', 'createdAt', 'createdBy'],
  Settings: ['key', 'value'],
  Accounts: ['id', 'date', 'phone', 'clientName', 'clientCode', 'memberId', 'memberName', 'leadId', 'verified',
             'source', 'createdAt', 'updatedAt'],
  Templates:['id', 'title', 'category', 'message', 'link', 'sort'],
  Tasks:    ['id', 'title', 'note', 'assignedTo', 'dueDate', 'done', 'doneAt', 'createdBy', 'createdAt']
};

var DEFAULT_TEMPLATES = [
  ['Dhan account opening link', 'Broker Link', 'Namaskar {name}, aapka Dhan demat account 5 minute me open ho jayega. Is link se open kijiye:', ''],
  ['Demo video', 'Demo Video', 'Namaskar {name}, account kaise open karna hai ye video dekhiye:', ''],
  ['Account re-open request', 'Account Closing', 'Namaskar {name}, aapka account close ho gaya hai. Is link se dobara open kar sakte hain:', ''],
  ['Group link', 'Group', 'Namaskar {name}, hamare free trading group me join kijiye:', ''],
  ['Course / product', 'Product / Course', 'Namaskar {name}, hamare course ki details:', '']
];

var NUMERIC = { callTarget: 1, accountTarget: 1, doneAt: 1, createdAt: 1, updatedAt: 1, lastCallAt: 1, followUpAt: 1, attempts: 1, at: 1, total: 1, delayHours: 1, sort: 1 };

var DEFAULT_REASONS = [
  ['Link sent',              true,  'followup', 24, '#2563eb'],
  ['Group link sent',        true,  'followup', 24, '#7c3aed'],
  ['Call back later',        true,  'followup', 2,  '#ea580c'],
  ['Call tomorrow',          true,  'followup', 24, '#d97706'],
  ['Account opened',         true,  'won',      0,  '#16a34a'],
  ['Account close request',  true,  'reopen',   48, '#be123c'],
  ['Account reopened',       true,  'won',      0,  '#059669'],
  ['Not interested',         true,  'lost',     0,  '#64748b'],
  ['Not picked',             false, 'followup', 3,  '#dc2626'],
  ['Switched off / busy',    false, 'followup', 4,  '#b91c1c'],
  ['Wrong number',           false, 'lost',     0,  '#475569']
];

var DEFAULT_SETTINGS = {
  appName: 'ACash Calling CRM',
  adminPin: '1234',
  waTemplate: 'Namaskar {name}, ACash kadun bolto. Account opening link: ',
  defCallTarget: '50',
  defAccountTarget: '30'
};

/* ---------------- Web app entry ---------------- */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(getSetting_('appName') || 'ACash Calling CRM')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Run this once from the editor (Run ▶ setup) to create all tabs. */
function setup() {
  setup_();
  Logger.log('Setup done. Sheet: ' + ss_().getUrl());
}

/* ---------------- Storage helpers ---------------- */

function ss_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SS_ID');
  if (id) return SpreadsheetApp.openById(id);
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) active = SpreadsheetApp.create('ACash Calling CRM — Data');
  props.setProperty('SS_ID', active.getId());
  return active;
}

function sh_(name) {
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    var cols = SCHEMA[name];
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#0a192f').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}

function readAll_(name) {
  var sh = sh_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var cols = SCHEMA[name];
  var values = sh.getRange(2, 1, last - 1, cols.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (r[0] === '' || r[0] === null) continue;
    var o = { _row: i + 2 };
    for (var j = 0; j < cols.length; j++) {
      var c = cols[j], v = r[j];
      if (v instanceof Date) v = (c === 'batchDate' || c === 'date') ? Utilities.formatDate(v, tz_(), 'yyyy-MM-dd') : v.getTime();
      else if (NUMERIC[c]) v = (v === '' || v === null) ? '' : Number(v);
      else v = (v === null || v === undefined) ? '' : String(v);
      o[c] = v;
    }
    out.push(o);
  }
  return out;
}

function rowOf_(name, o) {
  return SCHEMA[name].map(function (c) { var v = o[c]; return (v === undefined || v === null) ? '' : v; });
}

function append_(name, objs) {
  if (!objs.length) return;
  var sh = sh_(name);
  var cols = SCHEMA[name];
  var start = sh.getLastRow() + 1;
  var range = sh.getRange(start, 1, objs.length, cols.length);
  range.setNumberFormat('@');
  range.setValues(objs.map(function (o) { return rowOf_(name, o); }));
}

function writeRow_(name, o) {
  sh_(name).getRange(o._row, 1, 1, SCHEMA[name].length).setValues([rowOf_(name, o)]);
}

/** Rewrite a whole table (used for deletes). */
function rewrite_(name, objs) {
  var sh = sh_(name);
  var cols = SCHEMA[name];
  var last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, cols.length).clearContent();
  if (objs.length) {
    var range = sh.getRange(2, 1, objs.length, cols.length);
    range.setNumberFormat('@');
    range.setValues(objs.map(function (o) { return rowOf_(name, o); }));
  }
}

function uid_(prefix) {
  return (prefix || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function tz_() { return Session.getScriptTimeZone() || 'Asia/Kolkata'; }

function bool_(v) { return v === true || v === 'TRUE' || v === 'true' || v === 'Yes' || v === 'yes' || v === 1 || v === '1'; }

function phoneKey_(p) { var d = String(p || '').replace(/\D/g, ''); return d.slice(-10); }

function getSetting_(key) {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('set_' + key);
  if (hit !== null) return hit;
  var rows = readAll_('Settings');
  var val = DEFAULT_SETTINGS[key] || '';
  rows.forEach(function (r) { if (r.key === key) val = r.value; });
  cache.put('set_' + key, String(val), 600);
  return val;
}

function setSetting_(key, value) {
  var rows = readAll_('Settings');
  var row = null;
  rows.forEach(function (r) { if (r.key === key) row = r; });
  if (row) { row.value = String(value); writeRow_('Settings', row); }
  else append_('Settings', [{ key: key, value: String(value) }]);
  CacheService.getScriptCache().remove('set_' + key);
}

function bump_() {
  var p = PropertiesService.getScriptProperties();
  var v = Number(p.getProperty('VER') || 0) + 1;
  p.setProperty('VER', String(v));
  return v;
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { var r = fn(); bump_(); return r; }
  finally { lock.releaseLock(); }
}

function ensureHeaders_(name) {
  var sh = sh_(name), cols = SCHEMA[name];
  var have = sh.getRange(1, 1, 1, cols.length).getValues()[0];
  if (have.join('|') !== cols.join('|')) {
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#0a192f').setFontColor('#ffffff');
  }
}

function setup_() {
  Object.keys(SCHEMA).forEach(ensureHeaders_);
  if (!readAll_('Templates').length) {
    append_('Templates', DEFAULT_TEMPLATES.map(function (t, i) {
      return { id: uid_('w'), title: t[0], category: t[1], message: t[2], link: t[3], sort: i + 1 };
    }));
  }
  if (!readAll_('Reasons').length) {
    append_('Reasons', DEFAULT_REASONS.map(function (r, i) {
      return { id: uid_('r'), label: r[0], picked: r[1] ? 'Yes' : 'No', action: r[2], delayHours: r[3], color: r[4], sort: i + 1 };
    }));
  }
  var existing = {};
  readAll_('Settings').forEach(function (r) { existing[r.key] = 1; });
  var add = [];
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) { if (!existing[k]) add.push({ key: k, value: DEFAULT_SETTINGS[k] }); });
  append_('Settings', add);
  var ss = ss_();
  var s1 = ss.getSheetByName('Sheet1');
  if (s1 && ss.getSheets().length > 1 && s1.getLastRow() === 0) ss.deleteSheet(s1);
  PropertiesService.getScriptProperties().setProperty('SETUP_V', '3');
}

function ensureSetup_() {
  if (PropertiesService.getScriptProperties().getProperty('SETUP_V') !== '3') {
    var lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try { if (PropertiesService.getScriptProperties().getProperty('SETUP_V') !== '3') setup_(); }
    finally { lock.releaseLock(); }
  }
}

/* ---------------- Auth ---------------- */

function auth_(token) {
  if (!token || !token.uid) throw new Error('AUTH');
  if (token.uid === 'admin') {
    if (String(token.pin) === String(getSetting_('adminPin'))) return { id: 'admin', name: 'Admin', role: 'admin' };
    throw new Error('AUTH');
  }
  var m = null;
  readAll_('Team').forEach(function (t) { if (t.id === token.uid) m = t; });
  if (!m || !bool_(m.active) || String(m.pin) !== String(token.pin)) throw new Error('AUTH');
  return { id: m.id, name: m.name, role: m.role === 'admin' ? 'admin' : 'caller' };
}

function isAdmin_(u) { return u && u.role === 'admin'; }
function needAdmin_(u) { if (!isAdmin_(u)) throw new Error('Only admin can do this'); }

function publicMember_(m, admin) {
  var o = { id: m.id, name: m.name, phone: m.phone, role: m.role || 'caller', active: bool_(m.active),
            callTarget: Number(m.callTarget) || 0, accountTarget: Number(m.accountTarget) || 0 };
  if (admin) o.pin = m.pin;
  return o;
}

function compactLead_(l) {
  var extra = {};
  try { extra = l.extra ? JSON.parse(l.extra) : {}; } catch (e) { extra = {}; }
  return {
    id: l.id, batchId: l.batchId, batchDate: l.batchDate, name: l.name, phone: l.phone, extra: extra,
    assignedTo: l.assignedTo, stage: l.stage, status: l.status, lastReason: l.lastReason, lastNote: l.lastNote,
    lastCallAt: l.lastCallAt, followUpAt: l.followUpAt, attempts: l.attempts || 0, createdAt: l.createdAt
  };
}

function compactCall_(c) {
  return { id: c.id, at: c.at, leadId: c.leadId, callerId: c.callerId, callerName: c.callerName, leadName: c.leadName,
           phone: c.phone, picked: c.picked, reasonId: c.reasonId, reason: c.reason, action: c.action, note: c.note,
           followUpAt: c.followUpAt, stageBefore: c.stageBefore };
}

/* ---------------- Single API entry point ---------------- */

function api(action, token, p) {
  try {
    ensureSetup_();
    var publicActions = { publicTeam: 1, ver: 1 };
    var user = publicActions[action] ? null : auth_(token);
    var fn = API[action];
    if (!fn) throw new Error('Unknown action: ' + action);
    return { ok: true, data: fn(p || {}, user) };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

var API = {

  ver: function () {
    return Number(PropertiesService.getScriptProperties().getProperty('VER') || 0);
  },

  publicTeam: function () {
    var list = readAll_('Team').filter(function (t) { return bool_(t.active); })
      .map(function (t) { return { id: t.id, name: t.name }; });
    return { appName: getSetting_('appName'), team: list };
  },

  boot: function (p, u) {
    var admin = isAdmin_(u);
    return {
      user: u,
      team: readAll_('Team').map(function (m) { return publicMember_(m, admin); }),
      reasons: readAll_('Reasons').sort(function (a, b) { return a.sort - b.sort; }).map(function (r) {
        return { id: r.id, label: r.label, picked: bool_(r.picked), action: r.action || 'none', delayHours: Number(r.delayHours) || 0, color: r.color || '#2563eb', sort: r.sort };
      }),
      templates: readAll_('Templates').sort(function (a, b) { return a.sort - b.sort; }).map(function (t) {
        return { id: t.id, title: t.title, category: t.category, message: t.message, link: t.link };
      }),
      settings: {
        appName: getSetting_('appName'),
        waTemplate: getSetting_('waTemplate'),
        defCallTarget: Number(getSetting_('defCallTarget')) || 0,
        defAccountTarget: Number(getSetting_('defAccountTarget')) || 0,
        sheetUrl: admin ? ss_().getUrl() : ''
      },
      ver: API.ver()
    };
  },

  /** Leads of one upload day (calling tab). */
  calling: function (p, u) {
    var admin = isAdmin_(u);
    var who = admin ? (p.callerId || '') : u.id;
    var leads = readAll_('Leads').filter(function (l) {
      if (l.batchDate !== p.date) return false;
      if (who && l.assignedTo !== who) return false;
      return true;
    });
    return leads.map(compactLead_);
  },

  /** Follow-up or reopen pipeline. */
  pipeline: function (p, u) {
    var admin = isAdmin_(u);
    var who = admin ? (p.callerId || '') : u.id;
    return readAll_('Leads').filter(function (l) {
      return l.stage === p.stage && (!who || l.assignedTo === who);
    }).map(compactLead_);
  },

  search: function (p, u) {
    var q = String(p.q || '').toLowerCase().trim();
    if (q.length < 3) return [];
    var admin = isAdmin_(u);
    var digits = q.replace(/\D/g, '');
    return readAll_('Leads').filter(function (l) {
      if (!admin && l.assignedTo !== u.id) return false;
      if (digits.length >= 4 && String(l.phone).replace(/\D/g, '').indexOf(digits) >= 0) return true;
      return String(l.name).toLowerCase().indexOf(q) >= 0;
    }).slice(0, 50).map(compactLead_);
  },

  leadDetail: function (p, u) {
    var lead = null;
    readAll_('Leads').forEach(function (l) { if (l.id === p.leadId) lead = l; });
    if (!lead) throw new Error('Lead not found');
    if (!isAdmin_(u) && lead.assignedTo !== u.id) throw new Error('Not your lead');
    var calls = readAll_('Calls').filter(function (c) { return c.leadId === p.leadId; })
      .sort(function (a, b) { return b.at - a.at; }).map(compactCall_);
    return { lead: compactLead_(lead), calls: calls };
  },

  logCall: function (p, u) {
    return withLock_(function () {
      var reasons = readAll_('Reasons');
      var reason = null;
      reasons.forEach(function (r) { if (r.id === p.reasonId) reason = r; });
      if (!reason) throw new Error('Select a reason');
      var lead = null;
      readAll_('Leads').forEach(function (l) { if (l.id === p.leadId) lead = l; });
      if (!lead) throw new Error('Lead not found');
      if (!isAdmin_(u) && lead.assignedTo !== u.id) throw new Error('Not your lead');

      var now = Date.now();
      var before = lead.stage;
      var delay = Number(reason.delayHours) || 0;
      var fu = Number(p.followUpAt) || (now + delay * 3600000);

      lead.attempts = (Number(lead.attempts) || 0) + 1;
      lead.lastReason = reason.label;
      lead.lastNote = p.note || '';
      lead.lastCallAt = now;
      lead.updatedAt = now;

      switch (reason.action) {
        case 'followup':
          // a lead already in the re-open pipeline stays there until it is re-opened or closed
          lead.stage = before === 'reopen' ? 'reopen' : 'followup';
          lead.status = before === 'reopen' ? 'Reopen pending' : 'Follow-up';
          lead.followUpAt = fu; break;
        case 'reopen':
          lead.stage = 'reopen'; lead.status = 'Reopen pending'; lead.followUpAt = fu; break;
        case 'won':
          lead.stage = 'done'; lead.status = 'Converted'; lead.followUpAt = ''; break;
        case 'lost':
          lead.stage = 'done'; lead.status = 'Closed'; lead.followUpAt = ''; break;
        default:
          lead.stage = 'done'; lead.status = reason.label; lead.followUpAt = '';
      }
      writeRow_('Leads', lead);

      var call = {
        id: uid_('c'), time: Utilities.formatDate(new Date(now), tz_(), 'dd-MM-yyyy HH:mm'), at: now,
        leadId: lead.id, callerId: u.id, callerName: u.name, leadName: lead.name, phone: lead.phone,
        picked: bool_(reason.picked) ? 'Yes' : 'No', reasonId: reason.id, reason: reason.label, action: reason.action,
        note: p.note || '', followUpAt: lead.followUpAt, stageBefore: before
      };
      append_('Calls', [call]);
      if (reason.action === 'won') {
        upsertAccounts_([{ phone: lead.phone, clientName: lead.name, date: Utilities.formatDate(new Date(now), tz_(), 'yyyy-MM-dd'),
          memberId: lead.assignedTo === 'admin' ? u.id : (lead.assignedTo || u.id), leadId: lead.id, source: 'caller' }], false);
      }
      return { lead: compactLead_(lead), call: compactCall_(call) };
    });
  },

  history: function (p, u) {
    var admin = isAdmin_(u);
    var who = admin ? (p.callerId || '') : u.id;
    return readAll_('Calls').filter(function (c) {
      return c.at >= p.start && c.at < p.end && (!who || c.callerId === who);
    }).sort(function (a, b) { return b.at - a.at; }).map(compactCall_);
  },

  dashboard: function (p, u) {
    var admin = isAdmin_(u);
    var calls = readAll_('Calls').filter(function (c) {
      return c.at >= p.start && c.at < p.end && (admin || c.callerId === u.id);
    }).map(function (c) { return { callerId: c.callerId, picked: c.picked, reasonId: c.reasonId, reason: c.reason, action: c.action }; });
    var pending = {};
    readAll_('Leads').forEach(function (l) {
      if (!admin && l.assignedTo !== u.id) return;
      var k = l.assignedTo || '-';
      var o = pending[k] || (pending[k] = { calling: 0, todayCalling: 0, followDue: 0, followAll: 0, reopenDue: 0, reopenAll: 0 });
      if (l.stage === 'calling') { o.calling++; if (l.batchDate === p.date) o.todayCalling++; }
      if (l.stage === 'followup') { o.followAll++; if (l.followUpAt && l.followUpAt < p.end) o.followDue++; }
      if (l.stage === 'reopen') { o.reopenAll++; if (l.followUpAt && l.followUpAt < p.end) o.reopenDue++; }
    });
    var acc = [], accMonth = {};
    readAll_('Accounts').forEach(function (a) {
      if (!admin && a.memberId !== u.id) return;
      if (a.date >= p.from && a.date <= p.to) acc.push({ memberId: a.memberId, verified: a.verified === 'Yes' });
      if (p.month && String(a.date).indexOf(p.month) === 0) accMonth[a.memberId] = (accMonth[a.memberId] || 0) + 1;
    });
    var tasks = {};
    readAll_('Tasks').forEach(function (t) {
      if (t.done === 'Yes' || (!admin && t.assignedTo !== u.id)) return;
      tasks[t.assignedTo] = (tasks[t.assignedTo] || 0) + 1;
    });
    return { calls: calls, pending: pending, accounts: acc, accMonth: accMonth, tasks: tasks };
  },

  /* ----- Admin: upload ----- */

  sheetPreview: function (p, u) {
    needAdmin_(u);
    var ss;
    try { ss = SpreadsheetApp.openByUrl(p.url); }
    catch (e) { throw new Error('Could not open that sheet. Share it with the admin Google account first.'); }
    var sh = ss.getSheets()[0];
    if (p.tab) { var t = ss.getSheetByName(p.tab); if (t) sh = t; }
    var values = sh.getDataRange().getDisplayValues();
    return { title: ss.getName() + ' / ' + sh.getName(), rows: values.slice(0, 5001) };
  },

  importLeads: function (p, u) {
    needAdmin_(u);
    if (!p.date) throw new Error('Pick a date');
    var members = (p.memberIds || []).filter(function (x) { return x; });
    if (!members.length) throw new Error('Select at least one team member');
    return withLock_(function () {
      var seen = {};
      if (p.skipExisting) readAll_('Leads').forEach(function (l) { seen[phoneKey_(l.phone)] = 1; });
      var now = Date.now();
      var batchId = uid_('b');
      var out = [], skipped = 0, per = {};
      (p.rows || []).forEach(function (r) {
        var key = phoneKey_(r.phone);
        if (key.length < 6 || seen[key]) { skipped++; return; }
        seen[key] = 1;
        var assignee = members[out.length % members.length];
        per[assignee] = (per[assignee] || 0) + 1;
        out.push({
          id: uid_('l'), batchId: batchId, batchDate: p.date, name: String(r.name || '').trim() || 'Unknown',
          phone: String(r.phone).trim(), extra: r.extra ? JSON.stringify(r.extra) : '', assignedTo: assignee,
          stage: 'calling', status: 'New', lastReason: '', lastNote: '', lastCallAt: '', followUpAt: '',
          attempts: 0, createdAt: now, updatedAt: now
        });
      });
      append_('Leads', out);
      append_('Batches', [{ id: batchId, date: p.date, name: p.batchName || ('Upload ' + p.date), source: p.source || 'file',
        total: out.length, perMember: JSON.stringify(per), createdAt: now, createdBy: u.name }]);
      return { added: out.length, skipped: skipped, perMember: per, batchId: batchId };
    });
  },

  addLead: function (p, u) {
    needAdmin_(u);
    if (!p.phone) throw new Error('Phone is required');
    if (!p.assignedTo) throw new Error('Select who will call');
    return withLock_(function () {
      var now = Date.now();
      var lead = { id: uid_('l'), batchId: 'manual', batchDate: p.date, name: p.name || 'Unknown', phone: String(p.phone).trim(),
        extra: p.note ? JSON.stringify({ Note: p.note }) : '', assignedTo: p.assignedTo, stage: p.stage || 'calling',
        status: p.stage === 'reopen' ? 'Reopen pending' : (p.stage === 'followup' ? 'Follow-up' : 'New'),
        lastReason: '', lastNote: '', lastCallAt: '', followUpAt: p.stage && p.stage !== 'calling' ? (Number(p.followUpAt) || now) : '',
        attempts: 0, createdAt: now, updatedAt: now };
      append_('Leads', [lead]);
      return compactLead_(lead);
    });
  },

  batches: function (p, u) {
    needAdmin_(u);
    var leads = readAll_('Leads');
    var stats = {};
    leads.forEach(function (l) {
      var s = stats[l.batchId] || (stats[l.batchId] = { total: 0, pending: 0 });
      s.total++; if (l.stage === 'calling') s.pending++;
    });
    return readAll_('Batches').sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 60).map(function (b) {
      var per = {}; try { per = JSON.parse(b.perMember || '{}'); } catch (e) {}
      var s = stats[b.id] || { total: 0, pending: 0 };
      return { id: b.id, date: b.date, name: b.name, source: b.source, total: s.total, pending: s.pending, perMember: per, createdAt: b.createdAt, createdBy: b.createdBy };
    });
  },

  deleteBatch: function (p, u) {
    needAdmin_(u);
    return withLock_(function () {
      var keep = readAll_('Leads').filter(function (l) { return l.batchId !== p.batchId; });
      rewrite_('Leads', keep);
      rewrite_('Batches', readAll_('Batches').filter(function (b) { return b.id !== p.batchId; }));
      return true;
    });
  },

  /** Move open leads (not done) from one person to others, e.g. when someone leaves. */
  reassign: function (p, u) {
    needAdmin_(u);
    var targets = (p.toIds || []).filter(function (x) { return x && x !== p.fromId; });
    if (!targets.length) throw new Error('Select who gets the leads');
    return withLock_(function () { return reassign_(p.fromId, targets, p.stage); });
  },

  /* ----- Admin: team ----- */

  saveMember: function (p, u) {
    needAdmin_(u);
    if (!String(p.name || '').trim()) throw new Error('Name is required');
    if (!/^\d{4}$/.test(String(p.pin || ''))) throw new Error('PIN must be 4 digits');
    return withLock_(function () {
      var team = readAll_('Team');
      var m = null;
      team.forEach(function (t) { if (t.id === p.id) m = t; });
      if (!m) {
        m = { id: uid_('u'), createdAt: Date.now() };
        team.push(m);
      }
      m.name = String(p.name).trim(); m.phone = p.phone || ''; m.pin = String(p.pin);
      m.role = p.role === 'admin' ? 'admin' : 'caller'; m.active = p.active === false ? 'No' : 'Yes';
      m.callTarget = Number(p.callTarget) || 0; m.accountTarget = Number(p.accountTarget) || 0;
      if (m._row) writeRow_('Team', m); else append_('Team', [m]);
      return publicMember_(m, true);
    });
  },

  deleteMember: function (p, u) {
    needAdmin_(u);
    return withLock_(function () {
      var moved = 0;
      var targets = (p.reassignTo || []).filter(function (x) { return x && x !== p.id; });
      if (targets.length) moved = reassign_(p.id, targets, '').moved;
      rewrite_('Team', readAll_('Team').filter(function (t) { return t.id !== p.id; }));
      return { moved: moved };
    });
  },

  /* ----- Admin: reasons & settings ----- */

  saveReason: function (p, u) {
    needAdmin_(u);
    if (!String(p.label || '').trim()) throw new Error('Reason name is required');
    return withLock_(function () {
      var list = readAll_('Reasons');
      var r = null;
      list.forEach(function (x) { if (x.id === p.id) r = x; });
      if (!r) { r = { id: uid_('r'), sort: list.length + 1 }; }
      r.label = String(p.label).trim(); r.picked = p.picked ? 'Yes' : 'No';
      r.action = ['followup', 'reopen', 'won', 'lost', 'none'].indexOf(p.action) >= 0 ? p.action : 'none';
      r.delayHours = Number(p.delayHours) || 0; r.color = p.color || '#2563eb';
      if (r._row) writeRow_('Reasons', r); else append_('Reasons', [r]);
      return true;
    });
  },

  deleteReason: function (p, u) {
    needAdmin_(u);
    return withLock_(function () {
      rewrite_('Reasons', readAll_('Reasons').filter(function (r) { return r.id !== p.id; }));
      return true;
    });
  },

  moveReason: function (p, u) {
    needAdmin_(u);
    return withLock_(function () {
      var list = readAll_('Reasons').sort(function (a, b) { return a.sort - b.sort; });
      var i = -1;
      list.forEach(function (r, k) { if (r.id === p.id) i = k; });
      var j = i + (p.dir < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= list.length) return true;
      var t = list[i]; list[i] = list[j]; list[j] = t;
      list.forEach(function (r, k) { r.sort = k + 1; });
      rewrite_('Reasons', list);
      return true;
    });
  },

  saveSettings: function (p, u) {
    needAdmin_(u);
    return withLock_(function () {
      if (p.appName) setSetting_('appName', p.appName);
      if (p.waTemplate !== undefined) setSetting_('waTemplate', p.waTemplate);
      if (p.defCallTarget !== undefined) setSetting_('defCallTarget', Number(p.defCallTarget) || 0);
      if (p.defAccountTarget !== undefined) setSetting_('defAccountTarget', Number(p.defAccountTarget) || 0);
      if (p.adminPin) {
        if (!/^\d{4,6}$/.test(String(p.adminPin))) throw new Error('Admin PIN must be 4–6 digits');
        setSetting_('adminPin', String(p.adminPin));
      }
      return true;
    });
  },

  /* ----- Accounts opened (track record) ----- */

  accounts: function (p, u) {
    var admin = isAdmin_(u);
    var who = admin ? (p.memberId || '') : u.id;
    return readAll_('Accounts').filter(function (a) {
      if (who === '-') { if (a.memberId) return false; }
      else if (who && a.memberId !== who) return false;
      return a.date >= p.from && a.date <= p.to;
    }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.updatedAt - a.updatedAt; })
      .map(function (a) { return { id: a.id, date: a.date, phone: a.phone, clientName: a.clientName, clientCode: a.clientCode,
        memberId: a.memberId, memberName: a.memberName, verified: a.verified === 'Yes', source: a.source, leadId: a.leadId }; });
  },

  importAccounts: function (p, u) {
    needAdmin_(u);
    return withLock_(function () { return upsertAccounts_(p.rows || [], true, p.defaultDate); });
  },

  saveAccount: function (p, u) {
    needAdmin_(u);
    return withLock_(function () {
      var list = readAll_('Accounts');
      var a = null;
      list.forEach(function (x) { if (x.id === p.id) a = x; });
      if (!a) {
        if (!p.phone) throw new Error('Mobile is required');
        return upsertAccounts_([{ phone: p.phone, clientName: p.clientName, clientCode: p.clientCode, date: p.date,
          memberId: p.memberId, source: 'manual' }], !!p.verified, p.date);
      }
      if (p.memberId !== undefined) { a.memberId = p.memberId; a.memberName = memberName_(p.memberId); }
      if (p.date) a.date = p.date;
      if (p.verified !== undefined) a.verified = p.verified ? 'Yes' : 'No';
      a.updatedAt = Date.now();
      writeRow_('Accounts', a);
      return true;
    });
  },

  deleteAccount: function (p, u) {
    needAdmin_(u);
    return withLock_(function () {
      rewrite_('Accounts', readAll_('Accounts').filter(function (a) { return a.id !== p.id; }));
      return true;
    });
  },

  /* ----- WhatsApp library ----- */

  saveTemplate: function (p, u) {
    needAdmin_(u);
    if (!String(p.title || '').trim()) throw new Error('Title is required');
    return withLock_(function () {
      var list = readAll_('Templates');
      var t = null;
      list.forEach(function (x) { if (x.id === p.id) t = x; });
      if (!t) t = { id: uid_('w'), sort: list.length + 1 };
      t.title = String(p.title).trim(); t.category = p.category || 'Other'; t.message = p.message || ''; t.link = p.link || '';
      if (t._row) writeRow_('Templates', t); else append_('Templates', [t]);
      return true;
    });
  },

  deleteTemplate: function (p, u) {
    needAdmin_(u);
    return withLock_(function () {
      rewrite_('Templates', readAll_('Templates').filter(function (t) { return t.id !== p.id; }));
      return true;
    });
  },

  /* ----- Tasks ----- */

  tasks: function (p, u) {
    var admin = isAdmin_(u);
    var who = admin ? (p.memberId || '') : u.id;
    var weekAgo = Date.now() - 7 * 86400000;
    return readAll_('Tasks').filter(function (t) {
      if (who && t.assignedTo !== who) return false;
      return t.done !== 'Yes' || (Number(t.doneAt) || 0) > weekAgo;
    }).sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0; })
      .map(function (t) { return { id: t.id, title: t.title, note: t.note, assignedTo: t.assignedTo, dueDate: t.dueDate,
        done: t.done === 'Yes', doneAt: t.doneAt, createdBy: t.createdBy }; });
  },

  saveTask: function (p, u) {
    if (!String(p.title || '').trim()) throw new Error('Write the task');
    return withLock_(function () {
      var targets = [u.id];
      if (isAdmin_(u)) {
        if (p.assignedTo === 'all') targets = readAll_('Team').filter(function (t) { return bool_(t.active) && t.role !== 'admin'; }).map(function (t) { return t.id; });
        else if (p.assignedTo) targets = [p.assignedTo];
      }
      var now = Date.now();
      append_('Tasks', targets.map(function (id) {
        return { id: uid_('t'), title: String(p.title).trim(), note: p.note || '', assignedTo: id, dueDate: p.dueDate || '',
          done: 'No', doneAt: '', createdBy: u.name, createdAt: now };
      }));
      return targets.length;
    });
  },

  toggleTask: function (p, u) {
    return withLock_(function () {
      var t = null;
      readAll_('Tasks').forEach(function (x) { if (x.id === p.id) t = x; });
      if (!t) throw new Error('Task not found');
      if (!isAdmin_(u) && t.assignedTo !== u.id) throw new Error('Not your task');
      t.done = p.done ? 'Yes' : 'No'; t.doneAt = p.done ? Date.now() : '';
      writeRow_('Tasks', t);
      return true;
    });
  },

  deleteTask: function (p, u) {
    return withLock_(function () {
      var list = readAll_('Tasks');
      var t = null;
      list.forEach(function (x) { if (x.id === p.id) t = x; });
      if (!t) return true;
      if (!isAdmin_(u) && t.createdBy !== u.name) throw new Error('Only admin can delete this task');
      rewrite_('Tasks', list.filter(function (x) { return x.id !== p.id; }));
      return true;
    });
  }
};

function memberName_(id) {
  if (!id) return '';
  var n = '';
  readAll_('Team').forEach(function (t) { if (t.id === id) n = t.name; });
  return n;
}

/**
 * Add or update account-opening records, one per mobile number.
 * Rows from the admin's upload are "verified"; rows from a caller's "Account opened" reason are not.
 * Matching: member column (by name) → else the caller the lead was assigned to.
 */
function upsertAccounts_(rows, verified, defaultDate) {
  var team = readAll_('Team');
  var byName = {}, byId = {};
  team.forEach(function (t) { byName[String(t.name).toLowerCase().trim()] = t; byId[t.id] = t; });
  var leadByPhone = {};
  readAll_('Leads').forEach(function (l) {
    var k = phoneKey_(l.phone);
    if (!leadByPhone[k] || l.updatedAt > leadByPhone[k].updatedAt) leadByPhone[k] = l;
  });
  var all = readAll_('Accounts');
  var byPhone = {};
  all.forEach(function (a) { byPhone[phoneKey_(a.phone)] = a; });
  var now = Date.now(), added = [], updated = 0, matched = 0, unmatched = 0, skipped = 0, leadsDone = [];
  rows.forEach(function (r) {
    var key = phoneKey_(r.phone);
    if (key.length < 6) { skipped++; return; }
    var memberId = r.memberId || '';
    if (!memberId && r.member) { var m = byName[String(r.member).toLowerCase().trim()]; if (m) memberId = m.id; }
    var lead = leadByPhone[key];
    if (!memberId && lead && lead.assignedTo) memberId = lead.assignedTo;
    var a = byPhone[key];
    if (a) {
      if (memberId && (!a.memberId || r.member || r.memberId)) a.memberId = memberId;
      if (r.clientName && !a.clientName) a.clientName = r.clientName;
      if (r.clientCode) a.clientCode = r.clientCode;
      if (r.date && verified) a.date = r.date;
      if (verified) { a.verified = 'Yes'; a.source = a.source === 'caller' ? 'caller+upload' : a.source; }
      a.memberName = byId[a.memberId] ? byId[a.memberId].name : '';
      a.updatedAt = now;
      if (a._row) { writeRow_('Accounts', a); updated++; }
    } else {
      a = { id: uid_('a'), date: r.date || defaultDate || Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'), phone: String(r.phone).trim(),
        clientName: r.clientName || (lead ? lead.name : ''), clientCode: r.clientCode || '', memberId: memberId,
        memberName: byId[memberId] ? byId[memberId].name : '', leadId: r.leadId || (lead ? lead.id : ''),
        verified: verified ? 'Yes' : 'No', source: r.source || 'upload', createdAt: now, updatedAt: now };
      byPhone[key] = a; added.push(a);
    }
    if (a.memberId) matched++; else unmatched++;
    if (verified && lead && lead.stage !== 'done') leadsDone.push(lead);
  });
  append_('Accounts', added);
  leadsDone.forEach(function (l) { l.stage = 'done'; l.status = 'Converted'; l.followUpAt = ''; l.updatedAt = now; writeRow_('Leads', l); });
  return { added: added.length, updated: updated, matched: matched, unmatched: unmatched, skipped: skipped };
}

function reassign_(fromId, targets, stage) {
  var leads = readAll_('Leads');
  var moved = 0;
  leads.forEach(function (l) {
    if (l.assignedTo !== fromId || l.stage === 'done') return;
    if (stage && l.stage !== stage) return;
    l.assignedTo = targets[moved % targets.length];
    l.updatedAt = Date.now();
    moved++;
  });
  if (moved) rewrite_('Leads', leads);
  return { moved: moved };
}
