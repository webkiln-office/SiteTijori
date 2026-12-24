var fs = require('fs');
var path = require('path');

// Checked by magic bytes, not by trusting the saved file name.
var SIGS = [
  [[0x89, 0x50, 0x4e, 0x47], '.png'],
  [[0xff, 0xd8, 0xff], '.jpg'],
  [[0x47, 0x49, 0x46, 0x38], '.gif'],
  [[0x3c, 0x73, 0x76, 0x67], '.svg'],
  [[0x25, 0x50, 0x44, 0x46], '.pdf'],
  [[0x7b, 0x5c, 0x72, 0x74, 0x66], '.rtf'],
  [[0x00, 0x01, 0x00, 0x00, 0x00], '.ttf'],
  [[0x4f, 0x67, 0x67, 0x53], '.ogg'],
];

function sniff(buf) {
  for (var i = 0; i < SIGS.length; i++) {
    var bytes = SIGS[i][0];
    if (buf.length >= bytes.length && bytes.every((b, j) => buf[j] === b)) return SIGS[i][1];
  }
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF') {
    var tag = buf.toString('ascii', 8, 12);
    if (tag === 'WEBP') return '.webp';
    if (tag === 'AVI ') return '.avi';
  }
  if (buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp') return '.mp4';
  if (buf.length >= 4 && buf.toString('ascii', 0, 4) === 'wOFF') return '.woff';
  if (buf.slice(0, 200).toString('utf8').replace(/^\ufeff/, '').trimStart().startsWith('<svg')) return '.svg';
  return null;
}

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    var full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.isFile()) out.push(full);
  });
  return out;
}

/**
 * Gives every binary file a real extension by its content, so a phone's
 * gallery or file viewer recognises it. Skips files already ending in a
 * common image/media/font/doc extension, and skips text formats (html, css,
 * js, json, svg saved as .svg already) where a wrong guess would break links.
 */
module.exports = function fixExtensions(root) {
  var skip = /\.(png|jpe?g|gif|webp|svg|avif|ico|bmp|mp4|webm|mp3|wav|ogg|woff2?|ttf|otf|pdf|html?|css|js|mjs|json|xml|txt|md|map)$/i;
  var renamed = {};
  walk(root, []).forEach((file) => {
    if (skip.test(file)) return;
    var fd;
    try {
      fd = fs.openSync(file, 'r');
      var buf = Buffer.alloc(300);
      var n = fs.readSync(fd, buf, 0, 300, 0);
      fs.closeSync(fd);
      var ext = sniff(buf.slice(0, n));
      if (!ext) return;
      var dest = file + ext;
      if (fs.existsSync(dest)) return;
      fs.renameSync(file, dest);
      renamed[path.relative(root, file)] = path.relative(root, dest);
    } catch (err) {
      try { fd !== undefined && fs.closeSync(fd); } catch (e2) {}
    }
  });

  if (!Object.keys(renamed).length) return;
  walk(root, []).filter((f) => /\.html?$/i.test(f)).forEach((page) => {
    var text = fs.readFileSync(page, 'utf8');
    var next = text;
    Object.keys(renamed).forEach((from) => {
      var base = path.basename(from);
      next = next.split(base).join(path.basename(renamed[from]));
    });
    if (next !== text) fs.writeFileSync(page, next);
  });
};
