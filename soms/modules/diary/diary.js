/* SOMS — Diary book · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  DIARY BOOK  (plain notes + tick = done)
 * ========================================================= */
function updateDiaryBadge(){
  const b=$('#diaryCount'); if(!b) return;
  const c=(State.diary||[]).filter(n=>n.Status!=='Done').length;
  b.textContent=c; b.style.display=c?'':'none';
}
function setupDiaryUI(){
  if($('#diaryBtn')) return;
  const rb=$('#refreshBtn');
  const btn=document.createElement('button');
  btn.id='diaryBtn'; btn.type='button'; btn.className='diary-btn';
  btn.innerHTML='📒 <span class="diary-lbl">Diary</span> <span id="diaryCount" class="diary-count" style="display:none"></span>';
  btn.addEventListener('click', openDiary);
  rb.parentNode.insertBefore(btn, rb);

  const wrap=document.createElement('div');
  wrap.id='diaryWrap'; wrap.className='diary-wrap hidden';
  wrap.innerHTML=`<div class="diary-overlay" onclick="closeDiary()"></div>
    <aside class="diary-panel">
      <div class="diary-head"><h3>📒 Diary Book</h3><button class="diary-x" onclick="closeDiary()">✕</button></div>
      <div class="diary-add">
        <textarea id="diaryInput" rows="2" maxlength="1000" placeholder="Write a note... (Ctrl+Enter = Add)"
          onkeydown="if(event.key==='Enter'&&(event.ctrlKey||event.metaKey))addNote()"></textarea>
        <button class="btn btn-primary btn-sm" id="diaryAddBtn" onclick="addNote()">+ Add</button>
      </div>
      <div id="diaryList" class="diary-list"></div>
    </aside>`;
  document.body.appendChild(wrap);
}
function openDiary(){ $('#diaryWrap').classList.remove('hidden'); renderDiary(); setTimeout(()=>$('#diaryInput').focus(),50); }
function closeDiary(){ const w=$('#diaryWrap'); if(w) w.classList.add('hidden'); }
function renderDiary(){
  updateDiaryBadge();
  const box=$('#diaryList'); if(!box) return;
  const all=[...(State.diary||[])].sort((a,b)=>String(b.NoteID).localeCompare(String(a.NoteID)));
  const open=all.filter(n=>n.Status!=='Done'), done=all.filter(n=>n.Status==='Done');
  const row=n=>`<label class="diary-item ${n.Status==='Done'?'done':''}">
      <input type="checkbox" ${n.Status==='Done'?'checked':''} onchange="toggleNote('${esc(n.NoteID)}',this)">
      <div><div class="diary-text">${esc(n.Note)}</div>
      <div class="diary-meta">${esc(n.Date)}${n.Status==='Done'&&n.DoneDate?' · Done '+esc(n.DoneDate):''}</div></div>
    </label>`;
  box.innerHTML=(open.length?open.map(row).join(''):'<div class="diary-empty">No pending notes ✓</div>')
    +(done.length?`<div class="diary-sep">Done (${done.length})</div>${done.slice(0,50).map(row).join('')}`:'');
}
async function addNote(){
  const inp=$('#diaryInput'); const note=inp.value.trim(); if(!note) return;
  const btn=$('#diaryAddBtn'); btn.disabled=true;
  try{
    const n=await api({action:'addNote',Note:note});
    (State.diary=State.diary||[]).push(n);
    inp.value=''; renderDiary();
  }catch(e){ toast(e.message,'error'); }
  finally{ btn.disabled=false; inp.focus(); }
}
async function toggleNote(id, cb){
  const n=(State.diary||[]).find(x=>x.NoteID==id); if(!n) return;
  const prev={Status:n.Status, DoneDate:n.DoneDate};
  n.Status=cb.checked?'Done':'Open'; n.DoneDate=cb.checked?todayStr():''; renderDiary();   // turant UI update
  try{ const r=await api({action:'setNoteStatus',NoteID:id,Status:n.Status}); n.DoneDate=r.DoneDate; }
  catch(e){ Object.assign(n,prev); renderDiary(); toast(e.message,'error'); }
}
