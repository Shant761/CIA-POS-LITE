import React, { useEffect, useMemo, useState } from 'react';
import { ChefHat, ChevronLeft, Plus, Pencil, Trash2, Printer, Store, Package, Save, X } from 'lucide-react';
import { getFoodCourtVendors, saveFoodCourtVendor, deleteFoodCourtVendor } from './services/foodCourtStore';
import { getProducts, saveProduct } from './services/productStore';
import './food-court.css';

const readPrinters = () => {
  try { return JSON.parse(localStorage.getItem('cia-pos-printers') || '[]'); }
  catch { return []; }
};

export default function FoodCourtBackoffice({ onBack }) {
  const [vendors, setVendors] = useState(getFoodCourtVendors);
  const [products, setProducts] = useState(getProducts);
  const [printers, setPrinters] = useState(readPrinters);
  const [draft, setDraft] = useState(null);
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState('vendors');

  const reload = () => {
    setVendors(getFoodCourtVendors());
    setProducts(getProducts());
    setPrinters(readPrinters());
  };
  useEffect(() => {
    const refresh = () => reload();
    window.addEventListener('cia-pos-foodcourt-changed', refresh);
    window.addEventListener('cia-pos-products-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('cia-pos-foodcourt-changed', refresh);
      window.removeEventListener('cia-pos-products-changed', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const message = text => {
    setNotice(text);
    window.setTimeout(() => setNotice(''), 2600);
  };
  const activeVendors = useMemo(() => vendors.filter(v => v.active !== false), [vendors]);
  const saveVendor = () => {
    try {
      saveFoodCourtVendor(draft);
      setDraft(null);
      reload();
      message('Точка питания сохранена.');
    } catch (error) { message(error.message); }
  };
  const removeVendor = vendor => {
    if (!window.confirm('Удалить точку «' + vendor.name + '»?')) return;
    try {
      deleteFoodCourtVendor(vendor.id);
      reload();
      message('Точка питания удалена.');
    } catch (error) { message(error.message); }
  };
  const assignProduct = (product, vendorId) => {
    try {
      saveProduct({ ...product, vendorId: vendorId || null });
      setProducts(getProducts());
      window.dispatchEvent(new CustomEvent('cia-pos-products-changed', { detail: { product: { ...product, vendorId: vendorId || null } } }));
      message('Назначение товара обновлено.');
    } catch (error) { message(error.message); }
  };
  const printerName = id => printers.find(p => p.id === id)?.name || 'Принтер не назначен';

  return <div className="fc-page">
    <header className="fc-header">
      <button className="fc-back" onClick={onBack}><ChevronLeft/> Назад</button>
      <div className="fc-heading"><span> CIA POS LITE · FOOD COURT</span><h1><ChefHat/> Управление фуд-кортом</h1><p>Точки питания, товары и маршрутизация кухонной печати</p></div>
    </header>
    <nav className="fc-tabs">
      <button className={tab === 'vendors' ? 'active' : ''} onClick={() => setTab('vendors')}><Store/> Точки питания <b>{vendors.length}</b></button>
      <button className={tab === 'products' ? 'active' : ''} onClick={() => setTab('products')}><Package/> Товары <b>{products.length}</b></button>
    </nav>
    {notice && <div className="fc-notice">{notice}</div>}
    {tab === 'vendors' ? <>
      <div className="fc-toolbar"><div><h2>Точки питания</h2><p>Для каждой точки можно назначить отдельный кухонный ESC/POS-принтер.</p></div><button className="fc-primary" onClick={() => setDraft({ name: '', printerId: '', active: true })}><Plus/> Добавить точку</button></div>
      {vendors.length === 0 ? <div className="fc-empty"><Store/><b>Пока нет точек питания</b><span>Добавьте заведения фуд-корта, например Burger House, Pizza Point или Coffee Bar.</span></div> :
        <div className="fc-vendor-list">{vendors.map(v => <article className="fc-vendor" key={v.id}>
          <div className="fc-vendor-icon"><Store/></div>
          <div className="fc-vendor-main"><b>{v.name}</b><span><Printer/> {printerName(v.printerId)}</span></div>
          <div className="fc-vendor-actions"><button aria-label="Изменить" onClick={() => setDraft({ ...v })}><Pencil/></button><button aria-label="Удалить" onClick={() => removeVendor(v)}><Trash2/></button></div>
        </article>)}</div>}
    </> : <>
      <div className="fc-toolbar"><div><h2>Привязка товаров к кухням</h2><p>Каждый товар отправляется на принтер назначенной точки питания.</p></div></div>
      {products.length === 0 ? <div className="fc-empty"><Package/><b>Каталог пуст</b><span>Сначала добавьте товары в разделе «Товары».</span></div> :
        <div className="fc-product-list">{products.map(p => <div className="fc-product" key={p.id}>
          <div><b>{p.name}</b><small>{p.category || 'Без категории'} · {Number(p.price || 0).toLocaleString('ru-RU')} ֏</small></div>
          <select value={p.vendorId || ''} onChange={e => assignProduct(p, e.target.value)}>
            <option value="">Не назначено</option>
            {activeVendors.map(v => <option value={v.id} key={v.id}>{v.name}</option>)}
          </select>
        </div>)}</div>}
    </>}
    {draft && <div className="fc-modal-bg"><div className="fc-modal">
      <button className="fc-close" onClick={() => setDraft(null)}><X/></button>
      <h2>{draft.id ? 'Изменить точку питания' : 'Новая точка питания'}</h2>
      <label>Название заведения<input autoFocus value={draft.name} placeholder="Например, Burger House" onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}/></label>
      <label>Кухонный принтер<select value={draft.printerId || ''} onChange={e => setDraft(d => ({ ...d, printerId: e.target.value }))}>
        <option value="">Не назначен</option>
        {printers.map(p => <option value={p.id} key={p.id}>{p.name} · {p.ip}:{p.port}{p.verified ? ' · проверен' : ' · не проверен'}</option>)}
      </select></label>
      <p className="fc-help">Сначала добавьте и проверьте принтер в меню «Принтеры». Для автоматической печати включите ему роль «Кухня».</p>
      <button className="fc-primary fc-save" onClick={saveVendor}><Save/> Сохранить</button>
    </div></div>}
  </div>;
}
