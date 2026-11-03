const fs=require('fs'),vm=require('vm'),assert=require('assert');
const root=process.cwd()+'/outputs/driving-theory';let count=0;
const events={},els=new Map(),storage=new Map(),session=new Map();const element=()=>({innerHTML:'',textContent:'',style:{},classList:{toggle(){}},setAttribute(){},focus(){}});
const document={title:'',documentElement:{},addEventListener(n,f){(events[n]??=[]).push(f)},getElementById(id){if(!els.has(id))els.set(id,element());return els.get(id)},querySelector(){return null},body:{append(){}}};
const makeStorage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
const c=vm.createContext({document,localStorage:makeStorage(storage),sessionStorage:makeStorage(session),setTimeout(){},clearTimeout(){},setInterval(){},Date,Intl,console,crypto:require('crypto').webcrypto,Blob,URL});c.window=c;c.scrollTo=()=>{};
for(const file of ['data.js','question-revisions.js','learning-engine.js','learning-content.js','learning-content-extra.js','learning-lessons-v2.js','learning-explanations-v2.js','lesson-readings.js','lesson-illustrations.js','app.js','learning-ui.js'])vm.runInContext(fs.readFileSync(root+'/'+file,'utf8'),c,{filename:file});const run=s=>vm.runInContext(s,c);
if(fs.existsSync(root+'/learning-explanations-complete.js'))vm.runInContext(fs.readFileSync(root+'/learning-explanations-complete.js','utf8'),c);
run('authed=true');
for(const language of ['en','ru','uz','en-ru','en-uz']){
 run(`lang='${language}'`);
 for(const lesson of run('Content.lessons')){
  run(`openLesson('${lesson.id}')`);
  const html=run('lessonView()');
  assert(html.includes('chapter-study'),`${lesson.id} missing reading`);
  assert(html.includes('chapter-figures'),`${lesson.id} missing figures`);
  assert(!html.includes('undefined'));
  const figure=lesson.illustrations?.[0];
  if(figure){
  for(const part of language.split('-'))assert(html.includes(figure.caption[part]));
  if(figure.src){assert(fs.existsSync(root+'/'+figure.src));assert(html.includes('target="_blank"'));assert(html.includes('books/reader.html?'));}
  }
 }
}
count++;

for(const l of ['en','ru','uz','en-ru','en-uz']){run(`lang='${l}'`);for(const p of ['course','forYou','library']){run(`page='${p}';render()`);assert(!els.get('app').innerHTML.includes('undefined'));}count++;}
run("lang='en';openLesson('signals');act('lessonNext',{});act('lessonNext',{});act('lessonAnswer',{dataset:{index:'0'}})");assert(!run('lessonState(Content.lessons[0]).complete'));assert.equal(run('db.history.length'),1);assert(run('lessonView().includes(t("whyWrong"))'));run("act('lessonNext',{})");assert.equal(run('db.lessonDraft.step'),2);count++;
run("act('lessonRetry',{});act('lessonAnswer',{dataset:{index:'2'}});act('lessonNext',{});act('lessonAnswer',{dataset:{index:'1'}});act('lessonNext',{})");assert(run('lessonState(Content.lessons[0]).complete'));assert.equal(run('db.history.length'),3);assert(run('validDB(db)'));count++;
for(const l of run('Content.lessons')){run(`openLesson('${l.id}')`);for(let i=0;i<l.requiredStepIds.length;i++){const step=l.requiredStepIds[i];if(step.startsWith('check:'))run(`act('lessonAnswer',{dataset:{index:String(QUESTION_MAP.get('${step.slice(6)}').correct)}})`);run("act('lessonNext',{})")};assert(run(`lessonState(Content.lessons.find(x=>x.id==='${l.id}')).complete`));}count++;
assert.equal(run('metrics().questions["6-shablon:7"].incorrect'),1);assert(run('metrics().questions["6-shablon:7"].resolved'));assert(run('frequentQuestions(metrics()).some(x=>x.id==="6-shablon:7")'));count++;
run("lang='en-ru';page='forYou';render()");assert(els.get('app').innerHTML.includes('downloadPersonal'));assert(els.get('app').innerHTML.includes('Теперь')||els.get('app').innerHTML.includes('Now answered correctly'));count++;
for(const [id,x] of Object.entries(run('Content.explanations'))){assert(run(`QUESTION_MAP.has('${id}')`));assert(['en','ru','uz'].every(l=>x.why[l]));if(x.options)assert.equal(x.options.length,run(`QUESTION_MAP.get('${id}').en.opts.length`));}count++;
(async()=>{const def=await run('personalBookDefinition()');const json=JSON.stringify(def);assert(json.includes('Warning signals'));assert(json.includes('Предупредительный сигнал'));assert(json.includes('Practice test 6'));count++;console.log(`PASS ${count} UI scenarios: five languages, step gating, wrong-answer explanations, every lesson completion, history persistence shape, recovery frequency, content coverage, bilingual PDF definition.`)})().catch(e=>{console.error(e);process.exitCode=1});
