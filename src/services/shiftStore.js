import{recordStockSale}from'./stockStore.js';

const ACTIVE_KEY='cia-pos-active-shift';
const HISTORY_KEY='cia-pos-shift-history';
const TERMINAL_KEY='cia-pos-terminal-id';
const TERMINAL_NAME_KEY='cia-pos-terminal-name';
const readJson=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
const writeJson=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
const uid=prefix=>`${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
const money=value=>{const n=Number(value);if(!Number.isFinite(n)||n<0)throw new Error('Некорректная сумма.');return n};

export function getActiveShift(){return readJson(ACTIVE_KEY,null)}
export function getShiftHistory(){return readJson(HISTORY_KEY,[])}

export function getTerminalIdentity(){
 let id=localStorage.getItem(TERMINAL_KEY);
 if(!id){id=globalThis.crypto?.randomUUID?.()||uid('TERMINAL');localStorage.setItem(TERMINAL_KEY,id)}
 return id;
}
export function getTerminalName(){return localStorage.getItem(TERMINAL_NAME_KEY)||'Касса';}

function getContext(){
 const token=sessionStorage.getItem('cia-bo-token')||localStorage.getItem('cia-bo-token')||'';
 const branchId=localStorage.getItem('cia-pos-branch-id')||'';
 if(!token)throw new Error('Сначала войдите в CIA POS под своим PIN-кодом.');
 if(!branchId)throw new Error('Не выбран филиал. Выберите филиал в Back Office.');
 return{token,branchId,terminalId:getTerminalIdentity(),terminalName:getTerminalName()};
}
async function api(path,{token,method='GET',body}={}){
 const response=await fetch('/api/v1'+path,{method,credentials:'same-origin',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const type=response.headers.get('content-type')||'';
 const text=await response.text();let data;
 try{data=JSON.parse(text)}catch{throw new Error('Backend вернул не JSON (HTTP '+response.status+', Content-Type: '+(type||'не указан')+').')}
 if(!response.ok)throw new Error(data.error||'Ошибка кассовой смены (HTTP '+response.status+')');
 return data;
}
function mapSale(s){
 const payments={cash:Number(s.cash||0),card:Number(s.card||0),qr:Number(s.qr||0)};
 return{id:s.id,createdAt:s.createdAt,total:Number(s.total||0),tips:Number(s.tips||0),paymentType:s.paymentType,payments,mode:s.mode,tableId:s.tableId,items:Array.isArray(s.items)?s.items:[],subtotal:Number(s.subtotal||s.total||0),serviceRate:Number(s.serviceRate||0),serviceAmount:Number(s.serviceAmount||0),discount:Number(s.discount||0)};
}
function mapShift(s){
 if(!s)return null;
 const sales=(s.sales||[]).map(mapSale);
 const sum=key=>sales.reduce((n,x)=>n+Number(x[key]||0),0);
 const openedAt=s.openedAt;
 return{id:s.id,number:String(s.id).slice(-6),status:String(s.status||'OPEN').toLowerCase(),cashier:s.cashier?.user?.fullName||'Кассир',terminalId:s.terminalId,terminalName:s.terminalName,branchId:s.branchId,membershipId:s.membershipId,openingCash:Number(s.openingCash||0),openedAt,closedAt:s.closedAt,salesCount:sales.length,gross:sum('total'),cash:sum('cash'),card:sum('card'),qr:sum('qr'),mixed:sales.filter(x=>x.paymentType==='mixed').reduce((n,x)=>n+x.total,0),tips:sum('tips'),refunds:0,refundAmount:0,expectedCash:s.expectedCash==null?null:Number(s.expectedCash),closingCash:s.closingCash==null?null:Number(s.closingCash),cashDifference:s.cashDifference==null?null:Number(s.cashDifference),sales};
}
function saveRemoteState(active,history){
 const mappedActive=mapShift(active),mappedHistory=(history||[]).map(mapShift);
 if(mappedActive)writeJson(ACTIVE_KEY,mappedActive);else localStorage.removeItem(ACTIVE_KEY);
 writeJson(HISTORY_KEY,mappedHistory);
 return{active:mappedActive,history:mappedHistory};
}
export async function loadRemoteShiftData(){
 const ctx=getContext();
 const data=await api('/cash-shifts?branchId='+encodeURIComponent(ctx.branchId)+'&terminalId='+encodeURIComponent(ctx.terminalId),{token:ctx.token});
 return saveRemoteState(data.active,data.history);
}
export async function openShiftRemote({openingCash=0}={}){
 const ctx=getContext();
 const data=await api('/cash-shifts',{token:ctx.token,method:'POST',body:{branchId:ctx.branchId,terminalId:ctx.terminalId,terminalName:ctx.terminalName,openingCash:money(openingCash)}});
 const state=await loadRemoteShiftData();
 return state.active||mapShift(data.shift);
}
export async function closeShiftRemote({closingCash}={}){
 const shift=getActiveShift();
 if(!shift?.id)throw new Error('Не найдена открытая смена этой кассы.');
 const ctx=getContext();
 await api('/cash-shifts/'+encodeURIComponent(shift.id),{token:ctx.token,method:'PATCH',body:{closingCash:money(closingCash)}});
 const state=await loadRemoteShiftData();
 return state;
}
export async function recordSaleRemote({total=0,subtotal=0,serviceRate=0,serviceAmount=0,discount=0,paymentType='cash',payments=null,tips=0,mode='shop',items=[],tableId=null,idempotencyKey}={}){
 const shift=getActiveShift();
 if(!shift?.id||shift.status!=='open')throw new Error('Смена закрыта. Сначала откройте смену.');
 const amount=money(total),parts=payments||{[paymentType]:amount};
 const normalized={cash:money(parts.cash||0),card:money(parts.card||0),qr:money(parts.qr||0)};
 const usedMethods=Object.values(normalized).filter(value=>value>0).length;
 if(usedMethods>2)throw new Error('В одной продаже можно использовать максимум два способа оплаты.');
 if(paymentType==='mixed'&&usedMethods!==2)throw new Error('Для смешанной оплаты выберите ровно два способа.');
 if(Math.abs(Object.values(normalized).reduce((s,v)=>s+v,0)-amount)>0.001)throw new Error('Сумма способов оплаты должна совпадать с итогом чека.');
 const ctx=getContext();
 const saleKey=idempotencyKey||uid('POS-SALE');
 await api('/cash-shifts/'+encodeURIComponent(shift.id)+'/sales',{token:ctx.token,method:'POST',body:{idempotencyKey:saleKey,total:amount,subtotal:money(subtotal),serviceRate:money(serviceRate),serviceAmount:money(serviceAmount),discount:money(discount),cash:normalized.cash,card:normalized.card,qr:normalized.qr,tips:money(tips),paymentType,items:items.map(i=>({id:i.id,name:i.name,qty:i.qty,price:i.price})),mode,tableId}});
 recordStockSale({items,reference:saleKey,mode,tableId});
 const state=await loadRemoteShiftData();
 return state.active;
}

// Local-only compatibility helpers retained for existing unit tests and migration safety.
export function openShift({cashier='Касса №1',openingCash=0}={}){
 const current=getActiveShift();if(current?.status==='open')return current;
 const shift={id:uid('SHIFT'),number:Number(localStorage.getItem('cia-pos-shift-seq')||0)+1,status:'open',cashier,openingCash:Number(openingCash||0),openedAt:new Date().toISOString(),salesCount:0,gross:0,cash:0,card:0,qr:0,mixed:0,tips:0,refunds:0,refundAmount:0,sales:[]};
 localStorage.setItem('cia-pos-shift-seq',String(shift.number));writeJson(ACTIVE_KEY,shift);return shift;
}
export function recordSale({total=0,subtotal=0,serviceRate=0,serviceAmount=0,discount=0,paymentType='cash',payments=null,tips=0,mode='shop',items=[],tableId=null}={}){
 const shift=getActiveShift();if(!shift||shift.status!=='open')throw new Error('Смена закрыта. Сначала откройте смену.');
 const amount=money(total),parts=payments||{[paymentType]:amount},normalized={cash:money(parts.cash||0),card:money(parts.card||0),qr:money(parts.qr||0)};
 const usedMethods=Object.values(normalized).filter(value=>value>0).length;
 if(usedMethods>2)throw new Error('В одной продаже можно использовать максимум два способа оплаты.');
 if(paymentType==='mixed'&&usedMethods!==2)throw new Error('Для смешанной оплаты выберите ровно два способа.');
 if(Math.abs(Object.values(normalized).reduce((s,v)=>s+v,0)-amount)>0.001)throw new Error('Сумма способов оплаты должна совпадать с итогом чека.');
 const tipAmount=money(tips),sale={id:uid('SALE'),createdAt:new Date().toISOString(),subtotal:money(subtotal),serviceRate:money(serviceRate),serviceAmount:money(serviceAmount),discount:money(discount),total:amount,tips:tipAmount,paymentType,payments:normalized,mode,tableId,items:items.map(i=>({id:i.id,name:i.name,qty:i.qty,price:i.price}))};
 const next={...shift,salesCount:shift.salesCount+1,gross:shift.gross+amount,cash:shift.cash+normalized.cash,card:shift.card+normalized.card,qr:shift.qr+normalized.qr,mixed:paymentType==='mixed'?(shift.mixed||0)+amount:shift.mixed||0,tips:Number(shift.tips||0)+tipAmount,sales:[...shift.sales,sale]};
 writeJson(ACTIVE_KEY,next);recordStockSale({items:sale.items,reference:sale.id,mode:sale.mode,tableId:sale.tableId});return next;
}
export function closeShift({closingCash=null}={}){
 const shift=getActiveShift();if(!shift||shift.status!=='open')throw new Error('Нет открытой смены.');
 const expectedCash=Number(shift.openingCash||0)+Number(shift.cash||0)-Number(shift.refundAmount||0),actual=closingCash===null||closingCash===''?expectedCash:Number(closingCash);
 const closed={...shift,status:'closed',closedAt:new Date().toISOString(),expectedCash,closingCash:actual,cashDifference:actual-expectedCash};
 writeJson(HISTORY_KEY,[closed,...getShiftHistory()]);localStorage.removeItem(ACTIVE_KEY);return closed;
}
