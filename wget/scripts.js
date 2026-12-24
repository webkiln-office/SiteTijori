var execFile = require('child_process').execFile;
var dns = require('dns').promises;
var fs = require('fs');
var path = require('path');

var PRIVATE = /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::|f[cd]|fe80)/i;

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    var full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.isFile()) out.push(full);
  });
  return out;
}

// Script addresses found on other hosts must not point inside our own network.
async function allowed(url, target) {
  if (!/^https?:$/.test(url.protocol)) return false;
  if (url.host === target.host) return true;
  try {
    var found = await dns.lookup(url.hostname, { all: true });
    return found.every((a) => !PRIVATE.test(a.address));
  } catch (err) {
    return false;
  }
}

function references(file, text) {
  if (/\.html?$/i.test(file)) {
    return Array.from(text.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)\s*=\s*["']([^"']+\.m?js(?:\?[^"']*)?)["']/gi), (m) => m[1]);
  }
  // Lazy-loaded chunks written as literal paths inside JavaScript.
  // Next.js lists its chunks as "static/..." paths under /_next/.
  var next = Array.from(text.matchAll(/["'](?:\/_next\/)?(static\/[^"'\s\\]+\.js)["']/g), (m) => '/_next/' + m[1]);
  return next.concat(Array.from(text.matchAll(/(?:\bimport\s*\(?\s*|\bfrom\s*)["']((?:\.{0,2}\/|https?:\/\/)[^"'\s]+\.m?js)["']/g), (m) => m[1]));
}

module.exports = async function collectScripts(root, target, isCancelled) {
  var tried = new Set();
  for (var round = 0; round < 3 && !isCancelled(); round++) {
    var wanted = [];
    for (var file of walk(root, [])) {
      if (!/\.(html?|m?js)($|@)/i.test(file)) continue;
      var base = target.protocol + '//' + path.relative(root, file).split(path.sep).join('/').replace(/^([^\/]+)\+(\d+)\//, '$1:$2/');
      for (var ref of references(file, fs.readFileSync(file, 'utf8'))) {
        var url;
        try { url = new URL(ref, base); } catch (err) { continue; }
        url.hash = '';
        if (tried.has(url.href) || tried.size >= 500) continue;
        tried.add(url.href);
        var local = path.join(root, url.host.replace(':', '+'), decodeURIComponent(url.pathname)) + url.search.replace('?', '@');
        if (!fs.existsSync(local) && await allowed(url, target)) wanted.push(url.href);
      }
    }
    if (!wanted.length) break;
    // Redirects are off so an allowed address cannot bounce to a private one.
    await new Promise((resolve) => execFile('wget',
      ['-x', '--restrict-file-names=windows', '-nc', '--max-redirect=0', '--timeout=15', '--tries=1', '--quota=50m', '--'].concat(wanted),
      { cwd: root, timeout: 120000, maxBuffer: 32 * 1024 * 1024 }, () => resolve()));
  }

  var all = walk(root, []);
  var out = path.join(root, 'all-scripts');
  var inline = 0;
  var list = [];
  for (var f of all) {
    var rel = path.relative(root, f);
    if (/\.m?js($|@)/i.test(f)) {
      list.push(rel);
      var copy = path.join(out, rel);
      fs.mkdirSync(path.dirname(copy), { recursive: true });
      fs.copyFileSync(f, copy);
    } else if (/\.html?$/i.test(f)) {
      for (var m of fs.readFileSync(f, 'utf8').matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)) {
        if (!m[1].trim()) continue;
        fs.mkdirSync(path.join(out, 'inline'), { recursive: true });
        fs.writeFileSync(path.join(out, 'inline', (++inline) + '.txt'), '// from ' + rel + '\n' + m[1]);
      }
    }
  }
  fs.writeFileSync(path.join(root, 'SCRIPTS.txt'),
    'Script files: ' + list.length + '\nInline scripts: ' + inline + '\n\n' + list.sort().join('\n') + '\n');
  return list.length;
};
