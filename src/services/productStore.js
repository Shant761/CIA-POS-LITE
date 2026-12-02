const PRODUCTS_KEY='cia-pos-products-v1';
const CATEGORIES_KEY='cia-pos-categories-v1';
export const DEFAULT_CATEGORIES=[];
export const DEFAULT_PRODUCTS=[];
const readJson=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
const writeJson=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
const uid=()=>globalThis.crypto?.randomUUID?.()||`product-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
export function getProducts(){const existing=readJson(PRODUCTS_KEY,null);if(existing)return existing;writeJson(PRODUCTS_KEY,[]);return [];}
export function getCategories(){const existing=readJson(CATEGORIES_KEY,null);if(existing)return existing;writeJson(CATEGORIES_KEY,[]);return [];}
export function clearCatalog(){writeJson(PRODUCTS_KEY,[]);writeJson(CATEGORIES_KEY,[]);return{products:[],categories:[]};}
export function saveCategories(categories){const clean=[...new Set(categories.map(x=>String(x||'').trim()).filter(Boolean))];writeJson(CATEGORIES_KEY,clean);return clean;}
export function addCategory(name){const value=String(name||'').trim();if(!value)throw new Error('Введите название категории.');const list=getCategories();if(list.some(x=>x.toLowerCase()===value.toLowerCase()))throw new Error('Такая категория уже существует.');return saveCategories([...list,value]);}
export function renameCategory(oldName,newName){const value=String(newName||'').trim();if(!value)throw new Error('Введите новое название категории.');const list=getCategories();if(list.some(x=>x!==oldName&&x.toLowerCase()===value.toLowerCase()))throw new Error('Такая категория уже существует.');saveCategories(list.map(x=>x===oldName?value:x));writeJson(PRODUCTS_KEY,getProducts().map(p=>p.category===oldName?{...p,category:value,updatedAt:new Date().toISOString()}:p));return value;}
export function deleteCategory(name){if(getProducts().some(p=>p.category===name))throw new Error('Сначала перенесите товары из этой категории.');return saveCategories(getCategories().filter(x=>x!==name));}
export function moveCategory(name,direction){const list=[...getCategories()],i=list.indexOf(name),j=i+direction;if(i<0||j<0||j>=list.length)return list;[list[i],list[j]]=[list[j],list[i]];return saveCategories(list);}
export function saveProduct(input){const products=getProducts(),now=new Date().toISOString();const product={id:input.id||uid(),productCode:String(input.productCode||'').trim(),name:String(input.name||'').trim(),category:String(input.category||'').trim()||'Без категории',price:Number(input.price||0),barcode:String(input.barcode||'').trim(),adgCode:String(input.adgCode||'').trim(),unit:String(input.unit||'հատ').trim(),department:Number(input.department||1),markingRequired:Boolean(input.markingRequired),active:input.active!==false,emoji:input.emoji||'📦',hasImage:Boolean(input.hasImage),createdAt:input.createdAt||now,updatedAt:now};if(!product.productCode)throw new Error('Код товара обязателен для HDM.');if(product.productCode.length>50)throw new Error('Код товара HDM: максимум 50 символов.');if(!product.name)throw new Error('Название товара обязательно.');if(product.name.length>50)throw new Error('Название HDM: максимум 50 символов.');if(!product.unit)throw new Error('Единица измерения обязательна.');if(!Number.isFinite(product.price)||product.price<0)throw new Error('Некорректная цена.');const duplicate=products.find(p=>p.id!==product.id&&(p.productCode===product.productCode||(product.barcode&&p.barcode===product.barcode)));if(duplicate)throw new Error('Такой код товара или штрихкод уже используется.');const next=products.some(p=>p.id===product.id)?products.map(p=>p.id===product.id?product:p):[...products,product];writeJson(PRODUCTS_KEY,next);const categories=getCategories();if(!categories.includes(product.category))writeJson(CATEGORIES_KEY,[...categories,product.category]);return product;}
export function deleteProduct(id){writeJson(PRODUCTS_KEY,getProducts().filter(p=>p.id!==id));}
export function findProductByCode(code){const value=String(code||'').trim();return getProducts().find(p=>p.active&&(p.barcode===value||p.productCode===value))||null;}
export function createSaleItem(product,{qty=1,eMarks=[]}={}){return{productId:product.id,productCode:product.productCode,productName:product.name,adgCode:product.adgCode,unit:product.unit,department:product.department,price:product.price,qty,eMarks:[...eMarks]};}

export function applyServerCatalog(products=[],categories=[]){
 const categoryNames=categories.map(c=>c.name).filter(Boolean);
 const normalized=products.map(p=>({
  id:p.id,productCode:String(p.productCode||p.hdmProductCode||p.sku||''),name:p.name,
  category:p.category?.name||p.categoryName||categoryNames.find(x=>x===p.category)||'Без категории',
  price:Number(p.price||0),barcode:String(p.barcode||''),adgCode:String(p.adgCode||''),
  unit:({PIECE:'հատ',KG:'կգ',LITER:'լ',PORTION:'պორცիա'})[p.unit]||p.unit||'հատ',
  department:Number(p.department||1),markingRequired:Boolean(p.markingRequired),active:p.status?p.status==='ACTIVE':p.active!==false,
  emoji:p.emoji||'📦',hasImage:Boolean(p.hasImage),createdAt:p.createdAt,updatedAt:p.updatedAt
 }));
 writeJson(PRODUCTS_KEY,normalized);writeJson(CATEGORIES_KEY,categoryNames);
 if(typeof window!=='undefined')window.dispatchEvent(new Event('cia-pos-products-changed'));
 return{products:normalized,categories:categoryNames};
}
