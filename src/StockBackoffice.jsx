import React,{useEffect,useState}from'react';
import{ArrowLeft,RefreshCw,Package,Truck,History,ShieldCheck,Plus,Save}from'lucide-react';
import'./stock-backoffice.css';
import{getInventoryCache,setInventoryCache}from'./services/stockStore';
import { API } from './services/api';

async function readResponse(response){
 const contentType=response.headers.get('content-type')||'не указан';
 const body=await response.text();
 try{return body?JSON.parse(body):{}}catch{
  throw new Error(`Backend вернул не JSON (HTTP ${response.status}, Content-Type: ${contentType}): ${body.trim().replace(/\\s+/g,' ').slice(0,180)}`);
 }
}
const quantity=value=>Number(value||0).toLocaleString('ru-RU',{maximumFractionDigits:3});
const money=value=>Number(value||0).toLocaleString('ru-RU',{maximumFractionDigits:2})+' AMD';
const types={RECEIPT:'Поставка',SALE:'Продажа',ADJUSTMENT:'Коррекция'};

export default function StockBackoffice({token,view='inventory'}){
 const[activeToken,setActiveToken]=useState(()=>token||sessionStorage.getItem('cia-bo-token')||''),[loginEmail,setLoginEmail]=useState(''),[loginPassword,setLoginPassword]=useState(''),[authBusy,setAuthBusy]=useState(false);
 const cachedBranchId=localStorage.getItem('cia-pos-branch-id')||'';const cachedInventory=getInventoryCache(cachedBranchId);
 const[branches,setBranches]=useState([]),[branchId,setBranchId]=useState(cachedBranchId),[inventory,setInventory]=useState(cachedInventory?.inventory||[]),[movements,setMovements]=useState(cachedInventory?.movements||[]);
 const[loading,setLoading]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const[allowNegativeStock,setAllowNegativeStock]=useState(Boolean(cachedInventory?.settings?.allowNegativeStock)),[lowStockThreshold,setLowStockThreshold]=useState(String(cachedInventory?.settings?.lowStockThreshold??3));
 const[receiptProduct,setReceiptProduct]=useState(''),[receiptQuantity,setReceiptQuantity]=useState('1'),[purchasePrice,setPurchasePrice]=useState('0'),[reference,setReference]=useState('');

 const headers={'Content-Type':'application/json',Authorization:'Bearer '+activeToken};
 const request=async(url,options={})=>{const response=await fetch(url,{...options,headers:{...headers,...options.headers}});const data=await readResponse(response);if(response.status===401){sessionStorage.removeItem('cia-bo-token');setActiveToken('');throw new Error('Сессия завершилась. Войдите снова, чтобы загрузить филиал и работать со складом.')}if(!response.ok)throw new Error(data.error||`Ошибка API HTTP ${response.status}`);return data};
 const loadBranches=async()=>{setLoading(true);setError('');try{const data=await request(API+'/restaurants');const items=(data.restaurants||[]).flatMap(restaurant=>(restaurant.branches||[]).map(branch=>({...branch,restaurantName:restaurant.name})));setBranches(items);if(items.length){setBranchId(current=>items.some(branch=>branch.id===current)?current:items[0].id)}else{setBranchId('');setInventory([]);setMovements([]);setError('У организации нет активных филиалов. Сначала добавьте филиал в разделе «Филиалы».')}}catch(e){setError(e.message||'Не удалось загрузить филиалы')}finally{setLoading(false)}};
 const loadInventory=async id=>{if(!id)return;setLoading(true);setError('');try{const data=await request(API+'/inventory?branchId='+encodeURIComponent(id));setInventory(data.inventory||[]);setMovements(data.movements||[]);setInventoryCache(id,data.inventory||[],data.settings||{},data.movements||[]);setAllowNegativeStock(Boolean(data.settings?.allowNegativeStock));setLowStockThreshold(String(data.settings?.lowStockThreshold??3));setReceiptProduct(current=>(data.inventory||[]).some(item=>item.id===current)?current:(data.inventory||[])[0]?.id||'')}catch(e){setError(e.message||'Не удалось загрузить остатки')}finally{setLoading(false)}};
 useEffect(()=>{if(token&&token!==activeToken)setActiveToken(token)},[token]);
 useEffect(()=>{if(activeToken)void loadBranches()},[activeToken]);
 useEffect(()=>{if(branchId)localStorage.setItem('cia-pos-branch-id',branchId)},[branchId]);
 useEffect(()=>{if(branchId)void loadInventory(branchId)},[branchId]);
 const saveSettings=async patch=>{setSaving(true);setError('');try{const data=await request(API+'/inventory',{method:'PATCH',body:JSON.stringify({branchId,...patch})});setAllowNegativeStock(Boolean(data.settings.allowNegativeStock));setLowStockThreshold(String(data.settings.lowStockThreshold));setNotice('Настройки сохранены');setTimeout(()=>setNotice(''),2500)}catch(e){setError(e.message||'Не удалось сохранить настройки')}finally{setSaving(false)}};
 const postMovement=async payload=>{setSaving(true);setError('');try{await request(API+'/inventory',{method:'POST',body:JSON.stringify({...payload,branchId,idempotencyKey:crypto.randomUUID()})});await loadInventory(branchId);setNotice('Операция сохранена');setTimeout(()=>setNotice(''),2500)}catch(e){setError(e.message||'Не удалось сохранить операцию')}finally{setSaving(false)}};
 const receipt=e=>{e.preventDefault();const qty=Number(receiptQuantity),price=Number(purchasePrice);if(!receiptProduct||!Number.isFinite(qty)||qty<=0||!Number.isFinite(price)||price<0)return;void postMovement({type:'RECEIPT',items:[{productId:receiptProduct,quantity:qty,purchasePrice:price}],reference:reference.trim()||undefined});setReference('')};
 const login=async e=>{e.preventDefault();setAuthBusy(true);setError('');try{const response=await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:loginEmail,password:loginPassword})});const data=await readResponse(response);if(!response.ok)throw new Error(data.error||`Не удалось войти (HTTP ${response.status})`);if(!data.accessToken)throw new Error('Backend не вернул токен доступа');sessionStorage.setItem('cia-bo-token',data.accessToken);setActiveToken(data.accessToken);setLoginPassword('')}catch(e){setError(e.message||'Не удалось войти')}finally{setAuthBusy(false)}};
 const adjust=product=>{const value=window.prompt(`Коррекция остатка для «${product.name}». Введите дельту: например, 5 или -2.`,'0');if(value===null)return;const delta=Number(String(value).replace(',','.'));if(!Number.isFinite(delta)||delta===0){setError('Введите ненулевое число коррекции');return}void postMovement({type:'ADJUSTMENT',items:[{productId:product.id,quantity:delta}],reference:'Ручная коррекция'})};
 const visibleMovements=movements.filter(m=>view==='sales'?m.type==='SALE':view==='supplies'?m.type==='RECEIPT':m.type==='ADJUSTMENT');
 const pageTitle=view==='sales'?'Продажи':view==='supplies'?'Поставки':'Склад и остатки';

 return <div className="stock-office">
  <header className="stock-head"><div><small>BACK OFFICE</small><h1>{pageTitle}</h1></div><button type="button" onClick={()=>window.location.assign('/')}><ArrowLeft size={16}/> Назад к кассе</button><button type="button" onClick={()=>branchId?void loadInventory(branchId):void loadBranches()} disabled={loading}><RefreshCw size={16}/> Обновить</button></header>
  {!activeToken&&<section className="bo-card" style={{marginBottom:16}}><h2>Войдите, чтобы загрузить филиал</h2><p>Локально сохранённые остатки показаны ниже. Для загрузки филиала и любых изменений требуется вход в Backend.</p><form onSubmit={login} style={{display:'flex',gap:12,alignItems:'end',flexWrap:'wrap'}}><label>Email<input type="email" autoComplete="username" required value={loginEmail} onChange={e=>setLoginEmail(e.target.value)} style={{display:'block',padding:10,border:'1px solid #d8e1eb',borderRadius:8}}/></label><label>Пароль<input type="password" autoComplete="current-password" required value={loginPassword} onChange={e=>setLoginPassword(e.target.value)} style={{display:'block',padding:10,border:'1px solid #d8e1eb',borderRadius:8}}/></label><button className="bo-primary" disabled={authBusy}>{authBusy?'Входим…':'Войти и загрузить филиал'}</button></form></section>}
  {error&&<div className="bo-error" role="alert">{error}</div>}{notice&&<div className="stock-notice" role="status">{notice}</div>}
  <section className="bo-card" style={{marginBottom:16}}>
   <label>Филиал<select value={branchId} onChange={e=>setBranchId(e.target.value)} disabled={branches.length<2||loading} style={{marginLeft:12,minWidth:240,padding:10,borderRadius:8,border:'1px solid #d8e1eb'}}>{branches.map(branch=><option key={branch.id} value={branch.id}>{branch.restaurantName} · {branch.name}</option>)}</select></label>
  </section>
  {view==='inventory'&&branchId&&<section className="bo-card" style={{marginBottom:16}}>
   <h2><ShieldCheck size={18}/> Правила склада</h2>
   <div style={{display:'flex',gap:24,alignItems:'end',flexWrap:'wrap'}}>
    <label style={{display:'flex',gap:10,alignItems:'center'}}><input type="checkbox" checked={allowNegativeStock} disabled={!activeToken||saving||loading} onChange={e=>void saveSettings({allowNegativeStock:e.target.checked})}/>Разрешить продажи при нулевом остатке</label>
    <label>Порог низкого остатка<input type="number" min="0" step="0.001" value={lowStockThreshold} disabled={!activeToken||saving||loading} onChange={e=>setLowStockThreshold(e.target.value)} style={{display:'block',padding:9,border:'1px solid #d8e1eb',borderRadius:8}}/></label>
    <button className="bo-primary" type="button" disabled={!activeToken||saving||loading||!Number.isFinite(Number(lowStockThreshold))||Number(lowStockThreshold)<0} onClick={()=>void saveSettings({lowStockThreshold:Number(lowStockThreshold)})}><Save size={16}/>Сохранить порог</button>
   </div>
  </section>}
  {view==='inventory'&&branchId&&<section className="bo-card" style={{marginBottom:16}}>
   <h2><Package size={18}/> Текущие остатки ({inventory.length})</h2>
   {loading&&!inventory.length?<p>Загружаем остатки…</p>:inventory.length?<div className="stock-list"><div className="stock-row stock-cols"><span>Товар</span><span>Артикул</span><span>Остаток</span><span>Цена</span><span>Действие</span></div>{inventory.map(product=><div className="stock-row" key={product.id}><b>{product.name}</b><span>{product.sku||'—'}</span><strong className={Number(product.quantity)<=Number(lowStockThreshold)?'zero':''}>{quantity(product.quantity)} {product.unit||''}</strong><span>{money(product.price)}</span><button type="button" disabled={!activeToken||saving||loading} onClick={()=>adjust(product)}>Коррекция</button></div>)}</div>:<p>В каталоге пока нет активных товаров.</p>}
  </section>}
  {view==='supplies'&&branchId&&<section className="bo-card" style={{marginBottom:16}}>
   <h2><Truck size={18}/> Провести поставку</h2>
   <form onSubmit={receipt} style={{display:'flex',gap:12,alignItems:'end',flexWrap:'wrap'}}>
    <label>Товар<select required value={receiptProduct} onChange={e=>setReceiptProduct(e.target.value)} style={{display:'block',minWidth:220,padding:10,border:'1px solid #d8e1eb',borderRadius:8}}>{inventory.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label>Количество<input required type="number" min="0.001" step="0.001" value={receiptQuantity} onChange={e=>setReceiptQuantity(e.target.value)} style={{display:'block',padding:10,border:'1px solid #d8e1eb',borderRadius:8}}/></label>
    <label>Закупочная цена<input type="number" min="0" step="0.01" value={purchasePrice} onChange={e=>setPurchasePrice(e.target.value)} style={{display:'block',padding:10,border:'1px solid #d8e1eb',borderRadius:8}}/></label>
    <label>Номер документа<input value={reference} maxLength="160" onChange={e=>setReference(e.target.value)} placeholder="Накладная №" style={{display:'block',padding:10,border:'1px solid #d8e1eb',borderRadius:8}}/></label>
    <button className="bo-primary" disabled={!activeToken||saving||loading||!inventory.length}><Plus size={16}/>Провести</button>
   </form>
  </section>}
  {(view==='sales'||view==='supplies')&&branchId&&<section className="bo-card">
   <h2><History size={18}/> {view==='sales'?'Проданные товары':'История поставок'} ({visibleMovements.length})</h2>
   {visibleMovements.length?<div className="stock-list"><div className="movement-row movement-cols"><span>Дата</span><span>Товар</span><span>Операция</span><span>Количество</span><span>Документ</span></div>{visibleMovements.map(m=><div className="movement-row" key={m.id}><span>{new Date(m.createdAt).toLocaleString('ru-RU')}</span><b>{m.product?.name||'Товар'}</b><span>{view==='sales'?'Продажа':'Поставка'}</span><strong className={view==='sales'?'zero':''}>{view==='sales'?'-':'+'}{quantity(Math.abs(Number(m.quantity)))}</strong><span>{m.reference||'—'}</span></div>)}</div>:<p>{view==='sales'?'Продаж пока нет.':'Поставок пока нет.'}</p>}
  </section>}
 </div>;
}
