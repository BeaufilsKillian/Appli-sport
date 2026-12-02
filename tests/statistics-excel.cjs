const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {crc32}=require('node:zlib');
const {load}=require('./sync.cjs');
const {buildStatisticsExcel,excelColumn}=load('src/statisticsExcel.ts');
function unzip(bytes){
 const b=Buffer.from(bytes),files={};let at=0;
 while(b.readUInt32LE(at)===0x04034b50){
  const len=b.readUInt32LE(at+18),names=b.readUInt16LE(at+26),extra=b.readUInt16LE(at+28);
  const start=at+30+names+extra,data=b.subarray(start,start+len);
  assert.equal(crc32(data),b.readUInt32LE(at+14),'CRC ZIP standard');
  files[b.subarray(at+30,at+30+names).toString()]=data.toString();at=start+len;
 }
 assert.equal(b.readUInt32LE(at),0x02014b50);assert.equal(b.readUInt32LE(b.length-22),0x06054b50);return files;
}
const now=new Date('2026-12-02T12:00:00Z').getTime();
const templates=[{id:'p',title:"Push / test ' &"},{id:'q',title:"Push : test ' &"}];
const history=[{id:'s1',template_id:'p',template_title:templates[0].title,started_at:now-7*86400000,finished_at:now-7*86400000},{id:'s2',template_id:'p',template_title:templates[0].title,started_at:now,finished_at:now},{id:'old',template_id:'deleted',template_title:'Ancien programme',started_at:now,finished_at:now}];
const set=(id,session_id,exercise_id,weight,reps,ordinal=1,extra={})=>({id,session_id,exercise_id,weight,reps,ordinal,completed:1,set_kind:'normal',duration_seconds:null,rpe:null,finished_at:history.find(h=>h.id===session_id)?.finished_at??now,...extra});
const input={templates,templateExercises:[{template_id:'p',exercise_id:'bench',position:0},{template_id:'p',exercise_id:'plank',position:1},{template_id:'q',exercise_id:'new',position:0}],history,
 historySets:[set('a','s1','bench',60,10),set('b','s2','bench',50,12),set('c','s2','bench',45,11,2),set('d','s2','bench',20,8,3,{set_kind:'drop'}),set('e','s1','plank',0,0,1,{duration_seconds:60}),set('f','s2','plank',0,0,1,{duration_seconds:75}),set('g','old','new',12.5,10),set('uncompleted','s2','bench',900,10,4,{completed:0}),set('active','active','bench',800,10)],customExercises:[{id:'new',name:'=HYPERLINK("test") & <charge>'}],active:null};
const bytes=buildStatisticsExcel(input,now),files=unzip(bytes);
assert.deepEqual([excelColumn(0),excelColumn(25),excelColumn(26),excelColumn(16383)],['A','Z','AA','XFD']);
const workbook=files['xl/workbook.xml'];
assert.equal((workbook.match(/<sheet /g)||[]).length,5,'récapitulatif + programmes actuels et supprimé + historique');
assert(workbook.includes('(2)'),'noms de feuilles uniques après nettoyage');
const summary=files['xl/worksheets/sheet1.xml'];
assert(summary.includes('50 kg × 12'),'dernière charge, pas le record');assert(summary.includes('45 kg × 11'));assert(summary.includes('20 kg × 8 (drop)'));assert(summary.includes('-10 kg'));
assert(summary.includes('0:01:15'));assert(summary.includes('+15 s'));assert(summary.includes('Pas encore réalisé'));
const hist=files['xl/worksheets/sheet5.xml'];assert(!hist.includes('900'));assert(!hist.includes('800'));
assert(hist.includes('=HYPERLINK(&quot;test&quot;) &amp; &lt;charge&gt;'));assert(!hist.includes('<f>'),'texte utilisateur inerte');
assert(hist.includes('<autoFilter'));assert(hist.includes('state="frozen"'));
const charts=Object.entries(files).filter(([n])=>/^xl\/charts\/chart\d+\.xml$/.test(n));assert.equal(charts.length,3);assert(charts.some(([,s])=>s.includes('<c:v>60</c:v>')&&s.includes('<c:v>50</c:v>')));assert(charts.some(([,s])=>s.includes('<c:v>75</c:v>')));
const empty=unzip(buildStatisticsExcel({templates:[],templateExercises:[],history:[],historySets:[],customExercises:[]},now));assert(empty['xl/worksheets/sheet2.xml'].includes('Aucune séance terminée'));
assert.deepEqual(input.historySets[0].weight,60,'données sources inchangées');
const output=path.join(os.tmpdir(),'training-statistics-test.xlsx');fs.writeFileSync(output,bytes);
console.log('OK export Excel : ZIP/CRC, programmes, ancien historique, séries, dernières valeurs, durées, courbes, filtres, noms uniques, texte sûr, vide.');console.log(output);
