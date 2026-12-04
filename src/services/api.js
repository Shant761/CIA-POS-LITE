// Set VITE_API_BASE_URL to the Backend origin for a deployment environment.
// Leave it empty for the current same-origin Vercel rewrite to the Preview Backend.
let backendOrigin = String(import.meta.env.VITE_API_BASE_URL || '').trim();
while (backendOrigin.endsWith('/')) backendOrigin = backendOrigin.slice(0, -1);

export const API = `${backendOrigin}/api/v1`;
