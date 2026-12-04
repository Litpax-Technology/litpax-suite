# shared/ — poore Suite ka common code

Har app me jo code baar baar likha tha, wo yahan ek jagah. Sab `window.LPX` ke andar hai, isliye kisi app ke apne function se naam nahi takrata.

| File | Kaam | Example |
| --- | --- | --- |
| `ui.js` | toast, esc, busy, fmtN, money, today, store | `LPX.toast('Saved', 'ok')` |
| `api.js` | kisi bhi app ke GAS se baat (timeout, retry, ek jaisa error) | `LPX.api('ERP', 'getOrders', { page: 1 })` |
| `gate.js` | Org Setup ke hisaab se kaunsa module dikhe | `LPX.gate.can('ERP', 'dispatch', user, oldList)` |
| `loader.js` | module ki js/css tabhi load jab wo khule; `registry.json` padhna | `LPX.loadModule('erp', { dir: 'dispatch', css: true })` |

**Load order** (page me): `config.js` → `shared/ui.js` → `shared/api.js` → `shared/gate.js` → `shared/loader.js` → app ka apna code.

**Abhi koi page inhe load nahi karta** — Phase C (Cash) se apps ek ek karke inhe use karna shuru karenge. Isliye is folder se live Suite par koi asar nahi.

Naya module jodna: `registry.json` me us app ke `modules` me ek entry + `<app>/modules/<dir>/<dir>.js` file. Shell ko chhedna nahi.

Har push se pehle (ya GitHub par apne aap): `node tools/check.js`
