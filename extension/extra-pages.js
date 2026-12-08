(() => {
'use strict';
const M=globalThis.SamadModel;
const path=()=>location.pathname.replace(/\/$/,'');
const norm=s=>M.normalize(s).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[\u200b\u202a-\u202e\u2066-\u2069]/g,'');
const visible=e=>e?.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
const txt=e=>norm(e?.textContent);
const label='تنظیمات سماد پلاس';
const namesClass='sp-report-food-names';
let enabled=false, prevPath='', lastKey='', lastAttempt=0, pending=false, result=null, epoch=0;
function make(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
function options(){chrome.runtime.sendMessage({type:'samad-open-options'}).then(ok=>{if(!ok)window.open(chrome.runtime.getURL('options.html'),'_blank');}).catch(()=>window.open(chrome.runtime.getURL('options.html'),'_blank'));}
function exact(root,text){return [...root.querySelectorAll('a,button,span,div,p,label')].filter(e=>visible(e)&&txt(e)===norm(text)&&!Array.from(e.children).some(c=>txt(c)===norm(text)));}
function dashboard(){if(document.querySelector('#sp-home-settings'))return;
 const titles=['رزرو غذا','روز فروش','تغییر رمز دوم','هم‌گروهی','وضعیت رزروها','گزارش عملکرد'];
 const reserve=exact(document.body,titles[0]);
 // Identify the real feature grid by the presence of multiple distinct feature labels.
 let grid=null;for(const e of reserve){for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const count=titles.filter(t=>exact(p,t).length).length;if(count>=4){grid=p;break;}}if(grid)break;}
 const btn=make('button','sp-home-settings');btn.id='sp-home-settings';btn.type='button';btn.setAttribute('aria-label',label);const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 48 48');svg.setAttribute('width','48');svg.setAttribute('height','48');svg.setAttribute('aria-hidden','true');const gear=document.createElementNS(svg.namespaceURI,'path');gear.setAttribute('d','M20 5h8l1 6 4 2 6-2 4 7-5 4v4l5 4-4 7-6-2-4 2-1 6h-8l-1-6-4-2-6 2-4-7 5-4v-4l-5-4 4-7 6 2 4-2z');gear.setAttribute('fill','none');gear.setAttribute('stroke','currentColor');gear.setAttribute('stroke-width','2.2');gear.setAttribute('stroke-linejoin','round');const c=document.createElementNS(svg.namespaceURI,'circle');c.setAttribute('cx','24');c.setAttribute('cy','24');c.setAttribute('r','7');c.setAttribute('stroke','currentColor');c.setAttribute('stroke-width','2.2');c.setAttribute('fill','none');svg.append(gear,c);btn.append(svg,make('span','',label));btn.onclick=e=>{if(e.isTrusted)options();};
 if(grid){const display=getComputedStyle(grid).display;if(display==='grid'||display==='flex'){const child=Array.from(grid.children).find(c=>titles.some(t=>exact(c,t).length));const wrapper=make('div','sp-home-settings-wrap');if(child)wrapper.className=child.className+' sp-home-settings-wrap';wrapper.append(btn);grid.append(wrapper);return;} // otherwise add a separate feature immediately below the grid
 grid.after(btn);return;}
 // Conservative fallback: add beside the actual reserve feature, not inside an existing clickable tile.
 const r=reserve[0];if(r){const tile=r.closest('a,button,[role="button"],.cursor-pointer');if(tile&&tile.parentElement){tile.after(btn);}}
}
// Actual Ant Design table structure from the two native page scans.
const months=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const dayNames=M.DAYS.map(norm), monthNames=months.map(norm);
const fmt=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
const parts=d=>Object.fromEntries(fmt.formatToParts(new Date(d+'T12:00:00Z')).map(p=>[p.type,+p.value]));
function dateInfo(cell){
 const wrap=cell.querySelector('.dayName-wrapper'); if(!wrap)return null;
 const text=norm(wrap.textContent);
 const match=text.match(new RegExp('^('+[...dayNames].sort((a,b)=>b.length-a.length).join('|')+')([0-9]{1,2})('+monthNames.join('|')+')([0-9]{4})?$'));
 if(!match)return null;
 const day=+match[2]; if(day<1||day>31)return null;
 return {weekday:dayNames.indexOf(match[1]),day,month:monthNames.indexOf(match[3])+1,year:match[4]?+match[4]:null};
}
let dateMemo=null;
function resolveWeek(dates){
 const base=M.currentWeek(), key=base+'|'+JSON.stringify(dates);if(dateMemo?.key===key)return dateMemo.value;
 const candidates=[];for(let i=-52;i<=52;i++){const w=M.add(base,i*7);if(dates.every((d,j)=>{const p=parts(M.add(w,j));return p.day===d.day&&p.month===d.month&&(d.year===null||p.year===d.year);}))candidates.push(w);}
 const value=candidates.length===1?candidates[0]:null;dateMemo={key,value};return value;
}
function scan(){
 const found=[];
 for(const table of document.querySelectorAll('.ant-table-content > table')){
   if(!visible(table)||table.closest('.ant-spin-container.ant-spin-blur'))continue;
   const header=table.querySelector(':scope > thead.ant-table-thead > tr');if(!header)continue;
   const headers=[...header.cells].map(c=>norm(c.textContent));
   if(headers.length!==3||headers[0]!==norm('تاریخ')||headers[1]!==norm('ناهار')||headers[2]!==norm('شام'))continue;
   const rows=[...table.querySelectorAll(':scope > tbody.ant-table-tbody > tr.ant-table-row.ant-table-row-level-0')];
   if(rows.length!==7)continue;
   const mapped=rows.map(row=>{const cells=[...row.cells];if(cells.length!==3||cells.some(c=>c.tagName!=='TD'||c.colSpan!==1||c.rowSpan!==1||!c.classList.contains('ant-table-cell')))return null;
      const [dateCell,lunch,dinner]=cells;const date=dateInfo(dateCell);return date?{row,date,lunch,dinner}:null;});
   if(mapped.some((r,i)=>!r||r.date.weekday!==i))continue;
   const week=resolveWeek(mapped.map(r=>r.date));if(week)found.push({table,rows:mapped,week});
 }
 return found.length===1?found[0]:null;
}
function ask(week){return new Promise((resolve,reject)=>{const id=crypto.randomUUID();const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',handler);};const handler=e=>{const d=e.data;if(e.source!==window||e.origin!==location.origin||d?.channel!=='samad-plus-result'||d.id!==id)return;cleanup();d.error?reject(Error(d.error)):resolve(d.value);};const timer=setTimeout(()=>{cleanup();reject(Error('TIMEOUT'));},24000);window.addEventListener('message',handler);window.postMessage({channel:'samad-plus-query',id,action:'reserves',week},location.origin);});}
function clear(){document.querySelectorAll('.'+namesClass).forEach(e=>e.remove());}
function paint(info,data){
 const keep=new Set();
 for(let i=0;i<7;i++){const date=M.add(info.week,i), r=info.rows[i];
   for(const [role,meal] of [['lunch','ناهار'],['dinner','شام']]){
     const cell=r[role]; const old=cell.querySelector(':scope > .'+namesClass);
     // The bridge returns only personal reserves; retain native counts, status and click target.
     const entries=data.filter(x=>x.date===date&&norm(x.meal)===norm(meal)&&typeof x.foodName==='string'&&x.foodName.trim());
     const labels=[...new Map(entries.map(x=>{const food=x.foodName.trim(),self=typeof x.selfName==='string'?x.selfName.trim():'';return [JSON.stringify([food,self]),{food,self}];})).values()];
     if(!labels.length){old?.remove();continue;}
     const n=old||make('div',namesClass);keep.add(n);
     if(!old){for(const [k,v] of Object.entries({display:'block',width:'100%','min-width':'0',height:'auto','max-height':'none','text-align':'center','white-space':'normal'}))n.style.setProperty(k,v,'important');}
     const signature=JSON.stringify(labels);
     if(n.dataset.spLabels!==signature){
       const blocks=labels.map(({food,self})=>{
         const block=make('div','sp-report-food-pair');
         // Samad applies flex-row styling to table descendants. Isolate our two lines.
         for(const [k,v] of Object.entries({display:'flex','flex-direction':'column','flex-wrap':'nowrap','align-items':'stretch','justify-content':'center',width:'100%','min-width':'0',height:'auto','max-height':'none',gap:'0'}))block.style.setProperty(k,v,'important');
         function line(cls,text){const el=make('div',cls,text);for(const [k,v] of Object.entries({display:'block',width:'100%','min-width':'0',height:'auto','max-height':'none',flex:'0 0 auto','text-align':'center','white-space':'normal','overflow-wrap':'anywhere','line-height':'20px','font-family':'inherit','font-size':'13px','font-weight':'500',color:cls==='sp-report-self-line'?'#315e38':'rgba(0,0,0,.88)'}))el.style.setProperty(k,v,'important');return el;}
         block.append(line('sp-report-food-line',food));if(self)block.append(line('sp-report-self-line',self));return block;
       });
       n.replaceChildren(...blocks);n.dataset.spLabels=signature;
     }
     if(!old){n.title='غذا و سلف رزروشده توسط خودت';cell.append(n);}
   }
 }
 // Clean only our own annotations, including nodes left behind after a native redraw.
 document.querySelectorAll('.'+namesClass).forEach(n=>{if(!keep.has(n))n.remove();});
}
function reset(){epoch++;lastKey='';lastAttempt=0;result=null;clear();}
async function report(){
 const info=scan();if(!info){if(lastKey)reset();return;}
 const w=info.week;if(w!==lastKey){reset();lastKey=w;}
 if(result)paint(info,result);
 if(pending||Date.now()-lastAttempt<(result?60000:8000))return;
 pending=true;lastAttempt=Date.now();const token=epoch;
 try{const data=await ask(w);if(token!==epoch||path()!=='/food/reserves-report'||!enabled||!Array.isArray(data))return;
   const current=scan();if(!current||current.week!==w)return;
   result=data;paint(current,data);
 }catch{/* Preserve native view, retry on a bounded schedule. */}finally{pending=false;}
}
function tick(){const p=path();if(p!==prevPath){prevPath=p;reset();document.querySelector('#sp-home-settings')?.closest('.sp-home-settings-wrap')?.remove();document.querySelector('#sp-home-settings')?.remove();}if(p==='/food')dashboard();if(p==='/food/reserves-report'&&enabled&&!document.hidden)report();if(!enabled&&lastKey)reset();}
chrome.storage.local.get('samadSettings').then(x=>{enabled=M.settings(x.samadSettings).enabled;tick();});chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c.samadSettings){enabled=M.settings(c.samadSettings.newValue).enabled;tick();}});setInterval(tick,750);
})();
