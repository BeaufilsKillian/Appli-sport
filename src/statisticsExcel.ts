import type { fetchOverview, HistorySet } from './db';
import { EXERCISES } from './catalogue';
import { xlsxPackage } from './xlsxPackage';

type Overview = Awaited<ReturnType<typeof fetchOverview>>;
type Cell = { value: string | number | null; style?: number };
type Chart = { title: string; first: number; last: number; valueCol: number; labelCol: number; row: number; col: number; endRow: number; endCol: number; color: string };
type Sheet = { name: string; rows: Map<number, Cell[]>; widths: number[]; charts: Chart[]; filter?: string; freeze?: number };
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const escape = (s: unknown) => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
export function excelColumn(n: number): string {
  let s = ''; for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
  return s;
}
function safeName(raw: string, used: Set<string>) {
  const base = raw.replace(/[\\/?*\[\]:\x00-\x1f]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Séance';
  let name = base, i = 2;
  while (used.has(name.toLocaleLowerCase())) { const suffix = ` (${i++})`; name = base.slice(0,31-suffix.length) + suffix; }
  used.add(name.toLocaleLowerCase()); return name;
}
const cell = (value: Cell['value'], style = 0): Cell => ({ value, style });
const excelDate = (time: number) => { const d = new Date(time); return (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) / 86400000) + 25569; };
const dateLabel = (time: number) => new Date(time).toLocaleString('fr-FR', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const duration = (seconds: number) => `${Math.floor(seconds/3600)}:${String(Math.floor(seconds%3600/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
function makeSheet(name: string, exportedAt: number, widths: number[]): Sheet {
  const s: Sheet = { name, rows: new Map(), widths: [3,...widths], charts: [] };
  s.rows.set(2,[cell(null),cell(name,1)]);
  s.rows.set(4,[cell(null),cell(`Export du ${dateLabel(exportedAt)} · séances terminées, séries validées`,2)]);
  return s;
}
const write = (s: Sheet, row: number, values: Cell[]) => s.rows.set(row,[cell(null),...values]);

/** Export complet, indépendant des filtres de l'écran Stat. Aucun envoi réseau. */
export function buildStatisticsExcel(data: Overview, exportedAt = Date.now()): Uint8Array<ArrayBuffer> {
  const used = new Set(['dernières performances','historique']);
  const summary = makeSheet('Dernières performances', exportedAt, [22,34,23,24,24,24,18]);
  const sheets: Sheet[] = [summary];
  const finished = new Map(data.history.filter(s => s.finished_at != null).map(s => [s.id,s]));
  const groups = new Map(data.templates.map(t => [t.id,{id:t.id,title:t.title}]));
  const membership = new Map(data.templates.map(t=>[t.id,new Set(data.templateExercises.filter(p=>p.template_id===t.id).map(p=>p.exercise_id))]));
  const sets = data.historySets.filter(s => {
    const session = finished.get(s.session_id);
    return s.completed === 1 && session && membership.get(session.template_id)?.has(s.exercise_id);
  }).sort((a,b) => a.finished_at-b.finished_at || a.session_id.localeCompare(b.session_id) || a.ordinal-b.ordinal || a.id.localeCompare(b.id));
  const names = new Map(data.customExercises.map(e => [e.id,e.name]));
  const nameOf = (id: string) => names.get(id) ?? EXERCISES.find(e=>e.id===id)?.name ?? `Exercice supprimé (${id})`;
  const maxSeries = Math.max(3, ...[...groups.keys()].flatMap(id => {
    const counts = new Map<string,number>();
    for (const s of sets) if (finished.get(s.session_id)?.template_id === id) { const key = `${s.session_id}/${s.exercise_id}/${s.duration_seconds != null}`; counts.set(key,(counts.get(key)??0)+1); }
    return [...counts.values()];
  }));
  if (maxSeries > 8000) throw new Error('Trop de séries par exercice pour le format Excel.');
  summary.widths = [3,22,34,23,...Array.from({length:maxSeries},()=>24),18];
  write(summary,6,[cell('Dernières séries réalisées par exercice',1)]);
  write(summary,7,['Séance','Exercice','Dernière séance',...Array.from({length:maxSeries},(_,i)=>`Série ${i+1}`),'Évolution*'].map(v=>cell(v,3)));
  let summaryRow = 8;
  for (const [groupIndex, group] of [...groups.values()].entries()) {
    const groupSets = sets.filter(s => finished.get(s.session_id)?.template_id === group.id);
    const plans = data.templateExercises.filter(p => p.template_id === group.id).sort((a,b)=>a.position-b.position);
    const ids = [...new Set(plans.map(p=>p.exercise_id))];
    const sheet = makeSheet(safeName(group.title,used),exportedAt,[17,...Array.from({length:maxSeries*2},(_,i)=>i%2===0?13:10),16,3,...Array.from({length:8},()=>11)]);
    sheets.push(sheet);
    let top = 7;
    for (const id of ids) {
      const all = groupSets.filter(s=>s.exercise_id===id);
      const modes = all.length ? [...new Set(all.map(s=>s.duration_seconds != null))] : [plans.find(p=>p.exercise_id===id)?.planned_duration_seconds != null];
      for (const timed of modes) {
        const matching = all.filter(s => (s.duration_seconds != null) === timed);
        const sessionIds = [...new Set(matching.map(s=>s.session_id))];
        const rows = sessionIds.map(sessionId=>matching.filter(s=>s.session_id===sessionId));
        const latest = rows.at(-1) ?? [];
        const title = nameOf(id) + (modes.length>1 ? timed?' (durée)':' (charge)' : '');
        write(sheet,top,[cell(title,1)]);
        write(sheet,top+1,[cell(timed?'Durée maximale par séance (s), séries classiques':'Charge maximale par séance (kg), séries classiques',2)]);
        const head = top+2, first = head+1;
        write(sheet,head,['Date',...Array.from({length:maxSeries},(_,i)=>[timed?`S${i+1} (s)`:`S${i+1} (kg)`,'Rép.']).flat(),timed?'Max. (s)':'Max. (kg)'].map(v=>cell(v,3)));
        const maximum = (items: HistorySet[]) => {const classic=items.filter(s=>s.set_kind==='normal');return classic.length?Math.max(...classic.map(s=>timed?s.duration_seconds!:s.weight)):null;};
        rows.forEach((items,i)=>write(sheet,first+i,[cell(excelDate(items[0].finished_at),5),...Array.from({length:maxSeries},(_,n)=>[cell(items[n]?(timed?items[n].duration_seconds!:items[n].weight):null,timed?7:6),cell(items[n]&&!timed?items[n].reps:null,7)]).flat(),cell(maximum(items),timed?7:6)]));
        if (!rows.length) write(sheet,first,[cell('Pas encore réalisé',2)]);
        // Graphiques liés à des cellules consultables, dates textuelles sans ambiguïté.
        const valueCol = 2+maxSeries*2, labelCol = valueCol+11;
        rows.forEach((items,i)=>{
          const current = sheet.rows.get(first+i)!;
          while(current.length<=labelCol+1)current.push(cell(null));
          current[labelCol]=cell(dateLabel(items[0].finished_at));
          current[labelCol+1]=cell(maximum(items),timed?7:6);
        });
        // Réserver un bloc sous chaque tableau, puis placer le tableau suivant après.
        // Les marqueurs ET la transformation du graphique portent sa position réelle.
        const chartRow = first + Math.max(1,rows.length) + 1;
        sheet.charts.push({title:`${title} — ${timed?'durée (s)':'charge (kg)'}`,first,last:first+Math.max(1,rows.length)-1,valueCol:labelCol+1,labelCol,row:chartRow,col:1,endRow:chartRow+12,endCol:valueCol+1,color:['2563EB','7C3AED','EA580C'][groupIndex%3]});
        const firstValue=rows.map(maximum).find(v=>v!==null),lastValue=rows.map(maximum).filter(v=>v!==null).at(-1);
        const change=firstValue!==undefined&&lastValue!==undefined?lastValue-firstValue:null;
        write(summary,summaryRow++,[cell(group.title),cell(title),cell(latest.length?excelDate(latest[0].finished_at):null,5),...Array.from({length:maxSeries},(_,i)=>cell(latest[i]?`${timed?duration(latest[i].duration_seconds!):`${latest[i].weight.toLocaleString('fr-FR')} kg × ${latest[i].reps}`}${latest[i].set_kind==='drop'?' (drop)':''}`:null)),cell(change===null?'Pas encore réalisé':`${change>0?'+':''}${change.toLocaleString('fr-FR')} ${timed?'s':'kg'}`,change!==null&&change>0?8:0)]);
        top = chartRow + 15;
      }
    }
    if (!ids.length) write(sheet,7,[cell('Aucun exercice enregistré',2)]);
  }
  write(summary,summaryRow+2,[cell('* Évolution entre les premières et dernières performances classiques disponibles.',2)]);
  write(summary,summaryRow+3,[cell('Les dropsets restent détaillés ; ils sont exclus des courbes et de l’évolution.',2)]);
  const history=makeSheet('Historique',exportedAt,[23,24,34,12,16,16,15,16]);
  sheets.push(history);
  write(history,6,['Date','Séance','Exercice','Série','Charge (kg)','Répétitions','Durée (s)','Type'].map(v=>cell(v,3)));
  sets.forEach((s,i)=>write(history,i+7,[cell(excelDate(s.finished_at),5),cell(s.template_title),cell(nameOf(s.exercise_id)),cell(s.ordinal,7),cell(s.duration_seconds==null?s.weight:null,6),cell(s.duration_seconds==null?s.reps:null,7),cell(s.duration_seconds??null,7),cell(s.set_kind==='drop'?'Dropset':'Classique')]));
  history.filter=`B6:I${Math.max(6,sets.length+6)}`;history.freeze=6;
  if(!sets.length)write(history,7,[cell('Aucune séance terminée',2)]);
  return packageWorkbook(sheets);
}

function packageWorkbook(sheets: Sheet[]) {
  const files: Record<string,string> = {};
  const overrides: string[] = [];
  const type=(part:string,kind:string)=>overrides.push(`<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-officedocument.${kind}+xml"/>`);
  const rels=(entries:{id:string;type:string;target:string}[])=>XML+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${entries.map(e=>`<Relationship Id="${e.id}" Type="${REL}/${e.type}" Target="${escape(e.target)}"/>`).join('')}</Relationships>`;
  let chartId=0;
  sheets.forEach((sheet,i)=>{
    const number=i+1;
    if([...sheet.rows.keys()].some(r=>r>1048576))throw new Error('L’historique dépasse la limite de lignes Excel.');
    const rows=[...sheet.rows].sort((a,b)=>a[0]-b[0]).map(([r,cells])=>`<row r="${r}" ht="${r===2?30:24}" customHeight="1">${cells.map((c,col)=>c.value===null?'':`<c r="${excelColumn(col)}${r}" s="${r>=8&&r%2===0&&[0,5,6,7,8].includes(c.style??0)?9+(c.style??0):c.style??0}"${typeof c.value==='number'?'':' t="inlineStr"'}>${typeof c.value==='number'?`<v>${Number.isFinite(c.value)?c.value:0}</v>`:`<is><t xml:space="preserve">${escape(String(c.value).slice(0,32767))}</t></is>`}</c>`).join('')}</row>`).join('');
    files[`xl/worksheets/sheet${number}.xml`]=XML+`<worksheet xmlns="${NS}" xmlns:r="${REL}"><sheetViews><sheetView workbookViewId="0" showGridLines="0">${sheet.freeze?`<pane ySplit="${sheet.freeze}" topLeftCell="A${sheet.freeze+1}" activePane="bottomLeft" state="frozen"/>`:''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="24"/><cols>${sheet.widths.map((w,c)=>`<col min="${c+1}" max="${c+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>${sheet.filter?`<autoFilter ref="${sheet.filter}"/>`:''}${sheet.charts.length?'<drawing r:id="rId1"/>':''}</worksheet>`;
    type(`xl/worksheets/sheet${number}.xml`,'spreadsheetml.worksheet');
    if(sheet.charts.length){
      files[`xl/worksheets/_rels/sheet${number}.xml.rels`]=rels([{id:'rId1',type:'drawing',target:`../drawings/drawing${number}.xml`}]);
      const chartRels:{id:string;type:string;target:string}[]=[];
      const anchors=sheet.charts.map((chart,j)=>{
        chartId++;files[`xl/charts/chart${chartId}.xml`]=chartXml(sheet,chart,chartId);
        type(`xl/charts/chart${chartId}.xml`,'drawingml.chart');
        chartRels.push({id:`rId${j+1}`,type:'chart',target:`../charts/chart${chartId}.xml`});
        const pixelWidth = (width:number) => Math.floor(width*7+5);
        const x = sheet.widths.slice(0,chart.col).reduce((sum,w)=>sum+pixelWidth(w),0)*9525;
        const y = (chart.row*24+6)*12700;
        const width = sheet.widths.slice(chart.col,chart.endCol).reduce((sum,w)=>sum+pixelWidth(w),0)*9525;
        const height = (chart.endRow-chart.row)*24*12700;
        const marker = (name:string,row:number,col:number) => `<xdr:${name}><xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${name}>`;
        return `<xdr:twoCellAnchor editAs="oneCell">${marker('from',chart.row,chart.col)}${marker('to',chart.endRow,chart.endCol)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${j+2}" name="Graphique ${j+1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${width}" cy="${height}"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="${REL}" r:id="rId${j+1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
      });
      files[`xl/drawings/drawing${number}.xml`]=XML+`<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anchors.join('')}</xdr:wsDr>`;
      files[`xl/drawings/_rels/drawing${number}.xml.rels`]=rels(chartRels);type(`xl/drawings/drawing${number}.xml`,'drawing');
    }
  });
  files['xl/workbook.xml']=XML+`<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((s,i)=>`<sheet name="${escape(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`;
  files['xl/_rels/workbook.xml.rels']=rels([...sheets.map((_,i)=>({id:`rId${i+1}`,type:'worksheet',target:`worksheets/sheet${i+1}.xml`})),{id:`rId${sheets.length+1}`,type:'styles',target:'styles.xml'}]);
  files['_rels/.rels']=rels([{id:'rId1',type:'officeDocument',target:'xl/workbook.xml'}]);
  files['xl/styles.xml']=stylesXml();
  type('xl/workbook.xml','spreadsheetml.sheet.main');type('xl/styles.xml','spreadsheetml.styles');
  files['[Content_Types].xml']=XML+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${overrides.join('')}</Types>`;
  return xlsxPackage(files);
}
function stylesXml(){
  const fonts=[['172033',11,false],['172033',17,true],['65718A',11,false],['FFFFFF',11,true],['15803D',11,true]] as const;
  const xf=(font:number,fill:number,num=0)=>`<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"${font===3||num===164?' horizontal="center"':''}/></xf>`;
  return XML+`<styleSheet xmlns="${NS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/><numFmt numFmtId="165" formatCode="0.0"/></numFmts><fonts count="5">${fonts.map(([color,size,bold])=>`<font><sz val="${size}"/><color rgb="FF${color}"/><name val="Arial"/>${bold?'<b/>':''}</font>`).join('')}</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF243B64"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F4FA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="18">${[xf(0,0),xf(1,0),xf(2,0),xf(3,2),xf(0,3),xf(0,0,164),xf(0,0,165),xf(0,0,1),xf(4,0),xf(0,3),xf(1,3),xf(2,3),xf(3,3),xf(0,3),xf(0,3,164),xf(0,3,165),xf(0,3,1),xf(4,3)].join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}
function chartXml(sheet:Sheet,chart:Chart,id:number){
  const ref=(col:number)=>escape(`'${sheet.name.replace(/'/g,"''")}'!$${excelColumn(col)}$${chart.first}:$${excelColumn(col)}$${chart.last}`);
  const points=(col:number,numeric:boolean)=>Array.from({length:chart.last-chart.first+1},(_,i)=>{const v=sheet.rows.get(chart.first+i)?.[col]?.value;return v==null?'':`<c:pt idx="${i}"><c:v>${numeric?Number(v):escape(v)}</c:v></c:pt>`;}).join('');
  const count=chart.last-chart.first+1,x=id*2+1,y=id*2+2;
  return XML+`<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><c:lang val="fr-FR"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="fr-FR" sz="1200"/><a:t>${escape(chart.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:plotArea><c:layout/><c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${escape(chart.title)}</c:v></c:tx><c:spPr><a:ln w="25400"><a:solidFill><a:srgbClr val="${chart.color}"/></a:solidFill><a:prstDash val="solid"/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="4"/></c:marker><c:cat><c:strRef><c:f>${ref(chart.labelCol)}</c:f><c:strCache><c:ptCount val="${count}"/>${points(chart.labelCol,false)}</c:strCache></c:strRef></c:cat><c:val><c:numRef><c:f>${ref(chart.valueCol)}</c:f><c:numCache><c:formatCode>0.0</c:formatCode><c:ptCount val="${count}"/>${points(chart.valueCol,true)}</c:numCache></c:numRef></c:val><c:smooth val="0"/></c:ser><c:axId val="${x}"/><c:axId val="${y}"/></c:lineChart><c:catAx><c:axId val="${x}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="b"/><c:tickLblPos val="nextTo"/><c:crossAx val="${y}"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/></c:catAx><c:valAx><c:axId val="${y}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="l"/><c:majorGridlines/><c:numFmt formatCode="0.0" sourceLinked="0"/><c:tickLblPos val="nextTo"/><c:crossAx val="${x}"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx></c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
}

