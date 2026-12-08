(function(g){'use strict';
 const DAYS=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
 const defaultDays={lunch:[0,1,2,3,4],dinner:[0,1,2,3,4,5,6]};
 const dateStr=d=>d.toISOString().slice(0,10);
 function add(date,n){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return dateStr(d);}
 function currentWeek(now=new Date()){const local=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const part=k=>local.find(x=>x.type===k).value;const iso=`${part('year')}-${part('month')}-${part('day')}`;const d=new Date(iso+'T12:00:00Z');return add(iso,-((d.getUTCDay()+1)%7));}
 function days(week){return DAYS.map((name,i)=>({name,date:add(week,i)}));}
 function normalize(s){return String(s||'').normalize('NFKC').replace(/[\u200c\u200f\u200e\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');}
 const mealMatch=(x,m)=>normalize(x.meal)===normalize(m==='lunch'?'ناهار':'شام');
 function completeness(items,week,meal,expected){const dates=days(week);const missing=expected.filter(i=>!items.some(x=>mealMatch(x,meal)&&x.date===dates[i].date));return{missing,total:expected.length,filled:expected.length-missing.length,complete:expected.length>0&&missing.length===0};}
 function best(items){const scores=items.map(x=>x.score).filter(s=>typeof s==='number'&&s>0&&s<=5);return scores.length?Math.max(...scores):null;}
 function settings(raw={}){return{lunch:Array.isArray(raw.lunch)?raw.lunch:[],dinner:Array.isArray(raw.dinner)?raw.dinner:[],days:raw.days&&typeof raw.days==='object'?raw.days:{},interval:[60,120,180,300,600].includes(raw.interval)?raw.interval:180,enabled:raw.enabled!==false};}
 function expected(s,m,id){const a=s.days?.[m]?.[id];return Array.isArray(a)?a.filter(i=>Number.isInteger(i)&&i>=0&&i<7):defaultDays[m];}
 // Compensating reservation, never retry the new food or cancel a different reservation.
 async function recoverChange({previous,target,read,same,canAct,settled,wait,restore}){
   const classify=rows=>!Array.isArray(rows)?'unknown':rows.length===0?'empty':rows.length===1&&same(rows[0],target)?'changed':rows.length===1&&same(rows[0],previous)?'unchanged':'occupied';
   try{
     if(!canAct()||!await settled())return 'unknown';
     let state=classify(await read());if(state!=='empty')return state;
     await wait();if(!canAct()||!await settled())return 'unknown';
     state=classify(await read());if(state!=='empty')return state;
     try{await restore();}catch{/* read the real result, even on UI timeout */}
     if(!canAct()||!await settled())return 'unknown';
     state=classify(await read());return state==='unchanged'?'restored':state==='empty'?'failed':state;
   }catch{return 'unknown';}
 }
 const model={DAYS,add,currentWeek,days,normalize,mealMatch,completeness,best,settings,expected,recoverChange};g.SamadModel=model;if(typeof module!=='undefined')module.exports=model;
})(globalThis);
