// SiteTijori by Webkiln
const http = require('http');
const fs = require('fs');
const mirror = require('./lib/mirror');
const zip = require('./lib/zip');

const ready = new Map();
const TIMEOUT = parseInt(process.env.DOWNLOAD_TIMEOUT_MS) || 300000;
let active = 0;

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(__dirname + '/public/index.html'));
  }
  if (url.pathname === '/run') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    const send = data => res.write(`data: ${JSON.stringify(data)}\n\n`);
    if (active >= 3) return res.end(send({ error: 'Server busy, try again shortly' }));
    active++;
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT);
    res.on('close', () => stop.abort());
    try {
      let address = (url.searchParams.get('url') || '').trim();
      if (!/^https?:\/\//i.test(address)) address = 'https://' + address;
      const host = new URL(address).hostname.replace(/[^\w.-]/g, '_');
      const files = await mirror(address, count => send({ count }), stop.signal);
      const id = require('crypto').randomUUID();
      ready.set(id, { name: host + '.zip', data: zip(files) });
      setTimeout(() => ready.delete(id), 600000).unref();
      send({ id, count: files.size });
    } catch (e) { send({ error: e.message }); }
    clearTimeout(timer);
    active--;
    return res.end();
  }
  const file = url.pathname === '/zip' && ready.get(url.searchParams.get('id'));
  if (!file) return res.writeHead(404).end('Not found');
  res.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${file.name}"` });
  res.end(file.data);
}).listen(process.env.PORT || 3000, () => console.log('SiteTijori on http://localhost:' + (process.env.PORT || 3000)));
