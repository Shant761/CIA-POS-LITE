// Vercel serverless proxy for the protected CIA POS Backend Preview.
// Keep the bypass secret server-side: never expose it through VITE_* variables.
const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);
const FORWARDED_REQUEST_HEADERS = ["accept", "authorization", "content-type", "if-match", "if-none-match"];

export default async function handler(req, res) {
  const method = String(req.method || "GET").toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    res.setHeader("Allow", "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const backendBase = process.env.CIA_POS_BACKEND_PREVIEW_URL;
  const bypassSecret = process.env.CIA_POS_BACKEND_BYPASS_SECRET;
  if (!backendBase || !bypassSecret) {
    return res.status(503).json({
      error: "Backend Preview proxy is not configured",
      missing: [
        ...(!backendBase ? ["CIA_POS_BACKEND_PREVIEW_URL"] : []),
        ...(!bypassSecret ? ["CIA_POS_BACKEND_BYPASS_SECRET"] : []),
      ],
    });
  }

  let base;
  try {
    base = new URL(backendBase);
  } catch {
    return res.status(500).json({ error: "CIA_POS_BACKEND_PREVIEW_URL must be a valid HTTPS URL" });
  }
  if (base.protocol !== "https:" || !base.hostname.endsWith(".vercel.app") || base.pathname !== "/") {
    return res.status(500).json({ error: "Backend Preview URL must be an HTTPS Vercel deployment origin" });
  }

  const incomingUrl = new URL(req.url || "/", "http://vercel.local");
  const apiPrefix = "/api/";
  const pathname = incomingUrl.pathname;
  // vercel.json internally rewrites /api/<route> to /api/proxy?backendPath=<route>.
  // In that case the catch-all pathname is only "proxy"; use the rewrite query
  // as the actual backend route and remove it before forwarding query params.
  const isInternalProxyRewrite = pathname === "/api/proxy";
  let segments;
  if (isInternalProxyRewrite) {
    const rawPath = req.query?.backendPath;
    segments = Array.isArray(rawPath)
      ? rawPath.flatMap((value) => String(value).split("/"))
      : typeof rawPath === "string"
        ? rawPath.split("/")
        : [];
    incomingUrl.searchParams.delete("backendPath");
  } else {
    segments = pathname.startsWith(apiPrefix)
      ? pathname.slice(apiPrefix.length).split("/").filter(Boolean)
      : [];
  }

  try {
    segments = segments.map((part) => decodeURIComponent(String(part)));
  } catch {
    return res.status(400).json({ error: "Invalid API path" });
  }
  if (!segments.length || segments.some((part) =>
    !part || part === "." || part === ".." || part.includes("/") || part.includes("\\")
  )) {
    return res.status(400).json({ error: "Invalid API path" });
  }

  const target = new URL("/api/" + segments.map((part) => encodeURIComponent(part)).join("/"), base);
  target.search = incomingUrl.search;

  if (method === "OPTIONS") {
    res.setHeader("Allow", "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS");
    return res.status(204).end();
  }

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = req.headers?.[name];
    if (typeof value === "string") headers.set(name, value);
  }
  headers.set("x-vercel-protection-bypass", bypassSecret);

  let body;
  if (!["GET", "HEAD"].includes(method)) {
    if (req.body !== undefined && req.body !== null) {
      if (Buffer.isBuffer(req.body) || typeof req.body === "string") body = req.body;
      else body = JSON.stringify(req.body);
    } else {
      const chunks = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      if (chunks.length) body = Buffer.concat(chunks);
    }
  }

  try {
    const upstream = await fetch(target, {
      method,
      headers,
      body,
      redirect: "manual",
    });

    for (const name of ["content-type", "cache-control", "etag", "last-modified", "retry-after", "www-authenticate", "location"]) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }

    const responseBody = method === "HEAD" ? null : Buffer.from(await upstream.arrayBuffer());
    return res.status(upstream.status).send(responseBody);
  } catch {
    return res.status(502).json({ error: "Could not reach CIA POS Backend Preview" });
  }
}
