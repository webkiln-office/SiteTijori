// SiteTijori by Webkiln
const crypto = require('crypto');
const dns = require('dns').promises;
const net = require('net');
const path = require('path').posix;

const MAX_BYTES = (parseInt(process.env.DOWNLOAD_QUOTA_MB) || 100) * 1048576;
const MAX_FILES = 1500, MAX_PAGES = 30;
const TYPES = { 'text/html': '.html', 'text/css': '.css', 'text/javascript': '.js', 'application/javascript': '.js',
  'application/x-javascript': '.js', 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/avif': '.avif',
  'image/gif': '.gif', 'image/svg+xml': '.svg', 'image/x-icon': '.ico', 'font/woff2': '.woff2', 'font/woff': '.woff' };
const hash = (s, n) => crypto.createHash('sha1').update(s).digest('hex').slice(0, n);
const clean = s => s.replace(/[^\w.-]/g, '_').replace(/^\.+/, '_').slice(0, 60);

const blocked = new net.BlockList();
for (const [ip, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 3]]) blocked.addSubnet(ip, bits);

async function get(url, signal) {
  for (let hop = 0; hop < 6; hop++) {
    if (!/^https?:$/.test(url.protocol)) throw new Error('Only http and https addresses work');
    if (!process.env.ALLOW_PRIVATE) {
      const list = await dns.lookup(url.hostname.replace(/^\[|\]$/g, ''), { all: true });
      if (list.some(a => a.family === 4 ? blocked.check(a.address) : !/^[23]/.test(a.address)))
        throw new Error('Private network addresses are blocked');
    }
    const res = await fetch(url, { redirect: 'manual', signal, headers: { 'user-agent': 'SiteTijori/2.0' } });
    const to = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && to) { url = new URL(to, url); continue; }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return { res, url };
  }
  throw new Error('Too many redirects');
}

// Android-safe names: no ? & % : *. A query becomes a short hash.
function localName(url, type, origin) {
  const parts = url.pathname.split('/').filter(Boolean).map(clean);
  if (!parts.length || url.pathname.endsWith('/')) parts.push('index');
  let file = parts.pop();
  const old = path.extname(file);
  const ext = TYPES[type] || old || '.bin';
  file = (old ? file.slice(0, -old.length) : file) + (url.search ? '-' + hash(url.search, 8) : '') + ext;
  if (ext === '.js') return `all-scripts/${hash(url.href, 6)}-${file}`;
  if (url.origin !== origin) parts.unshift('external', clean(url.hostname));
  return [...parts, file].join('/');
}

module.exports = async function mirror(start, onProgress, signal) {
  const files = new Map(), jobs = new Map(), failed = [], links = [];
  let origin, bytes = 0, pages = 0, inline = 0;

  function queue(url, isPage) {
    if (!jobs.has(url.href)) {
      if (jobs.size >= MAX_FILES || (isPage && pages >= MAX_PAGES)) return null;
      if (isPage) pages++;
      const job = { name: null };
      jobs.set(url.href, job);
      job.done = load(url, job).catch(e => { failed.push(url.href + ' : ' + e.message); job.name = null; });
    }
    return jobs.get(url.href);
  }

  async function load(url, job) {
    const { res, url: final } = await get(url, signal);
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const chunks = [];
    for await (const c of res.body) {
      if ((bytes += c.length) > MAX_BYTES) throw new Error('Size limit reached');
      chunks.push(c);
    }
    let data = Buffer.concat(chunks);
    origin ||= final.origin;
    let name = localName(final, type, origin);
    while (files.has(name)) name = name.replace(/(\.\w+)$/, '_$1');
    files.set(name, data);
    job.name = name;
    if (type === 'text/html') files.set(name, Buffer.from(await html(data.toString(), final, name)));
    if (type === 'text/css') files.set(name, Buffer.from(await css(data.toString(), final, name)));
    onProgress(files.size);
  }

  // Returns a placeholder. It never waits for the target, so pages linking each other cannot deadlock.
  function link(ref, base, from, isPage) {
    ref = ref.trim().replace(/&amp;/g, '&');
    if (!ref || /^(data:|#|mailto:|tel:|javascript:|blob:)/i.test(ref)) return null;
    let url;
    try { url = new URL(ref, base); } catch { return null; }
    const anchor = url.hash;
    url.hash = '';
    if (isPage && url.origin !== origin) return null;
    const job = queue(url, isPage);
    if (!job) return null;
    return `__ST${links.push({ job, from, url: url.href, anchor }) - 1}__`;
  }

  const css = (text, base, from) => text.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)|@import\s+(['"])([^'"]+)\3/g, (m, q, a, q2, b) => {
    const t = link(a || b, base, from);
    return t ? (a ? `url("${t}")` : `@import "${t}"`) : m;
  });

  function html(text, base, from) {
    for (const m of text.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi))
      if (m[1].trim()) files.set(`all-scripts/inline/${++inline}.js`, Buffer.from(m[1]));
    text = text.replace(/<base\b[^>]*>/gi, '').replace(/<(a|link|script|img|source|video|audio)\b[^>]*>/gi, (tag, el) => {
      el = el.toLowerCase();
      if (el === 'link' && !/rel=["']?[^"'>]*(stylesheet|icon|preload|manifest)/i.test(tag)) return tag;
      return tag.replace(/\s(integrity|crossorigin)(=(["']).*?\3)?/gi, '')
        .replace(/(\s)(src|href|poster|srcset|imagesrcset)=(["'])(.*?)\3/gi, (m, sp, attr, q, val) => {
          const next = /srcset/i.test(attr)
            ? val.split(/,\s+/).map(item => {
                const [u, ...size] = item.trim().split(/\s+/);
                return [link(u, base, from) || u, ...size].join(' ');
              }).join(', ')
            : link(val, base, from, el === 'a');
          return next ? `${sp}${attr}=${q}${next}${q}` : m;
        });
    });
    return css(text, base, from);
  }

  const first = new URL(start);
  first.hash = '';
  queue(first, true);
  for (let n = 0; n !== jobs.size;) { n = jobs.size; await Promise.all([...jobs.values()].map(j => j.done)); }
  if (!files.size) throw new Error(failed[0] || 'Nothing downloaded');

  for (const [name, data] of files) {
    if (!/\.(html|css)$/.test(name)) continue;
    files.set(name, Buffer.from(data.toString().replace(/__ST(\d+)__/g, (_, i) => {
      const { job, from, url, anchor } = links[i];
      return job.name ? path.relative(path.dirname(from), job.name) + anchor : url;
    })));
  }
  if (failed.length) files.set('failed.txt', Buffer.from(failed.join('\n')));
  return files;
};
