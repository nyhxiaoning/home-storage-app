// 生成简单的 PNG 图标（纯色背景 + 文字）
// 运行: node create-icons.js
const fs = require('fs');

function createPNG(size) {
  // 最小 PNG：绿色纯色图标
  // 使用 raw PNG 构造（不依赖任何库）
  const { createCanvas } = (() => {
    try { return require('canvas'); } catch { return null; }
  })() || {};

  if (createCanvas) {
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    const r = size * 0.2;
    ctx.fillStyle = '#4CAF50';
    ctx.beginPath();
    ctx.moveTo(r, 0); ctx.lineTo(size - r, 0);
    ctx.quadraticCurveTo(size, 0, size, r);
    ctx.lineTo(size, size - r);
    ctx.quadraticCurveTo(size, size, size - r, size);
    ctx.lineTo(r, size);
    ctx.quadraticCurveTo(0, size, 0, size - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.fill();
    ctx.font = `${size * 0.5}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('📦', size / 2, size / 2);
    fs.writeFileSync(`icons/icon-${size}.png`, canvas.toBuffer('image/png'));
    console.log(`icons/icon-${size}.png created`);
  } else {
    // fallback: 写一个最小的绿色 PNG
    const png = minimalGreenPNG(size);
    fs.writeFileSync(`icons/icon-${size}.png`, png);
    console.log(`icons/icon-${size}.png created (solid green)`);
  }
}

function minimalGreenPNG(size) {
  // 构造一个纯色 PNG（RGBA: 76,175,80,255）
  const zlib = require('zlib');
  const width = size, height = size;
  const channels = 4;
  const rawData = Buffer.alloc((width * channels + 1) * height);
  for (let y = 0; y < height; y++) {
    rawData[y * (width * channels + 1)] = 0; // filter type
    for (let x = 0; x < width; x++) {
      const i = y * (width * channels + 1) + 1 + x * channels;
      rawData[i] = 76; rawData[i+1] = 175; rawData[i+2] = 80; rawData[i+3] = 255;
    }
  }
  const compressed = zlib.deflateSync(rawData);
  function crc32(buf) {
    let c = 0xFFFFFFFF;
    const table = [];
    for (let i = 0; i < 256; i++) {
      let v = i;
      for (let j = 0; j < 8; j++) v = (v & 1) ? 0xEDB88320 ^ (v >>> 1) : v >>> 1;
      table[i] = v;
    }
    for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function chunk(type, data) {
    const t = Buffer.from(type);
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const crcBuf = Buffer.concat([t, data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(crcBuf));
    return Buffer.concat([len, t, data, crc]);
  }
  const sig = Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;
  const idat = chunk('IDAT', compressed);
  return Buffer.concat([sig, chunk('IHDR', ihdr), idat, chunk('IEND', Buffer.alloc(0))]);
}

createPNG(192);
createPNG(512);
