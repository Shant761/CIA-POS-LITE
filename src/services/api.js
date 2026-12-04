// Set VITE_API_BASE_URL to the Backend origin for a deployment environment.
// Leave it empty for the current same-origin Vercel rewrite to the Preview Backend.
const backendOrigin = String(import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\\/+$/, '');

export const API = `${backendOrigin}/api/v1`;
