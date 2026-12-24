var fs = require('fs');
var path = require('path');

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    var full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.isFile()) out.push(full);
  });
  return out;
}

// The original image path inside a Next.js image address or saved file name.
function source(text) {
  var m = text.match(/url(?:=|%(?:25)?3D)(.*?)(?:&|%(?:25)?26|$)/i);
  if (!m) return null;
  var value = m[1];
  try {
    while (/%[0-9a-f]{2}/i.test(value)) value = decodeURIComponent(value);
  } catch (err) {
    return null;
  }
  // Only images from the site itself have a path; others are left alone.
  if (value[0] !== '/' || value.includes('..')) return null;
  return value.split('?')[0].replace(/[:*"<>|\\]/g, '_');
}

/** Keeps the largest size of each /_next/image file under its real name. */
module.exports = function tidyImages(root) {
  var files = walk(root, []);
  var best = new Map();
  files.forEach((file) => {
    var m = file.match(/^(.*?)[\\/]_next[\\/]image@(url=[^\\/]+)$/);
    var src = m && source(m[2]);
    if (!src) return;
    var dest = path.join(m[1], src);
    var width = Number((m[2].match(/[&]w=(\d+)/) || [])[1]) || 0;
    var entry = best.get(dest) || { width: -1, all: [] };
    entry.all.push(file);
    if (width > entry.width) { entry.width = width; entry.file = file; }
    best.set(dest, entry);
  });
  var saved = new Set();
  best.forEach((entry, dest) => {
    try {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (!fs.existsSync(dest)) fs.copyFileSync(entry.file, dest);
      entry.all.forEach((f) => fs.unlinkSync(f));
      saved.add(dest);
    } catch (err) {
      console.warn('Could not rename image: ' + err.message);
    }
  });

  // Point the pages at the renamed images.
  walk(root, []).filter((f) => /\.html?$/i.test(f)).forEach((page) => {
    var site = path.join(root, path.relative(root, page).split(path.sep)[0]);
    var text = fs.readFileSync(page, 'utf8');
    var next = text.replace(/[^"'\s,()]*_next\/image(?:\?|@|%40|%3F)[^"'\s,()\\]*/g, (ref) => {
      var src = source(ref.replace(/&amp;/g, '&'));
      var dest = src && path.join(site, src);
      if (!dest || !saved.has(dest)) return ref;
      return encodeURI(path.relative(path.dirname(page), dest).split(path.sep).join('/'));
    });
    if (next !== text) fs.writeFileSync(page, next);
  });
};
