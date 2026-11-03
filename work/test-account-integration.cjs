'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'../outputs/driving-theory');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const alias='student1@drive.example.invalid';
const users=[{id:A,email:alias,password:'student1234',user_metadata:{display_name:'Student1'}},{id:B,email:'student2@example.test',password:'student2345',user_metadata:{display_name:'Second student'}}];
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const config={supabase:{url:'https://test.supabase.co',publishableKey:'sb_publishable_test',student1AliasEmail:alias,allowSignup:true,emailRedirectTo:'https://example.test/'}};
function server(){return{attempts:[],profiles:[],lesson_progress:[],active_attempt:[],progress_state:[],writes:[],resets:[]};}
function sdk(server,settings={}){
 let user=settings.user||JSON.parse(settings.storage?.get('drive.supabase.auth')||'null')?.user||null,listener=null,online=settings.online!==false;
 const persistAuth=()=>{if(user)settings.storage?.set('drive.supabase.auth',JSON.stringify({user,access_token:user.id,expires_at:9999999999}));else settings.storage?.delete('drive.supabase.auth');};
 persistAuth();
 const progress=owner=>{let row=server.progress_state.find(r=>r.user_id===owner);if(!row){row={user_id:owner,generation:0,reset_at:null};server.progress_state.push(row);}return row;};
 const result=(data,error=null)=>({data:clone(data),error});
 const err=(code,message=code)=>({data:null,error:{code,message}});
 const authorize=()=>online?user?.id:null;
 const client={auth:{
  async getSession(){return result({session:user?{user,access_token:user.id,expires_at:9999999999}:null});},
  async getUser(token){if(!online)return err('NETWORK');const found=users.find(u=>u.id===token);return found?result({user:found}):err('INVALID_SESSION');},
  async signInWithPassword({email,password}){if(!online)return err('NETWORK');const found=users.find(u=>u.email===email&&u.password===password);if(!found)return err('invalid_credentials');user=clone(found);persistAuth();listener?.('SIGNED_IN',{user});return result({session:{user}});},
  async signUp(){return result({user:null,session:null});},
  async signOut(){user=null;persistAuth();listener?.('SIGNED_OUT',null);return result(null);},
  onAuthStateChange(fn){listener=fn;return{data:{subscription:{unsubscribe(){listener=null;}}}};}
 },from(table){
  const q={table,action:'select',filters:[],order:[]};
  const chain={select(){return chain;},eq(k,v){q.filters.push([k,v]);return chain;},order(k,o){q.order.push([k,o]);return chain;},range(a,b){q.range=[a,b];return chain;},limit(n){q.range=[0,n-1];return chain;},single(){q.single=true;return chain;},maybeSingle(){q.single=true;return chain;},insert(value){q.action='insert';q.value=clone(value);return chain;},upsert(value){q.action='upsert';q.value=clone(value);return chain;},then(ok,bad){return Promise.resolve().then(()=>{
   if(!online)return err('NETWORK');const owner=authorize();if(!owner)return err('AUTH_REQUIRED');const rows=server[table];
   if(q.action==='select'){let selected=rows.filter(r=>r.user_id===owner&&q.filters.every(([k,v])=>r[k]===v));if(table==='attempts')selected.sort((a,b)=>b.payload.finishedAt-a.payload.finishedAt);if(q.range)selected=selected.slice(q.range[0],q.range[1]+1);return result(q.single?selected[0]||null:selected);}
   if(q.value.user_id!==owner)return err('42501');if(['attempts','lesson_progress','active_attempt'].includes(table)&&(q.value.progress_generation??0)!==progress(owner).generation)return err('P0001','PROGRESS_RESET');const same=r=>r.user_id===owner&&(table==='attempts'?r.attempt_id===q.value.attempt_id:table==='lesson_progress'?r.lesson_id===q.value.lesson_id&&r.content_version===q.value.content_version:true);
   let row=rows.find(same);if(q.action==='insert'&&row)return err('23505');
   if(!row){row={...q.value};rows.push(row);}else if(table==='lesson_progress'){const union=[...new Set([...row.completed_step_ids,...q.value.completed_step_ids])];Object.assign(row,q.value,{completed_step_ids:union});}else Object.assign(row,q.value);
   if(table==='attempts')Object.assign(row,{correct_count:0,incorrect_count:row.payload.answers.filter(x=>x!==null).length,skipped_count:row.payload.answers.filter(x=>x===null).length,total_count:row.payload.qids.length});
   if(table==='lesson_progress')Object.assign(row,{updated_at:Date.now(),completed_at:null});
   server.writes.push({table,owner,value:clone(q.value)});return result(row);
  }).then(ok,bad);}};return chain;
 },async rpc(name,args){
   if(!online)return err('NETWORK');const owner=authorize();if(!owner)return err('42501');const state=progress(owner);
   if(name==='drive_get_progress_state')return result([state]);
   if(owner!==args.p_owner_id)return err('42501');
   if(name==='drive_reset_progress'){
    if(args.p_confirmation!=='RESET')return err('22023');if(args.p_expected_generation!==state.generation)return err('P0001','PROGRESS_RESET');
    state.generation++;state.reset_at=new Date().toISOString();
    for(const table of ['attempts','lesson_progress','active_attempt'])server[table]=server[table].filter(r=>r.user_id!==owner);
    server.resets.push({owner,generation:state.generation});return result([state]);
   }
   if(name!=='drive_save_active')return err('UNKNOWN_RPC');
   if((args.p_generation??0)!==state.generation)return err('P0001','PROGRESS_RESET');
   const rows=server.active_attempt;let row=rows.find(r=>r.user_id===owner);if((row?.revision||0)!==args.p_expected_revision)return err('PT409','ACTIVE_CONFLICT');
   if(!row){row={user_id:owner,revision:0};rows.push(row);}Object.assign(row,{payload:clone(args.p_payload),revision:row.revision+1,progress_generation:args.p_generation??0,updated_at:new Date().toISOString()});server.writes.push({table:'active_attempt',owner,value:clone(args)});return result([row]);}};
 return{client,setOnline(value){online=value;},setUser(value){user=value;persistAuth();listener?.(value?'SIGNED_IN':'SIGNED_OUT',value?{user:value}:null);}};
}
function boot(server,options={}){
 const storage=options.storage||new Map(),session=new Map([['drive.session','Student1']]),sdkMock=sdk(server,{user:options.user,online:options.online,storage});
 const events={},els=new Map(),dialogs=[],timers=new Map();let timerId=0;
 const element=()=>({innerHTML:'',textContent:'',style:{},classList:{toggle(){}},setAttribute(){},focus(){},buttons:{},querySelector(selector){return this.buttons[selector]??=(element())},showModal(){this.open=true},close(){this.open=false;this.onclose?.()},remove(){},click(){this.onclick?.()}});
 const document={title:'',documentElement:{},addEventListener(name,fn){(events[name]??=[]).push(fn)},getElementById(id){if(!els.has(id))els.set(id,element());return els.get(id)},querySelector(){return null},querySelectorAll(){return[]},createElement:()=>element(),body:{append(el){dialogs.push(el)}}};
 const c=vm.createContext({document,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},sessionStorage:{getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},window:{scrollTo(){}},setTimeout(fn,ms){timers.set(++timerId,{fn,ms});return timerId;},clearTimeout(id){timers.delete(id)},setInterval(){},Date,Intl,console,crypto:require('crypto').webcrypto,FormData:class{constructor(value){this.value=value}get(k){return this.value[k]}},Blob,URL,DRIVE_PUBLIC_CONFIG:options.config||config,supabase:{createClient:()=>sdkMock.client}});
 for(const file of ['data.js','learning-engine.js','cloud-sync.js','app.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c);
 if(options.learning){vm.runInContext(fs.readFileSync(path.join(root,'learning-content.js'),'utf8')+'\nglobalThis.DriveContent=window.DriveContent;',c);vm.runInContext(fs.readFileSync(path.join(root,'learning-content-extra.js'),'utf8'),c);vm.runInContext(fs.readFileSync(path.join(root,'learning-ui.js'),'utf8'),c);}
 return {run:s=>vm.runInContext(s,c),async flushSyncTimer(){const queued=[...timers].filter(([,t])=>t.ms===600);for(const [id,t] of queued){timers.delete(id);t.fn();}await settle();return queued.length;},pendingSyncTimers:()=>[...timers.values()].filter(t=>t.ms===600).length,context:c,events,els,dialogs,storage,session,sdk:sdkMock,
  login:(username='Student1',password='student1234')=>vm.runInContext(`handleAccountLogin(new FormData(${JSON.stringify({username,password})}))`,c)};
}
async function settle(){for(let i=0;i<15;i++)await new Promise(resolve=>setImmediate(resolve));}
async function test(name,fn){await fn();console.log('PASS '+name);}
(async()=>{
 await test('configured startup ignores a forged local login and never exposes local history',async()=>{
  const s=server(),d=boot(s);assert.equal(d.run('authed'),false);assert.equal(d.run('accountBooting'),true);assert(d.els.get('app').innerHTML.includes('Checking your student account'));
  await settle();assert.equal(d.run('authed'),false);assert.equal(d.run('db.history.length'),0);
  await d.login('Student1','wrong');assert.equal(d.run('authed'),false);
  assert(d.els.get('app').innerHTML.includes('could not verify'));
 });
 await test('missing SDK/configuration errors never fall back to the local password',async()=>{
  const d=boot(server(),{config:{supabase:{url:'https://test.supabase.co',publishableKey:''}}});await settle();await d.login();assert.equal(d.run('authed'),false);assert.equal(d.run('accountStatus'),'unavailable');
 });
 await test('real sign-in, completed tests and lesson records persist to the correct account',async()=>{
  const s=server(),d=boot(s);await settle();await d.login();await settle();assert.equal(d.run('authed'),true);assert.equal(d.run('DriveAccount.ownerId'),A);assert.equal(d.run('accountStatus'),'synced');
  d.run("newAttempt(TESTS[0].id,'learn');db.active.answers[0]=QUESTION_MAP.get(db.active.qids[0]).correct;complete();db.lessonProgress=[{ownerId:DriveAccount.ownerId,lessonId:'intro',contentVersion:'1',completedStepIds:['read'],startedAt:Date.now()}];save()");
  await d.run('DriveAccount.syncNow()');assert.equal(s.attempts.length,1);assert.equal(s.attempts[0].user_id,A);assert.equal(s.lesson_progress[0].user_id,A);assert.equal(d.run('db._sync.pending'),false);assert(d.storage.has(`drive.account.${A}.v2`));
  await d.run('DriveAccount.syncNow()');assert.equal(s.attempts.length,1);
  await d.run('handleAccountSignout()');await settle();assert.equal(d.run('authed'),false);assert.equal(d.run('db.history.length'),0);
  await d.login('student2@example.test','student2345');await settle();assert.equal(d.run('db.history.length'),0);assert.equal(d.run('db.lessonProgress.length'),0);assert.equal(d.run('DriveAccount.ownerId'),B);assert(d.els.get('app').innerHTML.includes('Second student'));
  await d.run('handleAccountSignout()');await settle();await d.login();await settle();assert.equal(d.run('db.history.length'),1);assert.equal(d.run('db.lessonProgress.length'),1);
 });
 await test('offline queue survives a reload and cannot upload under a second account',async()=>{
  const s=server(),d=boot(s);await settle();await d.login();await settle();d.sdk.setOnline(false);
  d.run("newAttempt(TESTS[0].id,'learn');complete()");await d.run('DriveAccount.syncNow()');assert.equal(d.run('accountStatus'),'error');assert.equal(d.run('db._sync.pending'),true);assert.equal(s.attempts.length,0);
  assert(d.els.get('accountSyncNotice').innerHTML.includes('Cloud sync failed'));
  await d.run('handleAccountSignout()');await settle();d.sdk.setOnline(true);await d.login('student2@example.test','student2345');await settle();assert.equal(d.run('db.history.length'),0);assert.equal(s.attempts.length,0);
  const restored=boot(s,{storage:d.storage,user:users[0]});await settle();assert.equal(restored.run('db.history.length'),1);assert.equal(s.attempts.length,1);assert.equal(s.attempts[0].user_id,A);assert.equal(restored.run('accountStatus'),'synced');
 });
 await test('two-device unfinished-test conflicts preserve both choices',async()=>{
  const s=server(),a=boot(s);await settle();await a.login();await settle();a.run("newAttempt(TESTS[0].id,'learn')");await a.run('DriveAccount.syncNow()');
  const b=boot(s,{user:users[0]});await settle();assert.equal(b.run('db.active.answers[0]'),null);
  a.run('db.active.answers[0]=0;save()');await a.run('DriveAccount.syncNow()');
  b.run('db.active.answers[0]=1;save()');await b.run('DriveAccount.syncNow()');assert.equal(b.run('accountStatus'),'conflict');assert.equal(b.run('db.active.answers[0]'),1);assert.equal(s.active_attempt[0].payload.answers[0],0);
  b.run("handleAccountAction('accountKeepLocal')");await b.run('DriveAccount.syncNow()');assert.equal(s.active_attempt[0].payload.answers[0],1);assert.equal(b.run('accountStatus'),'synced');
  a.run('db.active.answers[1]=0;save()');await a.run('DriveAccount.syncNow()');assert.equal(a.run('accountStatus'),'conflict');a.run("handleAccountAction('accountUseRemote')");await a.run('DriveAccount.syncNow()');assert.equal(a.run('db.active.answers[0]'),1);assert.equal(a.run('db.active.answers[1]'),null);
 });
 await test('Student1 legacy migration requires the concrete dialog choice and keeps its original copy',async()=>{
  const s=server(),seed=boot(s,{config:{supabase:{}}});seed.run("authed=true;newAttempt(TESTS[0].id,'learn');complete()");const original=seed.storage.get('drive.student1.v1');
  const d=boot(s,{storage:seed.storage});await settle();await d.login();await settle();assert.equal(d.run('db.history.length'),0);assert.equal(s.attempts.length,0);assert(d.run('accountProfileSection()').includes('Import your local Student1 progress'));
  d.run("handleAccountAction('accountMigrate')");const dialog=d.dialogs.at(-1);assert(dialog.innerHTML.includes('Add 1 completed tests'));assert.equal(d.run('db.history.length'),0);
  dialog.buttons['[data-action=modalConfirm]'].onclick();await d.run('DriveAccount.syncNow()');assert.equal(d.run('db.history.length'),1);assert.equal(s.attempts.length,1);assert.equal(d.storage.get('drive.student1.v1'),original);assert.equal(d.run('db._sync.legacyMigrated'),true);
  await d.run('handleAccountSignout()');await settle();await d.login('student2@example.test','student2345');await settle();assert.equal(d.run('migrateLegacyAccount()'),false);
 });
 await test('cloud backups reject another owner and immutable history conflicts',async()=>{
  const s=server(),d=boot(s,{user:users[0]});await settle();d.run("newAttempt(TESTS[0].id,'learn');complete()");await d.run('DriveAccount.syncNow()');
  assert.equal(d.run(`validDB({...db,ownerId:'${B}'})`),false);assert.equal(d.run("validDB({version:1,student:'Student1',history:[],active:null})"),false);
  assert.throws(()=>d.run("restoreAccountBackup({...db,history:[{...db.history[0],answers:db.history[0].answers.map(()=>0)}]})"));assert.equal(d.run('db.history[0].answers[0]'),null);
  d.run('restoreAccountBackup(JSON.parse(JSON.stringify(db)))');await d.run('DriveAccount.syncNow()');assert.equal(s.attempts.length,1);
 });
 await test('corrupt owned cache is preserved and never silently overwritten',async()=>{
  const storage=new Map([[`drive.account.${A}.v2`,'{bad json']]),d=boot(server(),{storage,user:users[0]});await settle();assert.equal(d.run('readFailed'),true);assert.equal(d.run('accountStatus'),'error');assert.equal(storage.get(`drive.account.${A}.v2`),'{bad json');
 });
 await test('signup confirmation is displayed without authentication',async()=>{
  const d=boot(server());await settle();d.run("accountSignup=true");await d.run("handleAccountLogin(new FormData({username:'new@example.test',password:'newpassword',displayname:'New student'}))");assert.equal(d.run('authed'),false);assert(d.els.get('app').innerHTML.includes('Check your email to confirm'));
 });
 await test('the real learning addon syncs lesson checks and resumes owned completion on another device',async()=>{
  const s=server(),d=boot(s,{learning:true});await settle();await d.login();await settle();
  d.run("act('openLesson',{dataset:{id:'signals'}});while(db.lessonDraft.step<Content.lessons[0].requiredStepIds.length){const step=Content.lessons[0].requiredStepIds[db.lessonDraft.step];if(step.startsWith('check:')){const q=QUESTION_MAP.get(step.slice(6));act('lessonAnswer',{dataset:{index:String(q.correct)}})}act('lessonNext',{})}");
  assert.equal(d.run('db.lessonProgress[0].ownerId'),A);assert.equal(d.run('lessonState(Content.lessons[0]).complete'),true);await d.run('DriveAccount.syncNow()');
  assert.equal(s.attempts.length,2);assert(s.attempts.every(a=>a.payload.kind==='lesson'&&a.payload.sourceId==='signals'));
  const another=boot(s,{user:users[0],learning:true});await settle();assert.equal(another.run('lessonState(Content.lessons[0]).complete'),true);assert.equal(another.run('db.history.length'),2);
  await d.run('handleAccountSignout()');await settle();await d.login('student2@example.test','student2345');await settle();assert.equal(d.run('db.lessonDraft'),undefined);assert.equal(d.run('lessonState(Content.lessons[0]).complete'),false);
 });
 await test('reset cancel preserves progress; confirmation clears only the signed-in student',async()=>{
  const s=server(),a=boot(s,{user:users[0]}),other=boot(s,{user:users[1]});await settle();
  for(const d of [a,other]){d.run("newAttempt(TESTS[0].id,'learn');complete();db.lessonProgress=[{ownerId:DriveAccount.ownerId,lessonId:'intro',contentVersion:'1',completedStepIds:['read'],startedAt:Date.now()}];newAttempt(TESTS[1].id,'learn');save()");await d.run('DriveAccount.syncNow()');}
  const before=clone({attempts:s.attempts.filter(r=>r.user_id===B),lessons:s.lesson_progress.filter(r=>r.user_id===B),active:s.active_attempt.filter(r=>r.user_id===B)});
  a.run("handleAccountAction('resetProgress')");let dialog=a.dialogs.at(-1);assert(dialog.innerHTML.includes('cannot be undone'));dialog.buttons['[data-reset-cancel]'].onclick();assert.equal(s.resets.length,0);assert.equal(a.run('db.history.length'),1);
  a.run("handleAccountAction('resetProgress')");dialog=a.dialogs.at(-1);await dialog.buttons['[data-reset-confirm]'].onclick();await settle();
  assert.equal(s.resets.length,1);assert.equal(s.resets[0].owner,A);assert.equal(a.run('db._sync.generation'),1);assert.equal(a.run('db.history.length'),0);assert.equal(a.run('db.lessonProgress.length'),0);assert.equal(a.run('db.active'),null);assert.equal(a.run('db.lessonDraft'),undefined);assert.equal(a.run('db._sync.legacyMigrated'),true);
  for(const table of ['attempts','lesson_progress','active_attempt'])assert.equal(s[table].filter(r=>r.user_id===A).length,0);
  assert.deepEqual({attempts:s.attempts.filter(r=>r.user_id===B),lessons:s.lesson_progress.filter(r=>r.user_id===B),active:s.active_attempt.filter(r=>r.user_id===B)},before);
 });
 await test('offline reset failure preserves the local copy and permits retry',async()=>{
  const s=server(),d=boot(s,{user:users[0]});await settle();d.run("newAttempt(TESTS[0].id,'learn');complete()");await d.run('DriveAccount.syncNow()');d.sdk.setOnline(false);
  d.run("handleAccountAction('resetProgress')");const dialog=d.dialogs.at(-1);await dialog.buttons['[data-reset-confirm]'].onclick();assert.equal(s.resets.length,0);assert.equal(d.run('db.history.length'),1);assert(dialog.buttons['.error'].textContent.includes('could not be confirmed'));assert.equal(dialog.open,true);
  d.sdk.setOnline(true);await dialog.buttons['[data-reset-confirm]'].onclick();assert.equal(s.resets.length,1);assert.equal(d.run('db.history.length'),0);
 });
 await test('offline reload uses only a previously verified student cache; stale data is discarded after remote reset',async()=>{
  const s=server(),a=boot(s,{user:users[0]});await settle();a.run("newAttempt(TESTS[0].id,'learn');complete();db.lessonProgress=[{ownerId:DriveAccount.ownerId,lessonId:'intro',contentVersion:'1',completedStepIds:['read'],startedAt:Date.now()}];save()");await a.run('DriveAccount.syncNow()');
  const stale=boot(s,{user:users[0]});await settle();stale.sdk.setOnline(false);stale.run("newAttempt(TESTS[1].id,'learn');complete();newAttempt(TESTS[2].id,'learn')");await stale.run('DriveAccount.syncNow()');assert.equal(stale.run('db.history.length'),2);
  a.run("handleAccountAction('resetProgress')");await a.dialogs.at(-1).buttons['[data-reset-confirm]'].onclick();
  const reloaded=boot(s,{storage:stale.storage,online:false});await settle();assert.equal(reloaded.run('authed'),true);assert.equal(reloaded.run('DriveAccount.ownerId'),A);assert.equal(reloaded.run('accountLastError'),'OFFLINE_CACHE');assert.equal(reloaded.run('db.history.length'),2);assert.equal(s.attempts.length,0);
  const writeCount=s.writes.length;reloaded.sdk.setOnline(true);reloaded.run("handleAccountAction('accountSync')");await settle();await reloaded.flushSyncTimer();
  assert.equal(reloaded.run('db._sync.generation'),1);assert.equal(reloaded.run('db.history.length'),0);assert.equal(reloaded.run('db.lessonProgress.length'),0);assert.equal(reloaded.run('db.active'),null);assert.equal(s.attempts.length,0);assert.equal(s.lesson_progress.length,0);assert.equal(s.writes.slice(writeCount).some(w=>w.table==='attempts'||w.table==='lesson_progress'),false);
  const unverified=boot(s,{user:users[0],online:false,storage:new Map([[`drive.account.${A}.v2`,stale.storage.get(`drive.account.${A}.v2`)]])});await settle();assert.equal(unverified.run('authed'),false);assert.equal(unverified.run('db.history.length'),0);
 });
 await test('a reset dialog cannot reset a different account after sign-out',async()=>{
  const s=server(),d=boot(s,{user:users[0]});await settle();d.run("handleAccountAction('resetProgress')");const dialog=d.dialogs.at(-1);await d.run('handleAccountSignout()');await settle();await d.login('student2@example.test','student2345');await settle();await dialog.buttons['[data-reset-confirm]'].onclick();assert.equal(s.resets.length,0);assert.equal(d.run('DriveAccount.ownerId'),B);
 });
 await test('answers, test completion and lesson steps schedule automatic cloud sync',async()=>{
  const s=server(),d=boot(s,{user:users[0],learning:true});await settle();
  d.run("newAttempt(TESTS[0].id,'learn')");assert(d.pendingSyncTimers()>0);await d.flushSyncTimer();assert(s.active_attempt[0]?.payload);
  d.run("act('answer',{dataset:{index:'0'}})");assert(d.pendingSyncTimers()>0);await d.flushSyncTimer();assert.equal(s.active_attempt[0].payload.answers[0],0);
  d.run('complete()');assert(d.pendingSyncTimers()>0);await d.flushSyncTimer();assert.equal(s.attempts.length,1);assert.equal(s.active_attempt[0].payload,null);
  d.run("act('openLesson',{dataset:{id:'signals'}});act('lessonNext',{})");assert(d.pendingSyncTimers()>0);await d.flushSyncTimer();assert(s.lesson_progress.some(row=>row.lesson_id==='signals'&&row.completed_step_ids.includes('rule')));
 });
 await test('manual profile sync sends an offline queue as soon as the connection returns',async()=>{
  const s=server(),d=boot(s,{user:users[0]});await settle();d.sdk.setOnline(false);d.run("newAttempt(TESTS[0].id,'learn');complete()");await d.flushSyncTimer();assert.equal(s.attempts.length,0);assert.equal(d.run('db._sync.pending'),true);
  d.sdk.setOnline(true);assert.equal(d.run("handleAccountAction('accountSync')"),true);await settle();assert.equal(s.attempts.length,1);assert.equal(d.run('accountStatus'),'synced');
 });
 console.log('\nComplete app-account integration scenarios passed. No external backend contacted.');
})().catch(error=>{console.error(error);process.exitCode=1;});
