const h = [["X-Frame-Options","DENY"],["X-Content-Type-Options","nosniff"],["Referrer-Policy","no-referrer"],["Content-Security-Policy","frame-ancestors 'none'; object-src 'none'; base-uri 'self'"]];
export default { async headers() { return [{ source: "/:path*", headers: h.map(([key, value]) => ({ key, value })) }]; } };
