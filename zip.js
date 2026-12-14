/* =============================================================================
   zip.js — browser mein hi ZIP file banana (koi library nahi chahiye)
   "Store" tareeqa: files compress nahi hotin, magar har ZIP program
   (Windows, Android, iPhone, WinRAR, 7-Zip) ise khol leta hai.
   ============================================================================= */

let TABLE = null;

/** CRC-32 — ZIP har file ka "checksum" maangta hai (file sahi hai ya kharab) */
export function crc32(bytes) {
  if (!TABLE) {
    TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      TABLE[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Tasveer / APK ka link (data: URL ya aam link) → bytes */
export async function bytesFromUrl(url) {
  const comma = url.indexOf(",");
  if (url.startsWith("data:") && comma > 0) {
    const meta = url.slice(5, comma);
    const body = url.slice(comma + 1);
    if (meta.endsWith(";base64")) {
      const bin = atob(body);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new TextEncoder().encode(decodeURIComponent(body));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} nahi mila (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

/**
 * ZIP banayein.
 *   files: [{ name: "folder/file.txt", data: Uint8Array | string, exec?: true }]
 *   exec: true → Mac/Linux par file "chalne wali" ho (jaise run.sh)
 * Wapas: Blob (download ke liye tayyar)
 */
export function makeZip(files) {
  const enc = new TextEncoder();
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const date = (Math.max(now.getFullYear() - 1980, 0) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [];
  const central = [];
  let offset = 0;

  for (const file of files) {
    const name = enc.encode(file.name);
    const data = typeof file.data === "string" ? enc.encode(file.data) : file.data;
    const crc = crc32(data);

    // Local file header (har file se pehle)
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(4, 20, true); // version 2.0
    head.setUint16(6, 0x0800, true); // naam UTF-8 mein
    head.setUint16(8, 0, true); // store (compression nahi)
    head.setUint16(10, time, true);
    head.setUint16(12, date, true);
    head.setUint32(14, crc, true);
    head.setUint32(18, data.length, true);
    head.setUint32(22, data.length, true);
    head.setUint16(26, name.length, true);
    head.setUint16(28, 0, true);
    parts.push(new Uint8Array(head.buffer), name, data);

    // Central directory (aakhir mein saari files ki list)
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 0x0314, true); // UNIX, v2.0 (file permissions ke liye)
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint16(12, time, true);
    cd.setUint16(14, date, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, data.length, true);
    cd.setUint32(24, data.length, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(38, ((file.exec ? 0o100755 : 0o100644) << 16) >>> 0, true);
    cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), name);

    offset += 30 + name.length + data.length;
  }

  const size = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: "application/zip" });
}
