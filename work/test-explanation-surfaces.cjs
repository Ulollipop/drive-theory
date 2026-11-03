const fs=require('fs'),vm=require('vm'),assert=require('assert');
const root=process.cwd()+'/outputs/driving-theory';let count=0;
const events={},els=new Map(),storage=new Map(),session=new Map();const element=()=>({innerHTML:'',textContent:'',style:{},classList:{toggle(){}},setAttribute(){},focus(){}});
const document={title:'',documentElement:{},addEventListener(n,f){(events[n]??=[]).push(f)},getElementById(id){if(!els.has(id))els.set(id,element());return els.get(id)},querySelector(){return null},body:{append(){}}};
const makeStorage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
const c=vm.createContext({document,localStorage:makeStorage(storage),sessionStorage:makeStorage(session),setTimeout(){},clearTimeout(){},setInterval(){},Date,Intl,console,crypto:require('crypto').webcrypto,Blob,URL});c.window=c;c.scrollTo=()=>{};
for(const file of ['data.js','question-revisions.js','learning-engine.js','learning-content.js','learning-content-extra.js','learning-lessons-v2.js','learning-explanations-v2.js','lesson-readings.js','lesson-illustrations.js','app.js','learning-ui.js'])vm.runInContext(fs.readFileSync(root+'/'+file,'utf8'),c,{filename:file});const run=s=>vm.runInContext(s,c);
if(fs.existsSync(root+'/learning-explanations-complete.js'))vm.runInContext(fs.readFileSync(root+'/learning-explanations-complete.js','utf8'),c);
if(process.argv.includes('--drafts')){
 const drafts={};
 for(const file of fs.readdirSync('work/content-v3/question-drafts').filter(f=>f.endsWith('.json'))){
  const x=JSON.parse(fs.readFileSync('work/content-v3/question-drafts/'+file,'utf8'));
  drafts[x.id]={id:x.id,topicId:x.topic_id,why:x.why,options:x.options,notice:x.notice,
   source:{url:'books/reader.html?lang=en&page='+x.source_pages[0],title:'Source book',reference:'Pages '+x.source_pages.join(', ')}};
 }
 run(`Object.assign(Content.explanations,${JSON.stringify(drafts)})`);
}
run('authed=true');
const ids=run('Object.keys(Content.explanations).slice(0,3)');
run(`globalThis.surfaceIds=${JSON.stringify(ids)};globalThis.surfaceAnswers=surfaceIds.map((id,i)=>i===0?QUESTION_MAP.get(id).correct:i===1?(QUESTION_MAP.get(id).correct+1)%QUESTION_MAP.get(id).en.opts.length:null);db.history=[{id:'surface-history',testId:'mistakes',kind:'practice',bankVersion:DriveBank.version,mode:'learn',lang:'en',qids:surfaceIds,answers:surfaceAnswers,startedAt:Date.now()-60000,finishedAt:Date.now(),expired:false}];reviewId='surface-history';reviewFilter='all'`);
const snapshot=run('JSON.stringify(db)');
for(const language of ['en','ru','uz','en-ru','en-uz']){
 run(`lang='${language}'`);
 for(const view of ['resultView()','reviewView()']){
  const html=run(view);
  for(const id of ids){
   assert(html.includes(`data-explanation-id="${id}"`),`${language}: ${view}: missing ${id}`);
   for(const l of language.split('-'))assert(html.includes(run(`esc(Content.explanations['${id}'].why['${l}'])`)));
  }
  assert(!html.includes('undefined'));
 }
 const mistakes=run('mistakesView()');
 for(const id of ids.slice(1))assert(mistakes.includes(`data-explanation-id="${id}"`));
 for(const i of [0,1,2]){
  run(`db.active={id:'active-surface',testId:'mistakes',bankVersion:DriveBank.version,mode:'learn',lang:'${language}',qids:surfaceIds,answers:surfaceAnswers,current:${i},startedAt:Date.now()}`);
  const practice=run('quizView()');
  assert.equal(practice.includes('data-explanation-id='),i!==2,'Practice reveals explanation only after answering');
 }
 run("db.active.mode='exam';db.active.current=0");
 assert(!run('quizView()').includes('data-explanation-id='),'Do not reveal answers during a live mock exam');
}
run(`db=JSON.parse(${JSON.stringify(snapshot)});reviewId='surface-history';reviewFilter='all';lang='en'`);
assert(run('reviewView()').includes(`data-explanation-id="${ids[0]}"`),'Restored history must resolve explanation by stable question ID');
assert(run(`explanationHTML(QUESTION_MAP.get('${ids[0]}'),QUESTION_MAP.get('${ids[0]}').correct)`).includes('class="explanation" open'),'Correct answers must open explanations too');
for(const language of ['en','ru','uz','en-ru','en-uz']){
 run(`lang='${language}'`);
 for(const id of run('Object.keys(Content.explanations)')){
  const html=run(`explanationHTML(QUESTION_MAP.get(${JSON.stringify(id)}),QUESTION_MAP.get(${JSON.stringify(id)}).correct)`);
  for(const l of language.split('-')){
   assert(html.includes(run(`esc(Content.explanations[${JSON.stringify(id)}].why[${JSON.stringify(l)}])`)),`${id}: missing ${l} main explanation`);
   for(const option of run(`Content.explanations[${JSON.stringify(id)}].options`))
    assert(html.includes(run(`esc(${JSON.stringify(option[l])})`)),`${id}: missing ${l} option rationale`);
  }
 }
}
console.log('PASS: practice, results, mistakes, history, restored history, correct/wrong/skipped answers, five languages; live exam answers remain hidden.');

// Every available question must survive the real review/mistake/result renderers.
run("lang='en';db.active=null;globalThis.allIds=Object.keys(Content.explanations);db.history=[{id:'all-question-review',testId:'mistakes',kind:'practice',bankVersion:DriveBank.version,mode:'learn',lang:'en',qids:allIds,answers:allIds.map(id=>(QUESTION_MAP.get(id).correct+1)%QUESTION_MAP.get(id).en.opts.length),startedAt:1,finishedAt:2}];reviewId='all-question-review';reviewFilter='all'");
for(const view of ['reviewView()','mistakesView()','resultView()']){
 const html=run(view);
 assert.equal((html.match(/data-explanation-id=/g)||[]).length,run('allIds.length'),view+' must include every question explanation');
}
console.log('PASS: all '+run('allIds.length')+' explanations in history, mistakes and results.');

// Corrected wording and keys must not silently rewrite old scores or original answers.
run("lang='en';db.history=[{id:'legacy-key',testId:'41-shablon',mode:'learn',lang:'en',qids:['41-shablon:14'],answers:[2],startedAt:1,finishedAt:2}];reviewId='legacy-key';reviewFilter='all'");
assert.equal(run('summary(db.history[0]).correct'),1,'Legacy score retains old key');
assert.equal(run('metrics().questions["41-shablon:14"].correct'),1,'Learning metrics retain old key');
assert(run('reviewView()').includes('Your original question, answer and score are preserved above'));
assert(run('reviewView()').includes(run("esc(DriveBank.legacyQuestions['41-shablon:14'].en.opts[2])")),'Original chosen option remains visible');
run('db.history[0].bankVersion=DriveBank.version');
assert.equal(run('summary(db.history[0]).correct'),0,'New version uses corrected key');
run("db.active={id:'legacy-active',testId:'41-shablon',mode:'learn',lang:'en',qids:['41-shablon:14','1-shablon:0'],answers:[2,3],current:0,startedAt:1,deadline:null}");
run('quizView()');
assert.equal(run('db.active.answers[0]'),null,'Revised active question needs a new answer');
assert.equal(run('db.active.answers[1]'),3,'Unchanged active answer retained');
assert.equal(run('db.active.bankVersion'),run('DriveBank.version'));
console.log('PASS: old scores and wording, current corrected keys, metrics, and active-attempt upgrade.');
