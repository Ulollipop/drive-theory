const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = __dirname;
const publicFiles = ['index.html','style.css','app.js','data.js','question-revisions.js','icon.svg','assets','learning-engine.js','learning-content.js','learning-lessons-v2.js','learning-explanations-v2.js','learning-explanations-complete.js','lesson-illustrations.js','lesson-readings.js','learning-curriculum.js','learning-ui.js','learning-curriculum-ui.js','cloud-sync.js','local-accounts.js','admin-ui.js','public-config.js','books.js','books','vendor'];
if (fs.existsSync(path.join(root, 'learning-content-extra.js'))) publicFiles.push('learning-content-extra.js');
for (const name of [...publicFiles.filter(name => name.endsWith('.js')),'books/reader.js']) new vm.Script(fs.readFileSync(path.join(root,name),'utf8'),{filename:name});
// Refuse to deploy a bank with absent or mismatched multilingual explanations.
const bankContext=vm.createContext({});bankContext.window=bankContext;
for(const name of ['data.js','question-revisions.js','learning-engine.js','learning-content.js','learning-content-extra.js','learning-lessons-v2.js','learning-explanations-v2.js','learning-explanations-complete.js'])
  vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),bankContext,{filename:name});
const coverage=vm.runInContext(`TESTS.flatMap(t=>t.questions).map(q=>{const x=DriveContent.explanations[q.id];return {id:q.id,valid:!!x&&x.reviewed!==false&&x.options?.length===q.en.opts.length&&['en','ru','uz'].every(l=>typeof x.why?.[l]==='string'&&x.why[l].trim().length>=40&&x.options.every(o=>typeof o[l]==='string'&&o[l].trim().length>=10))}})`,bankContext);
if(coverage.length!==1139||coverage.some(q=>!q.valid))throw Error('Incomplete explanation release: '+JSON.stringify(coverage.filter(q=>!q.valid)));
// Refuse to deploy unfinished guided chapters as well.
require('./verify-learning-content.cjs').verify(root);
const dist = path.join(root,'dist');
fs.rmSync(dist,{recursive:true,force:true});
fs.mkdirSync(dist,{recursive:true});
for(const name of publicFiles) fs.cpSync(path.join(root,name),path.join(dist,name),{recursive:true});
console.log('Built Drive: validated public scripts, lessons, books and question assets.');
