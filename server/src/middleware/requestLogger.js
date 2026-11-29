// Minimal access log: method, path, status, duration. Deliberately omits
// query strings, bodies and headers, which may carry financial data or tokens.
export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${req.method} ${req.baseUrl}${req.path} ${res.statusCode} ${ms.toFixed(0)}ms`);
  });
  next();
}
