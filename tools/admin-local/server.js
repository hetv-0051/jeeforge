/* JEEForge owner dashboard on your own computer.
   Serves the dashboard page here and passes /v1/* to the live server (https://jeeforge.netlify.app/v1), so it works
   even when a new website deploy is not possible. Only listens on this computer (127.0.0.1). No packages needed.
   Run:  node server.js     then open  http://localhost:8787/admin.html */
'use strict';
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path');
const LIVE = 'jeeforge.netlify.app', PORT = Number(process.env.PORT) || 8787, DIR = __dirname;
const FILES = { '/admin.html': 'text/html; charset=utf-8', '/admin.js': 'text/javascript', '/vendor/firebase/firebase-app-compat.js': 'text/javascript',
  '/vendor/firebase/firebase-auth-compat.js': 'text/javascript', '/icons/icon-192.png': 'image/png', '/icons/favicon-32.png': 'image/png' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/') { res.writeHead(302, { Location: '/admin.html' }); return res.end(); }
  if (url.pathname.startsWith('/v1/')) {   // → live server (server to server: no browser CORS)
    const headers = { 'content-type': req.headers['content-type'] || 'application/json', 'user-agent': 'jeeforge-admin-local' };
    if (req.headers.authorization) headers.authorization = req.headers.authorization;
    const up = https.request({ host: LIVE, path: url.pathname + url.search, method: req.method, headers }, (r) => {
      res.writeHead(r.statusCode, { 'content-type': r.headers['content-type'] || 'application/json', 'cache-control': 'no-store' }); r.pipe(res);
    });
    up.on('error', () => { res.writeHead(502, { 'content-type': 'application/json' }); res.end('{"error":"Cannot reach the live server. Check your internet."}'); });
    return req.pipe(up);
  }
  const type = FILES[url.pathname];
  if (!type) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  fs.createReadStream(path.join(DIR, url.pathname)).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('Owner dashboard: http://localhost:' + PORT + '/admin.html  (Ctrl+C to stop)'));
