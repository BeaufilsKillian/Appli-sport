// ZIP sans compression : OOXML portable, sans réseau ni dépendance native.
const encoder = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
export function xlsxPackage(files: Record<string, string>): Uint8Array<ArrayBuffer> {
  const entries = Object.entries(files).map(([name, text]) => {
    const data = encoder.encode(text), path = encoder.encode(name);
    let crc = 0xffffffff;
    for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    return { data, path, crc: (crc ^ 0xffffffff) >>> 0, offset: 0 };
  });
  if (entries.length > 65535) throw new Error('Trop d’éléments pour cet export Excel.');
  const localSize = entries.reduce((sum, e) => sum + 30 + e.path.length + e.data.length, 0);
  const centralSize = entries.reduce((sum, e) => sum + 46 + e.path.length, 0);
  if (localSize + centralSize > 0xffffffff) throw new Error('Export Excel trop volumineux.');
  const output = new Uint8Array(localSize + centralSize + 22), view = new DataView(output.buffer);
  let at = 0;
  const u16 = (n: number) => { view.setUint16(at, n, true); at += 2; };
  const u32 = (n: number) => { view.setUint32(at, n, true); at += 4; };
  const bytes = (data: Uint8Array) => { output.set(data, at); at += data.length; };
  for (const e of entries) {
    e.offset = at;
    u32(0x04034b50); u16(20); u16(0x800); u16(0); u16(0); u16(33);
    u32(e.crc); u32(e.data.length); u32(e.data.length); u16(e.path.length); u16(0);
    bytes(e.path); bytes(e.data);
  }
  for (const e of entries) {
    u32(0x02014b50); u16(20); u16(20); u16(0x800); u16(0); u16(0); u16(33);
    u32(e.crc); u32(e.data.length); u32(e.data.length); u16(e.path.length);
    u16(0); u16(0); u16(0); u16(0); u32(0); u32(e.offset); bytes(e.path);
  }
  u32(0x06054b50); u16(0); u16(0); u16(entries.length); u16(entries.length);
  u32(centralSize); u32(localSize); u16(0);
  return output;
}
