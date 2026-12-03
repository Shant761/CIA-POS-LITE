const nativeShell = ['capacitor:', 'file:'].includes(window.location.protocol);
const previewBackend = 'https://ciaposbekand-git-feature-unifie-38a24a-shants-projects-f24a578b.vercel.app';
const configuredBase = String(import.meta.env.VITE_API_BASE_URL || (nativeShell ? previewBackend : '')).trim().replace(/\/$/, '');

export const API_V1 = `${configuredBase}/api/v1`;
export const authToken = () => localStorage.getItem('cia-bo-token') || sessionStorage.getItem('cia-bo-token') || '';

export function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = authToken();
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${API_V1}${path.startsWith('/') ? path : `/${path}`}`, { ...options, headers });
}
