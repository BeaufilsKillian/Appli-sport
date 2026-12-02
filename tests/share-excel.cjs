const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const code=ts.transpileModule(fs.readFileSync('src/shareExcel.web.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function client(nav){
 let clicked=0,appended=0,removed=0,revoked=0;
 const link={click(){clicked++;},remove(){removed++;}};
 const mod={exports:{}};
 new Function('module','exports','navigator','document','URL','setTimeout',code)(mod,mod.exports,nav,{createElement:()=>link,body:{appendChild(){appended++;}}},{createObjectURL:()=> 'blob:test',revokeObjectURL(){revoked++;}},fn=>fn());
 return {share:mod.exports.shareExcel,stats:()=>({clicked,appended,removed,revoked}),link};
}
(async()=>{
 const bytes=new Uint8Array([80,75,3,4]);
 let called=false,sharing=false;
 const phone=client({canShare:({files})=>files[0].name.endsWith('.xlsx'),share:({files})=>{called=true;sharing=true;assert.equal(files[0].type,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');return Promise.resolve();}});
 const task=phone.share('training.xlsx',bytes);assert(called,'le partage est appelé avant toute attente : activation utilisateur iOS');await task;assert(sharing);assert.equal(phone.stats().clicked,0);
 const cancelled=client({canShare:()=>true,share:()=>Promise.reject(Object.assign(new Error(),{name:'AbortError'}))});await cancelled.share('x.xlsx',bytes);assert.equal(cancelled.stats().clicked,0,'annulation respectée');
 for(const nav of [{},{canShare:()=>false,share:()=>{throw Error('ne pas partager');}},{canShare:()=>true,share:()=>Promise.reject(Object.assign(new Error(),{name:'NotAllowedError'}))}]){
  const fallback=client(nav);await fallback.share('training.xlsx',bytes);assert.deepEqual(fallback.stats(),{clicked:1,appended:1,removed:1,revoked:1});assert.equal(fallback.link.download,'training.xlsx');
 }
 console.log('OK export téléphone : partage immédiat du fichier XLSX, annulation et téléchargement de secours.');
})().catch(error=>{console.error(error);process.exitCode=1;});
