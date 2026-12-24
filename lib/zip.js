// SiteTijori by Webkiln
const zlib = require('zlib');
module.exports = function zip(files) {
  const body = [], dir = [];
  let offset = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), packed = zlib.deflateRawSync(data);
    const meta = Buffer.alloc(26);
    meta.writeUInt16LE(20, 0); meta.writeUInt16LE(0x800, 2); meta.writeUInt16LE(8, 4);
    meta.writeUInt32LE(0x00210000, 6); meta.writeUInt32LE(zlib.crc32(data), 10);
    meta.writeUInt32LE(packed.length, 14); meta.writeUInt32LE(data.length, 18);
    meta.writeUInt16LE(n.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04'), meta, n, packed]);
    const head = Buffer.alloc(14);
    head.writeUInt32LE(offset, 10);
    dir.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00'), meta, head, n]));
    body.push(local);
    offset += local.length;
  }
  const central = Buffer.concat(dir), end = Buffer.alloc(22);
  end.write('PK\x05\x06');
  end.writeUInt16LE(dir.length, 8); end.writeUInt16LE(dir.length, 10);
  end.writeUInt32LE(central.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...body, central, end]);
};
