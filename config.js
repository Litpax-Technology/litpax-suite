/* =============================================================
 * Litpax Suite — EK HI CONFIG (poore repo ki sirf yahi config file hai)
 * Shell, ERP, IMS, PLT, SOMS — sab pages yahi file load karte hain.
 * Har app ka GAS deploy karke uska /exec URL neeche paste karo. Bas.
 * ============================================================= */
/* Suite Config (Links → Cfg_Lists / Cfg_Settings) — login ke baad shell sessionStorage 'suite_cfg' me rakhta hai.
 * Saari apps isi se padhti hain. Na mile → def. */
function suiteCfg_() { try { return JSON.parse(sessionStorage.getItem('suite_cfg') || 'null') || {}; } catch (e) { return {}; } }
function suiteCfgList(name, def) { var l = (suiteCfg_().lists || {})[name]; return l && l.length ? l.slice() : (def || []); }
function suiteCfgSetting(key, def) { var v = (suiteCfg_().settings || {})[key]; return v === undefined || v === '' ? def : v; }

window.SUITE = {
  ERP_URL:  'https://script.google.com/macros/s/AKfycbyWSndS1PUQRvn_r3OasopSDkp3X4oV7eqSSnp7Ag-nDXi1Yx0rBQBxqYOwT0EaT9AR/exec',
  IMS_URL:  'https://script.google.com/macros/s/AKfycbxIptCAwf6KDd1NnNKDfWE7FN6L7brjf1aGqt2p3bV7NTL8mjdq3BZ0XYQyCh3wPoQhBA/exec',
  PLT_URL:  'https://script.google.com/macros/s/AKfycbxPcHcPl73pZkFYuJmFsmsTn8VWig4SDXDrBEVQh2vIB3IQiwMokl_VIM27CTNzbJ8dCg/exec',
  SOMS_URL: 'https://script.google.com/macros/s/AKfycbyk9n_uloPDxUqFuxsDpv2UQrIXl3IdR2ykVXjKoiFqKmGh06wyseosW7Tao2RApMLr-A/exec',
  SERVICE_URL: 'https://script.google.com/macros/s/AKfycbxh-0G4oZBypWCM0tKEeezfAw3tjmk64l-7d43YYMvZGxWa-RHs3QJRgWXtJVsO4UBZgA/exec',
  REPLACE_URL: 'https://script.google.com/macros/s/AKfycbwFbTIh1uQJRdFgLS7InTuFkaibKsmmjw6OJSxTewM3K29EwlFbLNbfnTtvjMuYsphwKQ/exec',   // Litpax_Suite_Replacement GAS /exec (Advance Replacement app)
  AGENT_URL: 'https://script.google.com/macros/s/AKfycbzd7waNdIWs6BKoBdFKM955rvpcXa3cm6itVODHKt70c_tKNc38wNjwk3RM5lwg4KnD/exec',     // Litpax_Suite_AGENT GAS /exec (Ask Litpax)
  CASH_URL:  'https://script.google.com/macros/s/AKfycbyqXaziVV7zcxAwcUhkEzzEqGbl2OOqWZb_lCl1SNZCywSQQZd1q_JtAKoDwfZrEYp0/exec',   // Cash Ledger GAS
  TASKS_URL: 'https://script.google.com/macros/s/AKfycbytVoVGdriKx8bWCFyg4LJ_JTxPRdswU0QYga4J_PsaBMf5A2q1bXhcu-2nar2CUQTo/exec',   // Company Tasks GAS
    CORE_URL:  'https://script.google.com/macros/s/AKfycbw1IoJJT18rSu8clvb2OMUhfXqkiLPhhc5vxfHdIURcUnfc5fntC3MSQs5b-rH_YyKl8w/exec',   // Litpax_Suite_Core GAS /exec (login). Khaali = login purane ERP se
  EMP_URL:   'https://script.google.com/macros/s/AKfycbyBV17XGxWTolI57jtuMELkT8JUCG4_wkV4m6uwb6Y4O50t5PMFB2Wgq_YKkIgMb6iW/exec',   // Employee (My Space) GAS — public /exec, access = Anyone

  APP_NAME: 'Litpax Suite',
  TIMEOUT_MS: 45000,

  // PLT scan station settings
  PLT: {
    FLOOR: 'Floor-1',            // is PC ka floor / unit — har scan row me jaata hai
    POLL_MS: 15000,              // admin dashboard refresh (0 = band)
    LOG_LIMIT: 3000,             // load par kitni recent scan rows
    ENFORCE_SEQUENCE: false,     // station order galat ho to warning
    STAFF_ROLES: ['Operator', 'Line Supervisor', 'FG Incharge', 'Dispatch'],
    REQUIRE_ROLE: false,         // true = bina role wala employee sign-in nahi kar sakta
    OFFICE_TABS: {
      Admin:      ['dashboard', 'employees', 'labels', 'manual', 'setup', 'cards'],
      Supervisor: ['dashboard', 'employees', 'labels', 'manual'],
      Dispatch:   ['dashboard']
    }
  },

  // Suite ke sidebar me khulne wale apps
  MODULES: {
    erp:      { label: 'ERP',             path: 'erp/app.html' },
    ims:      { label: 'Inventory (IMS)', path: 'ims/index.html' },
    pltScan:  { label: 'Line Scan',       path: 'plt/index.html' },
    plt2W:    { label: '2 Wheeler Line',  path: 'plt/index.html?hall=2%20Wheeler' },
    pltAdmin: { label: 'Battery Production', path: 'plt/admin.html' },
    soms:     { label: 'Store Orders',    path: 'soms/index.html' },
    pltPack:  { label: 'Battery Packing', path: 'plt/index.html?mode=packing' },
    cash:     { label: 'Cash Ledger',     path: 'cash/index.html' },
    tasks:    { label: 'Company Tasks',   path: 'tasks/index.html' },
    me:       { label: 'Employee Requests', path: 'emp/index.html' },
    service:  { label: 'Service Hub',     path: 'service/index.html' },
    agent:    { label: 'Ask Litpax',      path: 'agent/index.html' }
  },

  // System Showcase — sirf Admin: sidebar ke neeche ▶ button se bade player me khulta hai
  SHOWCASE: {
    URL: 'https://litpax-technology.github.io/Slide-Show/'
  },


  // Service Hub settings (service/ ke saare pages yahi padhte hain)
  SERVICE: {
    JSONP_TIMEOUT_MS: 25000,
    POST_TIMEOUT_MS: 90000,      // builty upload / Mark Received
    BUILTY_MAX_MB: 5,
    CACHE_TTL_MS: 60000,

    // nav = sidebar items for the role (the first one opens after login)
    ROLES: {
      attendant: { label: 'Call Attendant', icon: '📞', nav: ['newTicket', 'tracker'] },
      service:   { label: 'Service Team',   icon: '🎧', nav: ['tickets', 'tracker', 'newTicket', 'dispatch'] },
      repair:    { label: 'Repair Team',    icon: '🔧', nav: ['board', 'dispatch', 'tickets'] },
      admin:     { label: 'Admin',          icon: '👑', nav: ['tickets', 'tracker', 'newTicket', 'board', 'dispatch', 'masters', 'settings'] },
      replace:   { label: 'Advance Replacement', icon: '🔁', nav: ['replace'] }   // Service Hub ka role nahi, sirf Replacement (Sales / Production)
    },

    // ⚠️ Keep in sync with ROLE_PERMS in Code.gs
    PERMS: {
      attendant: ['create'],
      service:   ['create', 'service', 'dispatch'],
      repair:    ['repair', 'dispatch'],
      admin:     ['create', 'service', 'repair', 'dispatch', 'admin'],
      replace:   []
    },

    // ⚠️ Must EXACTLY match PURCHASE_AGE in Code.gs
    PURCHASE_AGE: ['Less than 6 months', '6 months - 1 year', 'More than 1 year'],

    // ⚠️ Must EXACTLY match REPAIR_STAGES in Code.gs (same order) — last = Final QC & Pack
    STAGES: ['Diagnosis', 'Cell Testing', 'Repair Work', 'Charging Test', 'Final QC & Pack'],

    // ── Customer tracking + WhatsApp (click-to-send) ──
    COMPANY: 'Litpax Technology Pvt. Ltd.',
    SUPPORT_PHONE: '',
    TRACK_URL: 'https://litpax-technology.github.io/litpax-suite/service/track/',   // customer tracking page (Suite: service/track/)
    WA_COUNTRY: '91',
    FEEDBACK_AFTER_DAYS: 3,
    // ⚠️ Must EXACTLY match WARRANTY in Code.gs
    WARRANTY: ['In Warranty', 'Out of Warranty', 'Not Sure'],

    // New Ticket → State dropdown
    STATES: ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
             'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
             'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
             'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman & Nicobar', 'Chandigarh',
             'Dadra & Nagar Haveli and Daman & Diu', 'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'],
    // New Ticket → Scooty Brand dropdown
    SCOOTY_BRANDS: ['Evey', 'Warivo', 'Zelio', 'YBK', 'Urban', 'Maxim', 'Jiva', 'Yakuza', 'J Bros', 'Neovolt',
                    'Navix', 'G Byke', 'Electric Pay', 'GenZ', 'Mega Green', 'Durasol', 'Ampfuel', 'Marudhar'],
    SLA_HOURS: {
      firstCall: 4,    // ticket created → first service call
      transit:   72,   // pickup arranged → received
      queue:     24,   // received → repair planned
      repair:    72,   // repair planned → Final QC & Pack
      dispatch:  24    // Final QC → dispatched
    },

    // {placeholder} khaali ho toh wo poori line message se hat jaati hai
    WA_TEMPLATES: {
      created:    'Hello {name},\nThank you for contacting Litpax Service. Your request has been registered.\nTicket ID: {id}\nTrack your service status: {link}',
      pickup:     'Hello {name},\nPickup for your Ticket {id} has been arranged.\nPickup date: {date}\nTransport: {transport}\nLR No: {lr}\nTrack status: {link}',
      received:   'Hello {name},\nWe have received your {items} at the Litpax Service Center.\nTicket ID: {id}\nTrack repair status: {link}',
      dispatched: 'Hello {name},\nYour {items} (Ticket {id}) has been dispatched.\nDispatch date: {date}\nTransport: {transport}\nTrack status: {link}',
      feedback:   'Hello {name},\nWe hope your battery is working well after the service (Ticket {id}).\nPlease share your feedback, it takes less than a minute:\n{flink}\nThank you, Team Litpax'
    }
  }
};

/* ---- Neeche kuch mat badlo: har app ko wahi variables milte hain jo uska purana config deta tha ---- */
(function () {
  var S = window.SUITE, p = location.pathname;
  window.GAS_URL = S.ERP_URL;                                   // ERP pages
  window.IMS_URL = S.IMS_URL;                                   // ERP material check
  window.MP = { ERP_URL: S.ERP_URL, IMS_URL: S.IMS_URL };       // ERP / MaterialProd
  if (/\/plt\//.test(p)) {
    window.CONFIG = { API_URL: S.PLT_URL, FLOOR: S.PLT.FLOOR, POLL_MS: S.PLT.POLL_MS, LOG_LIMIT: S.PLT.LOG_LIMIT,
      ENFORCE_SEQUENCE: S.PLT.ENFORCE_SEQUENCE, TIMEOUT_MS: S.TIMEOUT_MS,
      STAFF_ROLES: S.PLT.STAFF_ROLES, OFFICE_TABS: S.PLT.OFFICE_TABS, REQUIRE_ROLE: S.PLT.REQUIRE_ROLE };
  } else if (/\/service\/replace\//.test(p)) {   // service ke andar wala Advance Replacement (apni GAS)
    window.CONFIG = { API_URL: S.REPLACE_URL, TIMEOUT_MS: 25000, STATES: S.SERVICE.STATES };
  } else if (/\/service\//.test(p)) {
    window.CONFIG = Object.assign({ API_URL: S.SERVICE_URL, REPAIR_URL: S.SERVICE_URL, REPLACE_URL: S.REPLACE_URL }, S.SERVICE);
  } else if (/\/agent\//.test(p)) {
    window.CONFIG = { API_URL: S.AGENT_URL, TIMEOUT_MS: 120000 };
  } else if (/\/soms\//.test(p)) {
    window.CONFIG = { API_URL: S.SOMS_URL, APP_NAME: 'Litpax SMS', APP_SUBTITLE: 'Store Management System',
      COMPANY: 'Litpax Technology', REQUEST_TIMEOUT: 30000 };
  } else if (/\/cash\//.test(p)) {
    window.CONFIG = { API_URL: S.CASH_URL, APP_NAME: 'Cash Ledger', COMPANY: 'Litpax Technology',
      MAX_BILL_MB: 8, BILL_MAX_PX: 1400, TIMEOUT_MS: 45000, OWNERS: suiteCfgList('CASH_OWNERS') };   // Suite Config → Lists → CASH_OWNERS
  } else if (/\/tasks\//.test(p)) {
    window.CONFIG = { API_URL: S.TASKS_URL, APP_NAME: 'Litpax Tasks', COMPANY: 'Litpax Technology',
      TIMEOUT_MS: 25000, PAGE_SIZE: 50 };
  } else if (/\/emp\//.test(p)) {
    window.CONFIG = { API_URL: S.EMP_URL, APP_NAME: 'My Space', COMPANY: 'Litpax Technology', TIMEOUT_MS: 25000 };
  }
})();
