const fs = require('fs');
const path = require('path');

// Read the high-res PNG logo
const pngPath = path.join(__dirname, 'public', 'pwa-512x512.png');
if (!fs.existsSync(pngPath)) {
    console.error('PNG file not found at:', pngPath);
    process.exit(1);
}

const pngBuffer = fs.readFileSync(pngPath);
console.log('PNG size:', pngBuffer.length, 'bytes');

// In modern Windows (Vista+), ICO files can embed full PNG streams directly!
// Structure:
// ICONDIR (6 bytes):
//   - Reserved: 0x0000 (2 bytes)
//   - Type: 0x0001 (2 bytes, 1 = ICON)
//   - Count: 0x0001 (2 bytes, 1 image)
// ICONDIRENTRY (16 bytes):
//   - Width: 0 (1 byte, 0 = 256px)
//   - Height: 0 (1 byte, 0 = 256px)
//   - ColorCount: 0 (1 byte)
//   - Reserved: 0 (1 byte)
//   - Planes: 1 (2 bytes)
//   - BitCount: 32 (2 bytes)
//   - BytesInRes: pngBuffer.length (4 bytes, uint32 LE)
//   - ImageOffset: 22 (4 bytes, uint32 LE, 6 + 16 = 22)
// PNG Data (pngBuffer.length bytes)

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // Reserved = 0
header.writeUInt16LE(1, 2); // Type = 1 (Icon)
header.writeUInt16LE(1, 4); // Count = 1

const dirEntry = Buffer.alloc(16);
dirEntry.writeUInt8(0, 0); // Width 0 = 256
dirEntry.writeUInt8(0, 1); // Height 0 = 256
dirEntry.writeUInt8(0, 2); // Color count
dirEntry.writeUInt8(0, 3); // Reserved
dirEntry.writeUInt16LE(1, 4); // Planes
dirEntry.writeUInt16LE(32, 6); // BitCount
dirEntry.writeUInt32LE(pngBuffer.length, 8); // Bytes in resource
dirEntry.writeUInt32LE(22, 12); // Offset = 6 + 16 = 22

const icoBuffer = Buffer.concat([header, dirEntry, pngBuffer]);

// Save to build/icon.ico and public/favicon.ico
fs.mkdirSync(path.join(__dirname, 'build'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'build', 'icon.ico'), icoBuffer);
fs.writeFileSync(path.join(__dirname, 'public', 'favicon.ico'), icoBuffer);
if (fs.existsSync(path.join(__dirname, 'dist'))) {
    fs.writeFileSync(path.join(__dirname, 'dist', 'favicon.ico'), icoBuffer);
}

console.log('Successfully generated valid Windows ICO file:');
console.log('- build/icon.ico (' + icoBuffer.length + ' bytes)');
console.log('- public/favicon.ico (' + icoBuffer.length + ' bytes)');
