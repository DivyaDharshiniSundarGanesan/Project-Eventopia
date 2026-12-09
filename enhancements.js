/* EVENTOPIA feature pack: offline assistant, configurable AI proxy, reusable Local Storage CRUD. */
(() => {
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const now = () => new Date().toISOString();
  const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `ev-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const safeRead = (key, fallback) => { try { const v=localStorage.getItem(key); return v===null ? fallback : JSON.parse(v); } catch(e) { console.warn('EVENTOPIA storage read:',key,e); return fallback; } };
  const safeWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch(e) { console.warn('EVENTOPIA storage write:',key,e); toastSafe('Storage is full or unavailable. Your change was not saved.'); return false; } };
  function toastSafe(msg){ const t=$('#toast'); if(t){t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2800);} }

  // Use one reusable collection API for all records. Existing prototype arrays are migrated in place.
  const collections = ['events','ideas','problems','teams','registrations','submissions'];
  const getCollection = name => {
    if (name === 'profile') { try { return profile && Object.keys(profile).length ? [profile] : []; } catch { return []; } }
    if (!collections.includes(name)) throw new Error('Unknown collection');
    const source = window.__eventopiaData?.[name];
    return Array.isArray(source) ? source : safeRead(`ev_${name}`, []);
  };
  const setCollection = (name, rows) => {
    if (name === 'profile') { try { profile = rows[0] || {}; safeWrite('ev_profile', profile); refresh(); return rows; } catch { return rows; } }
    window.__eventopiaData ||= {};
    window.__eventopiaData[name] = rows;
    safeWrite(`ev_${name}`, rows);
    if (name==='events') { try { events = rows; fillFilters(); } catch {} }
    if (name==='ideas') { try { ideas = rows; fillFilters(); } catch {} }
    if (name==='problems') { try { problems = rows; fillFilters(); } catch {} }
    if (name==='teams') { try { teams = rows; } catch {} }
    if (name==='registrations') { try { registrations = rows; } catch {} }
    if (name==='submissions') { try { submissions = rows; } catch {} }
    try { refresh(); } catch {}
    return rows;
  };
  function activity(message){ try { notifications.unshift({text:message,date:new Date().toLocaleString()}); notifications=notifications.slice(0,50); safeWrite('ev_notifications',notifications); const dot=$('#notificationDot'); if(dot)dot.style.display='block'; } catch {} }
  function createItem(collection, data){ const rows=getCollection(collection); if(collection==='registrations'&&rows.some(r=>r.eventId===data.eventId&&r.status!=='Cancelled'&&(!data.email||r.email===data.email))) throw new Error('Duplicate registration'); const stamp=now(); const item={...data,id:data.id||uid(),createdAt:data.createdAt||stamp,updatedAt:stamp}; if(collection==='profile'){setCollection('profile',[item]);return item;} rows.unshift(item); setCollection(collection,rows); activity(`Created ${collection.slice(0,-1)}: ${item.title||item.name||item.projectName||item.id}`); return item; }
  function readItems(collection){ return getCollection(collection); }
  function updateItem(collection,id,changes){ const rows=getCollection(collection); const i=rows.findIndex(x=>x.id===id); if(i<0) return null; rows[i]={...rows[i],...changes,id,createdAt:rows[i].createdAt||now(),updatedAt:now()}; setCollection(collection,rows); if(collection!=='profile')activity(`Updated ${collection.slice(0,-1)}: ${rows[i].title||rows[i].name||rows[i].projectName||id}`); return rows[i]; }
  function deleteItem(collection,id){ const rows=getCollection(collection); const next=rows.filter(x=>x.id!==id); if(next.length===rows.length)return false; const removed=rows.find(x=>x.id===id); setCollection(collection,next); if(collection!=='profile')activity(`Deleted ${collection.slice(0,-1)}: ${removed?.title||removed?.name||removed?.projectName||id}`); return true; }
  window.EVENTOPIA = { createItem, readItems, updateItem, deleteItem };

  // Ensure all pre-existing demo records carry stable IDs and timestamps.
  function migrate(){
    collections.forEach(name=>{
      let rows;
      try { rows = (typeof window.__eventopiaData?.[name] !== 'undefined') ? window.__eventopiaData[name] : (name==='events'?events:name==='ideas'?ideas:name==='problems'?problems:name==='teams'?teams:name==='registrations'?registrations:submissions); } catch { rows=[]; }
      if(!Array.isArray(rows)) rows=[];
      const migrated=rows.map((r,i)=>({...r,id:r.id||`${name}-${i+1}-${uid()}`,createdAt:r.createdAt||r.submittedAt||now(),updatedAt:r.updatedAt||r.createdAt||now()}));
      window.__eventopiaData ||= {}; window.__eventopiaData[name]=migrated; safeWrite(`ev_${name}`,migrated);
      try { if(name==='events')events=migrated; if(name==='ideas')ideas=migrated; if(name==='problems')problems=migrated; if(name==='teams')teams=migrated; if(name==='registrations')registrations=migrated; if(name==='submissions')submissions=migrated; } catch {}
    });
    const p=safeRead('ev_profile', null); if(p && typeof p==='object') { try{profile=p;}catch{} }
    ['events','ideas','problems','teams','registrations','submissions'].forEach(n=>{try{safeWrite(`ev_${n}`,getCollection(n));}catch{}});
  }
  migrate();

  // Settings and management entry points.
  const actions=document.createElement('button'); actions.className='btn btn-outline btn-small'; actions.id='dataStudioBtn'; actions.textContent='Data & settings';
  const host=$('.top-actions'); if(host) host.insertBefore(actions,host.firstChild);
  actions.addEventListener('click',openDataStudio);
  const organizer=$('#organizerOpen'); if(organizer){ organizer.addEventListener('click',()=>setTimeout(()=>{const box=$('#modalContent'); if(box&&!$('#openDataStudio')){const b=document.createElement('button');b.id='openDataStudio';b.className='btn btn-outline';b.textContent='Open all data management';b.style.marginTop='12px';b.onclick=openDataStudio;box.append(b);}},0)); }

  const schemas={
    events:{label:'Events',fields:[['title','Event title','text',1],['category','Category','text',1],['mode','Mode','select',1,['Online','Offline','Hybrid']],['date','Event date','date',1],['deadline','Registration deadline','date',0],['description','Description','textarea',1],['tags','Skills / tags','text',0],['prize','Prize','text',0],['organizer','Organizer','text',0],['externalUrl','Registration URL','url',0],['accessUrl','Access URL','url',0]]},
    ideas:{label:'Hackathon ideas',fields:[['title','Idea title','text',1],['category','Domain','text',1],['problem','Problem','textarea',1],['solution','Proposed solution','textarea',1],['tech','Suggested technologies','text',0],['difficulty','Difficulty','select',0,['Beginner','Intermediate','Advanced']]]},
    problems:{label:'Problem statements',fields:[['title','Title','text',1],['category','Domain','text',1],['brief','Problem statement','textarea',1],['requirements','Requirements','textarea',0]]},
    teams:{label:'Teams',fields:[['name','Team name','text',1],['members','Members (comma separated)','text',1],['skills','Skills','text',0],['project','Project / challenge','text',0]]},
    registrations:{label:'Registrations',fields:[['eventId','Event ID','text',1],['name','Student name','text',1],['email','Email','email',1],['phone','Phone','tel',0],['team','Team','text',0],['status','Status','select',1,['Confirmed','Waitlisted','Cancelled']]]},
    submissions:{label:'Project submissions',fields:[['projectName','Project name','text',1],['teamName','Team name','text',1],['description','Description','textarea',1],['technologies','Technologies','text',0],['github','GitHub URL','url',0],['demo','Demo URL','url',0],['deadline','Edit deadline (YYYY-MM-DD)','date',0],['status','Status','select',1,['Received','Under review','Accepted','Withdrawn']]]}
  };
  let activeCollection='events';
  function openDataStudio(){
    const tabs=Object.keys(schemas).map(k=>`<button class="chip ${k===activeCollection?'active':''}" data-tab="${k}">${schemas[k].label}</button>`).join('');
    openModal(`<div class="data-studio"><div class="eyebrow">EVENTOPIA CONTROL CENTRE</div><h2>Data management & settings</h2><p>Manage your local prototype data. Changes update the dashboard immediately.</p><div class="data-tabs">${tabs}<button class="chip" data-tab="profile">Student profile</button><button class="chip" data-tab="settings">AI settings</button></div><div id="dataStudioBody"></div><div class="data-io"><button class="btn btn-outline btn-small" id="exportData">Export all JSON</button><label class="btn btn-outline btn-small" for="importData">Import JSON</label><input id="importData" type="file" accept="application/json" hidden><button class="btn btn-outline btn-small" id="resetData">Reset demo data</button></div></div>`);
    $('#modalContent').addEventListener('click',studioClick);
    $('#modalContent').addEventListener('input',e=>{if(e.target.id==='listSearch'||e.target.id==='listFilter'||e.target.id==='listSort')renderCollectionList();});
    $('#exportData').onclick=exportAll; $('#importData').onchange=importAll; $('#resetData').onclick=resetAll;
    renderStudioBody();
  }
  function studioClick(e){
    const tab=e.target.closest('[data-tab]'); if(tab){activeCollection=tab.dataset.tab; renderStudioBody();return;}
    const add=e.target.closest('#addRecord'); if(add){openRecordForm(activeCollection);return;}
    const edit=e.target.closest('[data-record-edit]'); if(edit){openRecordForm(activeCollection,edit.dataset.recordEdit);return;}
    const del=e.target.closest('[data-record-delete]'); if(del){if(confirm('Delete this record? This cannot be undone.')){deleteItem(activeCollection,del.dataset.recordDelete);renderStudioBody();toastSafe('Record deleted.');}return;}
    const cancel=e.target.closest('[data-reg-cancel]'); if(cancel){if(confirm('Cancel this registration?')){updateItem('registrations',cancel.dataset.regCancel,{status:'Cancelled'});renderStudioBody();}return;}
    const withdraw=e.target.closest('[data-sub-withdraw]'); if(withdraw){if(confirm('Withdraw this project submission?')){updateItem('submissions',withdraw.dataset.subWithdraw,{status:'Withdrawn'});renderStudioBody();}return;}
    const problemSave=e.target.closest('[data-problem-save]'); if(problemSave){const item=readItems('problems').find(x=>x.id===problemSave.dataset.problemSave);if(item){updateItem('problems',item.id,{saved:!item.saved});renderStudioBody();toastSafe(item.saved?'Problem unsaved.':'Problem saved.');}return;}
    if(e.target.id==='saveAISettings'){const url=$('#proxyUrl').value.trim();if(url && !/^https:\/\//i.test(url)){toastSafe('Please enter a valid HTTPS proxy URL.');return;}safeWrite('ev_ai_proxy_url',url);safeWrite('ev_ai_mode',$('#aiMode').value);toastSafe('AI settings saved.');}
    if(e.target.id==='deleteProfile'){if(confirm('Delete your saved student profile?')){try{profile={};localStorage.removeItem('ev_profile');refresh();}catch{}renderStudioBody();toastSafe('Profile data deleted.');}}
  }
  function renderStudioBody(){
    const body=$('#dataStudioBody'); if(!body)return;
    if(activeCollection==='settings'){body.innerHTML=`<h3>AI assistant settings</h3><p>Offline mode works without an API. AI mode sends the message and a short EVENTOPIA context summary to the proxy URL you configure.</p><label class="field-label">Assistant mode</label><select id="aiMode"><option value="offline">Offline (default)</option><option value="ai">AI proxy</option></select><label class="field-label">AI Proxy URL (HTTPS)</label><input id="proxyUrl" type="url" placeholder="https://your-worker.example.workers.dev"><p class="tiny-help">Never paste an API key here. Store the key as a secret in your proxy/Worker environment.</p><button class="btn btn-primary" id="saveAISettings">Save AI settings</button>`;$('#aiMode').value=safeRead('ev_ai_mode','offline');$('#proxyUrl').value=safeRead('ev_ai_proxy_url','');return;}
    if(activeCollection==='profile'){body.innerHTML=`<h3>Student profile</h3><form id="profileCrudForm" class="modal-form"><input name="name" placeholder="Student name" value="${esc(profile.name||'')}" required><input name="email" type="email" placeholder="Email" value="${esc(profile.email||'')}"><input name="college" placeholder="College" value="${esc(profile.college||'')}"><input name="department" placeholder="Department" value="${esc(profile.department||'')}"><input name="phone" type="tel" placeholder="Phone" value="${esc(profile.phone||'')}"><button class="btn btn-primary">Save profile</button><button type="button" class="btn btn-outline" id="deleteProfile">Delete profile data</button></form>`;$('#profileCrudForm').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));if(d.phone&&!/^\+?[0-9 ()-]{7,18}$/.test(d.phone)){toastSafe('Enter a valid phone number.');return;}profile={...profile,...d,id:profile.id||uid(),createdAt:profile.createdAt||now(),updatedAt:now()};safeWrite('ev_profile',profile);refresh();toastSafe('Profile saved.');};return;}
    body.innerHTML=`<div class="list-toolbar"><input id="listSearch" placeholder="Search ${schemas[activeCollection].label.toLowerCase()}..."><select id="listFilter"><option value="">All records</option>${activeCollection==='events'?'<option>Online</option><option>Offline</option><option>Hybrid</option>':''}${activeCollection==='submissions'?'<option>Received</option><option>Under review</option><option>Accepted</option><option>Withdrawn</option>':''}</select><select id="listSort"><option value="new">Newest</option><option value="old">Oldest</option><option value="az">A–Z</option></select><button class="btn btn-primary btn-small" id="addRecord">+ Add ${schemas[activeCollection].label.replace(/s$/,'')}</button></div><div id="collectionRows"></div>`;
    renderCollectionList();
  }
  function renderCollectionList(){
    const target=$('#collectionRows');if(!target)return;let rows=readItems(activeCollection);const q=($('#listSearch')?.value||'').toLowerCase(),f=$('#listFilter')?.value||'',sort=$('#listSort')?.value||'new';
    rows=rows.filter(r=>JSON.stringify(r).toLowerCase().includes(q)&&(!f||r.mode===f||r.status===f));
    rows.sort((a,b)=>sort==='az'?String(a.title||a.name||a.projectName||'').localeCompare(String(b.title||b.name||b.projectName||'')):sort==='old'?String(a.createdAt||'').localeCompare(String(b.createdAt||'')):String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
    target.innerHTML=rows.length?rows.map(r=>{const title=r.title||r.name||r.projectName||r.eventId||'Untitled';const meta=[r.category,r.date,r.status,r.email].filter(Boolean).map(esc).join(' · ');return `<div class="dash-row crud-row"><span><b>${esc(title)}</b><small>${meta||esc(r.id)}</small></span><span><button class="text-btn" data-record-edit="${esc(r.id)}">Edit</button> ${activeCollection==='problems'?`<button class="text-btn" data-problem-save="${esc(r.id)}">${r.saved?'Unsave':'Save'}</button>`:''}${activeCollection==='registrations'?`<button class="text-btn" data-reg-cancel="${esc(r.id)}">Cancel</button>`:''}${activeCollection==='submissions'?`<button class="text-btn" data-sub-withdraw="${esc(r.id)}">Withdraw</button>`:''} <button class="text-btn danger-text" data-record-delete="${esc(r.id)}">Delete</button></span></div>`;}).join(''):`<div class="empty-state"><p>No ${schemas[activeCollection].label.toLowerCase()} yet.</p><button class="btn btn-primary btn-small" id="addRecord">+ Add first record</button></div>`;
  }
  function openRecordForm(collection,id){
    const schema=schemas[collection],old=id?readItems(collection).find(x=>x.id===id)||{}:{};
    const fields=schema.fields.map(([key,label,type,required,opts])=>{let value=old[key]??'';if(type==='textarea')return `<label class="field-label">${label}</label><textarea name="${key}" ${required?'required':''}>${esc(value)}</textarea>`;if(type==='select')return `<label class="field-label">${label}</label><select name="${key}" ${required?'required':''}>${opts.map(o=>`<option ${o===value?'selected':''}>${esc(o)}</option>`).join('')}</select>`;return `<label class="field-label">${label}</label><input name="${key}" type="${type}" value="${esc(value)}" ${required?'required':''}>`;}).join('');
    openModal(`<h2>${id?'Edit':'Create'} ${schema.label.replace(/s$/,'')}</h2><form id="recordForm" class="modal-form">${fields}<button class="btn btn-primary">${id?'Save changes':'Create record'}</button></form>`);
    $('#recordForm').onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));if(data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)){toastSafe('Enter a valid email address.');return;}if(data.phone&&!/^\+?[0-9 ()-]{7,18}$/.test(data.phone)){toastSafe('Enter a valid phone number.');return;}if(['externalUrl','accessUrl','github','demo'].some(k=>data[k]&&!/^https?:\/\//i.test(data[k]))){toastSafe('URLs must begin with http:// or https://');return;}
      if(collection==='registrations'&&readItems('registrations').some(r=>r.eventId===data.eventId&&r.status!=='Cancelled'&&r.email===data.email&&r.id!==id)){toastSafe('This student already has an active registration for that event.');return;}
      if(collection==='submissions'&&old.deadline&&new Date()>new Date(old.deadline+'T23:59:59')&&id){toastSafe('This submission deadline has passed; editing is closed.');return;}
      if(id)updateItem(collection,id,data);else createItem(collection,data);closeModal();renderStudioBody();toastSafe(id?'Record updated.':'Record created.');};
  }
  function exportAll(){const payload={app:'EVENTOPIA',version:1,exportedAt:now(),collections:Object.fromEntries(collections.map(n=>[n,readItems(n)])),profile,settings:{aiMode:safeRead('ev_ai_mode','offline'),proxyUrl:safeRead('ev_ai_proxy_url','')}};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='eventopia-data.json';a.click();URL.revokeObjectURL(a.href);}
  function importAll(e){const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(reader.result);if(!data||typeof data!=='object'||!data.collections)throw Error('Invalid format');if(!confirm('Import data and replace the current EVENTOPIA records?'))return;collections.forEach(n=>{if(Array.isArray(data.collections[n]))setCollection(n,data.collections[n].map(x=>({...x,id:x.id||uid(),createdAt:x.createdAt||now(),updatedAt:now()})));});if(data.profile&&typeof data.profile==='object'){profile=data.profile;safeWrite('ev_profile',profile);}if(data.settings){safeWrite('ev_ai_mode',data.settings.aiMode==='ai'?'ai':'offline');safeWrite('ev_ai_proxy_url',data.settings.proxyUrl||'');}refresh();renderStudioBody();toastSafe('Data imported successfully.');}catch(err){toastSafe('Could not import: invalid EVENTOPIA JSON file.');}};reader.readAsText(file);}
  function resetAll(){if(!confirm('Reset all EVENTOPIA data to the original demo data? This removes local changes.'))return;['ev_events','ev_ideas','ev_problems','ev_teams','ev_registrations','ev_submissions','ev_profile','ev_notifications','ev_points','ev_ai_proxy_url','ev_ai_mode','ev_chat_history'].forEach(k=>localStorage.removeItem(k));toastSafe('Local data cleared. Reload the page to restore original demo data.');location.reload();}

  // AI chat: offline by default, optional user-configured proxy. All rendered chat text uses textContent.
  const chatHistory=safeRead('ev_chat_history',[]);
  const launcher=$('#aiLauncher');
  const chatPanel=$('#chatPanel');
  const closeChat=$('#chatClose');
  if(launcher && chatPanel){
    launcher.addEventListener('click',()=>{
      chatPanel.classList.toggle('open');
      if(chatPanel.classList.contains('open')) $('#chatText')?.focus();
    });
  }
  if(closeChat && chatPanel){closeChat.addEventListener('click',()=>chatPanel.classList.remove('open'));}
  const messages=$('#chatMessages');
  if(messages){messages.innerHTML='';(chatHistory.length?chatHistory:[{role:'assistant',text:'Hi! I’m EVENTOPIA Assistant (AI). I can recommend events, suggest hackathon ideas and help plan teams — even offline.'}]).forEach(m=>appendChat(m.text,m.role==='user'?'user-message':'bot-message',false));}
  const quick=document.createElement('div');quick.className='chat-quick-replies';quick.innerHTML=['Suggest a hackathon idea','Events this week','Help me form a team'].map(x=>`<button type="button" class="chip" data-prompt="${esc(x)}">${esc(x)}</button>`).join('');
  const chatForm=$('#chatForm');if(chatForm&&chatForm.parentNode){chatForm.parentNode.insertBefore(quick,chatForm);}
  function saveChat(){const items=$$('#chatMessages > .user-message, #chatMessages > .bot-message').map(n=>({role:n.classList.contains('user-message')?'user':'assistant',text:n.textContent})).slice(-40);safeWrite('ev_chat_history',items);}
  function appendChat(text,cls,save=true){const d=document.createElement('div');d.className=cls;d.textContent=String(text).slice(0,5000);$('#chatMessages')?.append(d);if($('#chatMessages'))$('#chatMessages').scrollTop=$('#chatMessages').scrollHeight;if(save)saveChat();return d;}
  function offlineAnswer(message){
    const q=message.toLowerCase(),all=readItems('events'),regs=readItems('registrations').filter(r=>r.status!=='Cancelled'),myTeams=readItems('teams'),mySubs=readItems('submissions');
    if(/clear chat/.test(q))return 'Use the Clear chat button in the chat header to remove saved conversation history.';
    if(/register|registration|am i registered|my events/.test(q)){const mine=regs.map(r=>all.find(e=>e.id===r.eventId)?.title||r.eventId);return mine.length?`Your Local Storage shows ${mine.length} registration(s): ${mine.join(', ')}. I’m only reporting records saved in this browser.`:'I can’t find any active registrations in your Local Storage yet. Open an event and choose Register to create one.';}
    if(/deadline|due date/.test(q)){const list=all.filter(e=>e.deadline).sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,5);return list.length?'Upcoming registration deadlines: '+list.map(e=>`${e.title}: ${e.deadline}`).join('; '):'No event deadlines are currently saved in the local event list.';}
    if(/team/.test(q)){return myTeams.length?`Your saved team(s): ${myTeams.map(t=>`${t.name} — members: ${t.members}; skills: ${t.skills}`).join(' | ')}. To form a team, open Hackathon Hub → Your Team Space, add a name, members and skills, then save.`:'To form a team: choose a clear goal, find 2–4 people with complementary skills (development, design, research and presentation), agree on availability, then use Hackathon Hub → Your Team Space to save the team.';}
    if(/submit|submission|project/.test(q)){return `Your dashboard currently has ${mySubs.length} saved project submission(s). To submit: choose a problem, create a small working prototype, test it, write a short problem/solution summary, add a GitHub or demo URL, then use Submit your project. ${mySubs.length?`Saved projects: ${mySubs.map(s=>s.projectName).join(', ')}.`:''}`;}
    if(/hack|idea|problem statement/.test(q)){const pool=readItems('ideas');const chosen=pool.find(i=>q.includes(i.category.toLowerCase()))||pool.find(i=>/beginner/i.test(i.difficulty))||pool[0];return chosen?`Hackathon idea: ${chosen.title} (${chosen.category}). Problem: ${chosen.problem} Proposed direction: ${chosen.solution} Suggested tech: ${chosen.tech}. Start with one user group and a small demo.`:'Try a campus-focused idea: a peer skill exchange where students list what they can teach and what they want to learn.';}
    if(/this week|upcoming event|event/.test(q)){const end=new Date();end.setDate(end.getDate()+7);const list=all.filter(e=>new Date(e.date+'T23:59:59')>=new Date()&&new Date(e.date+'T00:00:00')<=end).sort((a,b)=>a.date.localeCompare(b.date));return list.length?'Events in the next 7 days: '+list.map(e=>`${e.title} — ${e.date} (${e.mode})`).join('; '):'There are no events scheduled in the next 7 days in your current local event list. Try the Explore filters for the next 30 days.';}
    if(/interest|skill|recommend/.test(q)){const terms=q.split(/[^a-z0-9+#]+/).filter(w=>w.length>2);const list=all.filter(e=>terms.some(t=>`${e.title} ${e.category} ${e.tags} ${e.description}`.toLowerCase().includes(t))).slice(0,5);return list.length?'Based on those keywords, consider: '+list.map(e=>`${e.title} (${e.date}, ${e.category})`).join('; '):'Tell me a domain or skill such as AI, coding, design, environment or entrepreneurship, and I’ll match it against your saved events.';}
    return 'I can help with event recommendations, this week’s events, hackathon ideas, registration status, team formation and project submissions. Try a quick prompt below. Offline mode uses only the EVENTOPIA sample data and your Local Storage records.';
  }
  async function assistantReply(message){const mode=safeRead('ev_ai_mode','offline'),url=safeRead('ev_ai_proxy_url','');if(mode==='ai'&&url){try{const context={events:readItems('events').slice(0,20).map(({id,title,category,date,deadline,mode})=>({id,title,category,date,deadline,mode})),registrations:readItems('registrations').map(({eventId,status})=>({eventId,status})),teams:readItems('teams').map(({name,members,skills})=>({name,members,skills})),submissions:readItems('submissions').map(({projectName,status})=>({projectName,status}))};const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:message.slice(0,2000),context}),signal:controller.signal});clearTimeout(timeout);if(!response.ok)throw Error('Proxy request failed');const data=await response.json();const reply=data.reply||data.message||data.output;if(typeof reply!=='string'||!reply.trim())throw Error('Empty AI response');return reply.slice(0,5000);}catch(err){console.warn('AI proxy unavailable; using offline mode.',err);return `I couldn’t reach the AI service, so I switched to offline help. ${offlineAnswer(message)}`;}}return offlineAnswer(message);}
  async function sendMessage(value){const message=String(value||'').trim().slice(0,2000);if(!message)return;appendChat(message,'user-message');const typing=appendChat('EVENTOPIA Assistant is typing…','bot-message',false);const form=$('#chatForm');if(form){const btn=form.querySelector('button');if(btn)btn.disabled=true;}try{const reply=await assistantReply(message);typing.textContent=reply;saveChat();}catch{typing.textContent=offlineAnswer(message);saveChat();}finally{if(form){const btn=form.querySelector('button');if(btn)btn.disabled=false;}}}
  if(chatForm){chatForm.onsubmit=e=>{e.preventDefault();const input=$('#chatText'),v=input.value;input.value='';sendMessage(v);};}
  quick.addEventListener('click',e=>{const b=e.target.closest('[data-prompt]');if(b)sendMessage(b.dataset.prompt);});
  const chatHead=$('.chat-head');if(chatHead&&!$('#clearChat')){const b=document.createElement('button');b.id='clearChat';b.className='chat-clear';b.type='button';b.textContent='Clear chat';chatHead.append(b);b.onclick=()=>{if(confirm('Clear saved chat history?')){safeWrite('ev_chat_history',[]);if(messages)messages.innerHTML='';appendChat('Chat cleared. I’m ready to help with EVENTOPIA.','bot-message');}};}

  // Replace the old prototype's backend-only message with this assistant.
  window.EVENTOPIA.assistant = { ask:assistantReply, send:sendMessage, offline:offlineAnswer };
  // Safe metadata persistence for existing app actions.
  const oldRefresh=window.refresh;
  if(typeof oldRefresh==='function')window.refresh=function(){oldRefresh();};
})();
