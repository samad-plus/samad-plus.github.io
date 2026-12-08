(() => {
 'use strict';
 const BASE='https://setad.dining.sharif.edu';
 const PROFILE='/rest/users/me';
 const LIST='/rest/reservations/selfs', PROGRAM='/rest/reservations/programs/v2', RESERVES='/rest/reserves';
 const P=XMLHttpRequest.prototype, open=P.open, send=P.send, set=P.setRequestHeader;
 const tracked=new WeakMap(), writes=new WeakSet(); let writePending=0, writeUncertain=false; let template=null, restaurants=null, nativeMenu=null, nativeSeq=0, nativePending=0, latestRequest=0;
 const nativeFetch=window.fetch;
 const normalize=s=>String(s||'').normalize('NFKC').replace(/[\u200c\u200f\u200e\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
 const isRead=(url,method)=>{try{const u=new URL(url,location.href);return String(method).toUpperCase()==='GET'&&u.origin===BASE&&([LIST,PROGRAM,RESERVES].includes(u.pathname)||(u.pathname===PROFILE&&['/food','/food/reserves-report'].includes(location.pathname.replace(/\/$/,''))))?u:null;}catch{return null;}};
 function isWrite(url,method){try{const u=new URL(url,location.href);return u.origin===BASE&&((String(method).toUpperCase()==='PUT'&&/^\/rest\/reserves\/[^/]+\/reserve$/.test(u.pathname))||(String(method).toUpperCase()==='DELETE'&&/^\/rest\/reserves\/[^/]+$/.test(u.pathname)));}catch{return false;}}
 function observe(u,data,native=false,requestId=0){if(native&&u.pathname===PROGRAM&&requestId===latestRequest&&Array.isArray(data?.payload?.selfWeekPrograms)){nativeMenu={selfId:u.searchParams.get("selfId"),week:(u.searchParams.get("weekStartDate")||"").slice(0,10),seq:++nativeSeq};}if(u.pathname===LIST&&Array.isArray(data?.payload)){restaurants=data.payload.filter(r=>r.id!=null&&typeof r.name==='string').map(r=>({id:String(r.id),name:r.name}));}}
 function readResponse(xhr){try{return xhr.responseType==='json'?xhr.response:JSON.parse(xhr.responseText);}catch{return null;}}
 P.open=function(method,url,...rest){const result=open.call(this,method,url,...rest);const u=isRead(url,method);if(u)tracked.set(this,{u,headers:[]});else tracked.delete(this);if(isWrite(url,method))writes.add(this);else writes.delete(this);return result;};
 P.setRequestHeader=function(k,v){const result=set.call(this,k,v);const t=tracked.get(this);if(t)t.headers.push([k,v]);return result;};
 P.send=function(...args){if(writes.has(this)){writePending++;this.addEventListener('loadend',()=>{writePending=Math.max(0,writePending-1);if(this.status===0||this.status>=500)writeUncertain=true;},{once:true});}const t=tracked.get(this);if(t){template={headers:t.headers.slice(),withCredentials:this.withCredentials};const program=t.u.pathname===PROGRAM;const rid=program?++latestRequest:0;if(program){nativePending++;nativeMenu=null;this.addEventListener('loadend',()=>{nativePending=Math.max(0,nativePending-1);},{once:true});}if(t.u.pathname!==PROFILE)this.addEventListener('load',()=>observe(t.u,readResponse(this),true,rid),{once:true});}return send.apply(this,args);};
 window.fetch=function(input,init){const u=isRead(typeof input==='string'||input instanceof URL?input:input?.url,init?.method||input?.method||'GET');if(u){try{template={headers:Array.from(new Headers(init?.headers||input?.headers).entries()),withCredentials:(init?.credentials||input?.credentials)==='include'};}catch{}}
 const program=u?.pathname===PROGRAM;const rid=program?++latestRequest:0;if(program){nativePending++;nativeMenu=null;}const writing=isWrite(typeof input==='string'||input instanceof URL?input:input?.url,init?.method||input?.method||'GET');if(writing)writePending++;let promise;try{promise=nativeFetch.apply(this,arguments);}catch(e){if(writing){writePending--;writeUncertain=true;}throw e;}if(writing)promise.then(r=>{if(r.status>=500||r.status===0)writeUncertain=true;},()=>{writeUncertain=true;}).finally(()=>{writePending=Math.max(0,writePending-1);});if(u&&u.pathname!==PROFILE)promise.then(r=>r.clone().json().then(d=>observe(u,d,true,rid))).catch(()=>{}).finally(()=>{if(program)nativePending=Math.max(0,nativePending-1);});return promise;};
 function get(path,params={}){return new Promise((resolve,reject)=>{if(!template){reject(new Error('SESSION_NOT_READY'));return;}const u=new URL(path,BASE);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);const x=new XMLHttpRequest();open.call(x,'GET',u.href,true);x.withCredentials=template.withCredentials;x.timeout=20000;for(const [k,v] of template.headers)set.call(x,k,v);x.onload=()=>{if(x.status!==200)return reject(new Error('HTTP_'+x.status));const d=readResponse(x);if(!d||!('payload' in d))return reject(new Error('BAD_RESPONSE'));observe(u,d);resolve(d.payload);};x.onerror=()=>reject(new Error('NETWORK'));x.ontimeout=()=>reject(new Error('TIMEOUT'));send.call(x);});}
 function menu(payload){if(!Array.isArray(payload?.selfWeekPrograms))throw new Error('BAD_MENU');
 return payload.selfWeekPrograms.flat(Infinity).filter(p=>p&&typeof p==='object'&&!p.hideInPanel&&typeof p.date==='string').flatMap(p=>{
   const types=Array.isArray(p.programFoodTypes)&&p.programFoodTypes.length?p.programFoodTypes.filter(t=>!t.hideInPanel):[{}];
   return types.map(t=>{
     const foods=Array.isArray(t.foodList)?t.foodList:[];
     const main=foods.find(f=>String(f.id)===String(t.foodId??p.foodId))||foods[0];
     const score=main?.averageScore;const votes=main?.voteCount;
     return {
       date:p.date.slice(0,10),selfId:String(p.selfId),programId:String(t.programId??p.programId),foodId:String(t.foodId??p.foodId),foodTypeId:String(t.foodTypeId??p.foodTypeId),cancelBlocked:!!p.cancelRuleViolated,meal:p.mealTypeName,name:t.foodNames||p.foodName||main?.name||'غذا',price:typeof t.price==='number'?t.price:p.price,
       score:typeof score==='number'&&score>=0&&score<=5&&votes!==0?score:null,votes:typeof votes==='number'?votes:null,blocked:!!p.reserveRuleViolated,
       details:foods.map(f=>({name:f.name,score:typeof f.averageScore==='number'?f.averageScore:null,votes:typeof f.voteCount==='number'?f.voteCount:null}))
     };
   });
 });}
 function reserves(payload,week){if(!Array.isArray(payload?.weekDays))throw new Error('BAD_RESERVES');const days=payload.weekDays;const out=[];
 if(days.length!==7||days[0]?.date!==week)throw new Error('WRONG_RESERVE_WEEK');
 for(const d of days){for(const m of Array.isArray(d?.mealTypes)?d.mealTypes:[]){const r=m?.reserve;if(!r||r.selected===false||r.sold===true||r.selectedCount===0)continue;out.push({
 date:m.date||d.date,meal:m.name||r.mealTypeName||'',selfId:String(r.selfId),selfName:r.selfName||'',foodName:r.foodNames||'',programId:String(r.programId),foodId:String(r.foodId),foodTypeId:String(r.foodTypeId),selectedCount:r.selectedCount,consumed:!!r.consumed
 });}}
 return out;}
 let busy=false;
 window.addEventListener('message',async e=>{const m=e.data;if(e.source!==window||e.origin!==location.origin||!m||m.channel!=='samad-plus-query'||typeof m.id!=='string' )return;const path=location.pathname.replace(/\/$/,'');if(path!=='/food/reserve'&&!(path==='/food/reserves-report'&&m.action==='reserves'))return;if(busy){window.postMessage({channel:'samad-plus-result',id:m.id,error:'BUSY'},location.origin);return;}busy=true;try{let value;
   if(m.action==='list'){if(!restaurants){const r=await get(LIST);if(!Array.isArray(r))throw new Error('BAD_LIST');}value=restaurants;}
   else if(m.action==='menu'){if(!restaurants?.some(r=>r.id===m.selfId)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(m.week))throw new Error('INVALID_QUERY');value=menu(await get(PROGRAM,{selfId:m.selfId,weekStartDate:m.week+' 00:00:00'}));}
   else if(m.action==='reserves'){if(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(m.week))throw new Error('INVALID_QUERY');value=reserves(await get(RESERVES,{weekStartDate:m.week+' 00:00:00'}),m.week);}
   else if(m.action==='writeState'){value={pending:writePending,uncertain:writeUncertain};}
   else if(m.action==='nativeState'){value=nativeMenu?{...nativeMenu,pending:nativePending>0}:null;}
   else throw new Error('INVALID_ACTION');
   window.postMessage({channel:'samad-plus-result',id:m.id,value},location.origin);
 }catch(err){window.postMessage({channel:'samad-plus-result',id:m.id,error:String(err.message||'ERROR')},location.origin);}finally{busy=false;}});
})();
