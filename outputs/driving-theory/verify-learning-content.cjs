'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
function verify(root=__dirname){
 const c={window:{}};vm.createContext(c);
 for(const file of ['data.js','question-revisions.js','learning-content.js','learning-content-extra.js','learning-lessons-v2.js','learning-explanations-v2.js','learning-explanations-complete.js','learning-curriculum.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
 const content=c.window.DriveContent;
 // data.js declares a global lexical catalog; retrieve it without relying on window.
 const keys=vm.runInContext('typeof TESTS!=="undefined"?TESTS:typeof DATA!=="undefined"?DATA:null',c);
 assert(keys,'Question catalog is required');
 const catalog=Array.isArray(keys)?keys:Object.values(keys);
 const questions=catalog.flatMap(test=>(test.questions||test.qs||[]).map((q,i)=>({...q,id:test.id+':'+i})));
 assert.equal(questions.length,1139,'The complete supplied bank must remain available');
 const langs=['en','ru','uz'],lessonIds=new Set(content.lessons.map(l=>l.id));
 const localized=(x,min,where)=>langs.forEach(l=>assert(typeof x?.[l]==='string'&&x[l].trim().length>=min,where+': missing or too short '+l));
 for(const q of questions){
  const x=content.explanations[q.id];assert(x,'Missing explanation '+q.id);
  localized(x.why,80,q.id+' rationale');assert.equal(x.options?.length,q.en.opts.length,q.id+' choice count');
  x.options.forEach((o,i)=>localized(o,25,q.id+' choice '+i));
  assert(lessonIds.has(x.topicId),q.id+' has no matching lesson');
  assert(x.source?.url&&x.source?.reference,q.id+' lacks source');
  for(const l of langs)assert(!/explanation (?:pending|coming soon)|todo|placeholder/i.test(x.why[l]),q.id+' placeholder');
 }
 const qids=new Set(questions.map(q=>q.id));let unitCount=0;
 for(const lesson of content.lessons){
  assert.equal(lesson.contentVersion,'2');localized(lesson.title,3,lesson.id);assert(lesson.units?.length,lesson.id+' is unfinished');
  assert.equal(new Set(lesson.requiredStepIds).size,lesson.requiredStepIds.length,lesson.id+' repeated steps');
  for(const u of lesson.units){
   unitCount++;localized(u.title,3,u.id);localized(u.teaching,450,u.id);localized(u.example,130,u.id);localized(u.mistake,75,u.id);
   assert(u.takeaways?.length>=3,u.id+' missing takeaways');u.takeaways.forEach(x=>localized(x,15,u.id));
   assert(u.pages?.length,u.id+' source pages');assert(lesson.requiredStepIds.includes('unit:'+u.id),u.id+' unreachable');
   for(const f of u.figures||[])assert(fs.existsSync(path.join(root,f.src)),u.id+' missing image '+f.src);
  }
  assert(lesson.questionIds.length,lesson.id+' missing practice');for(const id of lesson.questionIds){assert(qids.has(id),id+' not in bank');assert(lesson.requiredStepIds.includes('check:'+id),id+' check unreachable');}
 }
 assert.equal(content.lessons.length,24);assert.equal(unitCount,67);
 return {questions:questions.length,explanations:questions.length,chapters:content.lessons.length,sections:unitCount};
}
module.exports={verify};if(require.main===module)console.log(JSON.stringify(verify()));
