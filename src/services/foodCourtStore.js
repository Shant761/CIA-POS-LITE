const VENDORS_KEY = 'cia-pos-foodcourt-vendors-v1';

const readJson = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; }
  catch { return fallback; }
};
const writeJson = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const uid = () => globalThis.crypto?.randomUUID?.() || 'vendor-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);

export function getFoodCourtVendors() {
  return readJson(VENDORS_KEY, []);
}

export function saveFoodCourtVendor(input = {}) {
  const name = String(input.name || '').trim();
  if (!name) throw new Error('Укажите название точки питания.');
  const vendors = getFoodCourtVendors();
  const id = input.id || uid();
  if (vendors.some(v => v.id !== id && v.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('Точка питания с таким названием уже существует.');
  }
  const vendor = {
    id,
    name,
    printerId: input.printerId || '',
    active: input.active !== false,
    createdAt: input.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  writeJson(VENDORS_KEY, vendors.some(v => v.id === id)
    ? vendors.map(v => v.id === id ? vendor : v)
    : [...vendors, vendor]);
  window.dispatchEvent(new Event('cia-pos-foodcourt-changed'));
  return vendor;
}

export function deleteFoodCourtVendor(id) {
  const products = readJson('cia-pos-products-v1', []);
  if (products.some(p => p.vendorId === id)) {
    throw new Error('Сначала переназначьте товары этой точки питания.');
  }
  writeJson(VENDORS_KEY, getFoodCourtVendors().filter(v => v.id !== id));
  window.dispatchEvent(new Event('cia-pos-foodcourt-changed'));
}

export function getFoodCourtVendor(id) {
  return getFoodCourtVendors().find(v => v.id === id) || null;
}

export function groupFoodCourtItems(items = []) {
  const groups = new Map();
  for (const item of items) {
    const key = item.vendorId || '__unassigned__';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.entries()].map(([vendorId, groupItems]) => ({
    vendorId: vendorId === '__unassigned__' ? null : vendorId,
    items: groupItems
  }));
}
