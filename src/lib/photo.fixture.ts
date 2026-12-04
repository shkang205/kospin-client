/** GPS(37°33'18"N, 126°53'38.4"E)와 촬영 시각이 들어간 최소 JPEG(EXIF)를 만듭니다. */
export function jpegWithGps(): Uint8Array {
  const entries: { tag: number; type: number; count: number; value: number[] | string }[][] = [];
  // 리틀 엔디언 TIFF: IFD0 → (GPS IFD, Exif IFD)
  const buf = new DataView(new ArrayBuffer(512));
  let off = 0;
  const u16 = (v: number) => { buf.setUint16(off, v, true); off += 2; };
  const u32 = (v: number) => { buf.setUint32(off, v, true); off += 4; };
  void entries;
  // TIFF 헤더
  u16(0x4949); u16(42); u32(8);
  // IFD0 (offset 8): 2개 항목
  u16(2);
  u16(0x8825); u16(4); u32(1); u32(38);  // GPSInfo → 38
  u16(0x8769); u16(4); u32(1); u32(150); // ExifIFD → 150
  u32(0);
  // GPS IFD (offset 38): 4개 항목 → 2+4*12+4 = 54 → 데이터는 92부터
  off = 38;
  u16(4);
  u16(1); u16(2); u32(2); buf.setUint8(off, 78); off += 4;      // LatitudeRef 'N'
  u16(2); u16(5); u32(3); u32(92);                               // Latitude → 92
  u16(3); u16(2); u32(2); buf.setUint8(off, 69); off += 4;      // LongitudeRef 'E'
  u16(4); u16(5); u32(3); u32(116);                              // Longitude → 116
  u32(0);
  off = 92;
  for (const [n, d] of [[37, 1], [33, 1], [18, 1]]) { u32(n); u32(d); }
  for (const [n, d] of [[126, 1], [53, 1], [384, 10]]) { u32(n); u32(d); }
  // Exif IFD (offset 150): DateTimeOriginal → 170
  off = 150;
  u16(1);
  u16(0x9003); u16(2); u32(20); u32(170);
  u32(0);
  off = 170;
  for (const c of "2026:11:20 07:30:00\0") buf.setUint8(off++, c.charCodeAt(0));
  const tiff = new Uint8Array(buf.buffer, 0, off);
  const exifHeader = [0x45, 0x78, 0x69, 0x66, 0, 0];
  const len = 2 + exifHeader.length + tiff.length;
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 255, ...exifHeader, ...tiff, 0xff, 0xd9]);
}

