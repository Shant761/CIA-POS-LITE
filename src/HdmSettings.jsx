import React,{useEffect,useMemo,useState}from'react';
import{AlertCircle,CheckCircle2,ChevronLeft,Copy,RefreshCw,ShieldCheck,Wifi}from'lucide-react';
import{ciaHdm}from'./services/ciaHdm';
import'./hdm-settings.css';

const STORAGE_KEY='cia-pos-hdm-connection-v1';
const readSaved=()=>{try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')}catch{return{}}};

export default function HdmSettings({onBack}){
 const saved=useMemo(readSaved,[]);
 const[host,setHost]=useState(saved.host||'');
 const[port,setPort]=useState(String(saved.port||''));
 const[password,setPassword]=useState('');
 const[pin,setPin]=useState('');
 const[localIp,setLocalIp]=useState('');
 const[operators,setOperators]=useState([]);
 const[departments,setDepartments]=useState([]);
 const[cashierId,setCashierId]=useState(String(saved.cashierId||''));
 const[departmentId,setDepartmentId]=useState(String(saved.departmentId||''));
 const[busy,setBusy]=useState('');
 const[notice,setNotice]=useState('');
 const[connected,setConnected]=useState(false);
 const[loggedIn,setLoggedIn]=useState(false);
 const native=ciaHdm.isNative();
 useEffect(()=>{localStorage.setItem(STORAGE_KEY,JSON.stringify({host:host.trim(),port:Number(port)||'',cashierId,departmentId}));},[host,port,cashierId,departmentId]);
 const selectedCashier=operators.find(x=>String(x.id)===String(cashierId));
 const availableDepartments=useMemo(()=>selectedCashier?departments.filter(d=>(selectedCashier.deps||[]).map(String).includes(String(d.id))):departments,[selectedCashier,departments]);
 useEffect(()=>{if(!native)return;ciaHdm.getLocalIpAddress().then(x=>setLocalIp(x.ip||'')).catch(()=>setLocalIp(''));},[native]);
 useEffect(()=>{if(!availableDepartments.some(d=>String(d.id)===String(departmentId)))setDepartmentId(availableDepartments.find(d=>String(d.id)===String(saved.departmentId))?String(saved.departmentId):(availableDepartments[0]?String(availableDepartments[0].id):''));},[availableDepartments,departmentId]);
 const message=(text)=>setNotice(text);
 const configure=async()=>{if(!host.trim()||!Number(port)||Number(port)<1||Number(port)>65535||!password.trim())throw Error('Укажите IP, порт и пароль ՀԴՄ');await ciaHdm.configure({host:host.trim(),port:Number(port),hdmPassword:password});localStorage.setItem(STORAGE_KEY,JSON.stringify({host:host.trim(),port:Number(port)}));};
 const loadLists=async()=>{if(!native)return message('Подключение к ՀԴՄ доступно в Android-приложении.');setBusy('connect');setNotice('');setConnected(false);setLoggedIn(false);try{await configure();const test=await ciaHdm.testConnection();if(!test.ok)throw Error('TCP-подключение не подтверждено');const result=await ciaHdm.getOperatorsAndDepartments();const list=result.list||{};const cs=Array.isArray(list.c)?list.c:[];const ds=Array.isArray(list.d)?list.d:[];if(!cs.length||!ds.length)throw Error('ՀԴՄ не вернул список активных кассиров или отделов');setOperators(cs);setDepartments(ds);setCashierId(String(cs.find(x=>String(x.id)===String(saved.cashierId))?.id??cs[0].id));setConnected(true);message('Связь установлена. Списки кассиров и отделов получены.');}catch(e){setOperators([]);setDepartments([]);message(e.message||'Не удалось получить данные ՀԴՄ');}finally{setBusy('');}};
 const login=async()=>{if(!cashierId||!departmentId||!pin.trim())return message('Выберите отдел, кассира и введите PIN');setBusy('login');setNotice('');try{await configure();await ciaHdm.login({cashier:Number(cashierId),pin:pin.trim()});setLoggedIn(true);setPin('');message('Кассир успешно авторизован в ՀԴՄ.');}catch(e){setLoggedIn(false);message(e.message||'Не удалось выполнить вход в ՀԴՄ');}finally{setBusy('');}};
 const logout=async()=>{setBusy('logout');try{await ciaHdm.logout();setLoggedIn(false);message('Сессия ՀԴՄ завершена.');}catch(e){message(e.message||'Не удалось завершить сессию');}finally{setBusy('');}};
 const copyIp=async()=>{if(!localIp)return;try{await navigator.clipboard.writeText(localIp);message('IP-адрес скопирован');}catch{message('Не удалось скопировать IP-адрес');}};
 return <div className="devices-page hdm-page"><div className="devices-toolbar"><button className="back-button" onClick={onBack}><ChevronLeft/> Назад</button><h1>Подключение ՀԴՄ</h1><span className="toolbar-spacer"/></div>
  <div className="hdm-card"><div className="hdm-section-head"><span className="hdm-icon"><Wifi/></span><div><strong>Сетевое подключение</strong><small>Параметры, указанные в настройках интеграции на аппарате ՀԴՄ</small></div></div>
   <div className="hdm-fields"><label>IP-адрес ՀԴՄ<input value={host} placeholder="192.168.1.100" inputMode="decimal" onChange={e=>{setHost(e.target.value);setConnected(false);setLoggedIn(false)}}/></label><label>Порт ՀԴՄ<input value={port} placeholder="Порт с экрана ՀԴՄ" inputMode="numeric" onChange={e=>{setPort(e.target.value.replace(/\D/g,''));setConnected(false);setLoggedIn(false)}}/></label><label className="hdm-full">Пароль ՀԴՄ<input value={password} type="password" autoComplete="off" placeholder="Пароль, сгенерированный на аппарате" onChange={e=>{setPassword(e.target.value);setConnected(false);setLoggedIn(false)}}/></label></div>
   <div className="hdm-local-ip"><div><small>Локальный IP этого Android-устройства</small><strong>{localIp||'Не определён'}</strong><span>Укажите этот адрес на ՀԴՄ в поле «Автоматический IP»</span></div><button type="button" disabled={!localIp} onClick={copyIp}><Copy size={17}/> Копировать</button></div>
   <button className="hdm-primary" disabled={!!busy||!native} onClick={loadLists}>{busy==='connect'?<RefreshCw className="hdm-spin"/>:<Wifi/>}{busy==='connect'?'Подключение…':'Проверить связь и получить кассиров / отделы'}</button>
   {!native&&<div className="hdm-note"><AlertCircle/> Для TCP-подключения к аппарату откройте CIA POS LITE на Android-устройстве.</div>}
  </div>
  <div className="hdm-card"><div className="hdm-section-head"><span className="hdm-icon"><ShieldCheck/></span><div><strong>Авторизация кассира</strong><small>Список загружается непосредственно с ՀԴՄ (функция 1)</small></div></div>
   {!operators.length?<div className="hdm-empty">Сначала подключитесь к ՀԴՄ и загрузите список кассиров и отделов.</div>:<div className="hdm-fields"><label>Отдел<select value={departmentId} onChange={e=>setDepartmentId(e.target.value)}><option value="">Выберите отдел</option>{availableDepartments.map(d=><option key={d.id} value={d.id}>{d.name} · ID {d.id}</option>)}</select></label><label>Кассир<select value={cashierId} onChange={e=>setCashierId(e.target.value)}>{operators.map(o=><option key={o.id} value={o.id}>{o.name} · ID {o.id}</option>)}</select></label><label className="hdm-full">PIN кассира<input value={pin} type="password" inputMode="numeric" autoComplete="off" placeholder="PIN оператора ՀԴՄ" onChange={e=>setPin(e.target.value)}/></label></div>}
   {operators.length>0&&!loggedIn&&<button className="hdm-primary" disabled={!!busy||!departmentId||!cashierId||!pin.trim()} onClick={login}>{busy==='login'?<RefreshCw className="hdm-spin"/>:<ShieldCheck/>}{busy==='login'?'Вход…':'Войти в ՀԴՄ'}</button>}
   {loggedIn&&<div className="hdm-session"><CheckCircle2/><span>Сессия активна: {selectedCashier?.name||cashierId} · {departments.find(d=>String(d.id)===String(departmentId))?.name||departmentId}</span><button onClick={logout} disabled={!!busy}>{busy==='logout'?'Выход…':'Выйти'}</button></div>}
  </div>
  {notice&&<div className="hdm-notice" role="status">{notice}</div>}
  <div className="hdm-footnote">Отдел выбирается из списка отделов, назначенных выбранному кассиру. При входе протокол передаёт ID кассира и PIN; выбранный отдел сохраняется в настройках POS для последующего формирования позиций чека. Пароль ՀԴՄ и PIN не сохраняются в браузерном хранилище.</div>
 </div>;
}
