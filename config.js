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
  ERP_URL:  'https://script.google.com/macros/s/AKfycbyjSagphkyy5vblfm94MKfaWh1XjuUAupPVrE-5_MuEpwDHdgyjWntEKYwDisHDnmpT/exec',
  IMS_URL:  'https://script.google.com/macros/s/AKfycbyZrtk8Y_AQo0ZnPUCfHp6NjYcjFQs0bLYdsZFY0aryedXP0py-ki2L7fRwaJHjptg7bg/exec',
  PLT_URL:  'https://script.google.com/macros/s/AKfycbytnynV4kQOKfQSWJ9g-It-McF0RQMEA60__er_MgJncTmuidDZscJHRfI-F-QKQQW_qQ/exec',
  SOMS_URL: 'https://script.google.com/macros/s/AKfycbyiLwFsbBd7gCS4P0OESLILO60VQuvlD2Mdn99pGEe9SUPPy9ibmwCLP8kQLObOLbUufQ/exec',
  SERVICE_URL: 'https://script.google.com/macros/s/AKfycbyayM6lxMUhOo_zvaGBsX0Er_bUnptQTzPRck1462FWrqvfpU3aDH01uzNEdBSN5ByMLw/exec',
  REPLACE_URL: 'https://script.google.com/macros/s/AKfycbzlmAfStBoRBOnNbr1rM-XZ2FRIR_D86CKpnrvJne_fHEQNKhJuPwBet7mFLbLqypdDFQ/exec',   // Litpax_Suite_Replacement GAS /exec (Advance Replacement app)
  AGENT_URL: 'https://script.google.com/macros/s/AKfycbyW9UnpzUI9fWgzryEs94CUu4CfVwUk9xQru3vORn1uekAuHi2KyppCeV2TmewTIiIP/exec',     // Litpax_Suite_AGENT GAS /exec (Ask Litpax)
  CASH_URL:  'https://script.google.com/macros/s/AKfycbwmQDoMzG_6wEAWkn2mECiTxCahJOWqlGI_8kBPyGdyB1lx7mxNG2J1eJ25ck026-nw/exec/exec',   // Cash Ledger GAS
  TASKS_URL: 'https://script.google.com/macros/s/AKfycbyYHgQm-TI9ZmqYOS4ss-n1yB3xs93AnJAKMUu6wve74y8M0NDfcoLFERQGUOz0k7EF/exec',   // Company Tasks GAS
    CORE_URL:  'https://script.google.com/macros/s/AKfycbwDbFvRjfTq1K3U6A0K3pM-dZsOeQliBB4pXuWLpxTBKHqrbuM8oD3vy3vJNXpAsAm6lw/exec',   // Litpax_Suite_Core GAS /exec (login). Khaali = login purane ERP se
  EMP_URL:   'https://script.google.com/macros/s/AKfycbx8LraN9xeL66mJN1s3GwXIifm4ky2o8-DBqMVHwEfHVGGD-Axb1RNL4eROVD1B4kSB/exec',   // Employee (My Space) GAS — public /exec, access = Anyone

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
      service:   { label: 'Service Team',   icon: '🎧', nav: ['tickets', 'tracker', 'newTicket'] },
      repair:    { label: 'Repair Team',    icon: '🔧', nav: ['board', 'dispatch', 'tickets'] },
      admin:     { label: 'Admin',          icon: '👑', nav: ['tickets', 'tracker', 'newTicket', 'board', 'dispatch', 'masters'] },
      replace:   { label: 'Advance Replacement', icon: '🔁', nav: ['replace'] }   // Service Hub ka role nahi, sirf Replacement (Sales / Production)
    },

    // ⚠️ Keep in sync with ROLE_PERMS in Code.gs
    PERMS: {
      attendant: ['create'],
      service:   ['create', 'service'],
      repair:    ['repair'],
      admin:     ['create', 'service', 'repair', 'admin'],
      replace:   []
    },

    // ⚠️ Must EXACTLY match PURCHASE_AGE in Code.gs
    PURCHASE_AGE: ['Less than 6 months', '6 months - 1 year', 'More than 1 year'],

    // ⚠️ Must EXACTLY match REPAIR_STAGES in Code.gs (same order) — last = Final QC & Pack
    STAGES: ['Diagnosis', 'Cell Testing', 'Repair Work', 'Charging Test', 'Final QC & Pack'],

    // ── Customer tracking + WhatsApp (click-to-send) ──
    COMPANY: 'Litpax Technology Pvt. Ltd.',
    SUPPORT_PHONE: '',
    TRACK_URL: 'https://litpax-technology.github.io/litpax-service-erp/track/',   // track abhi purane repo mein hi hai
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
