import qrcode from "https://esm.sh/qrcode-generator@1.4.4?target=deno";

const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwRP_zryXmQp94oXQrMG18mhSKceOX8lW_95jZhh9MTSjyXH9v1875t7RGWzvVfmaKc/exec";

const FONT_5X7 = {
  "A": [0x04,0x0A,0x11,0x11,0x1F,0x11,0x11],
  "B": [0x1E,0x11,0x11,0x1E,0x11,0x11,0x1E],
  "C": [0x0E,0x11,0x10,0x10,0x10,0x11,0x0E],
  "D": [0x1C,0x12,0x11,0x11,0x11,0x12,0x1C],
  "E": [0x1F,0x10,0x10,0x1E,0x10,0x10,0x1F],
  "F": [0x1F,0x10,0x10,0x1E,0x10,0x10,0x10],
  "G": [0x0E,0x11,0x10,0x17,0x11,0x11,0x0F],
  "H": [0x11,0x11,0x11,0x1F,0x11,0x11,0x11],
  "I": [0x0E,0x04,0x04,0x04,0x04,0x04,0x0E],
  "J": [0x07,0x02,0x02,0x02,0x02,0x12,0x0C],
  "K": [0x11,0x12,0x14,0x18,0x14,0x12,0x11],
  "L": [0x10,0x10,0x10,0x10,0x10,0x10,0x1F],
  "M": [0x11,0x1B,0x15,0x15,0x11,0x11,0x11],
  "N": [0x11,0x19,0x15,0x13,0x11,0x11,0x11],
  "O": [0x0E,0x11,0x11,0x11,0x11,0x11,0x0E],
  "P": [0x1E,0x11,0x11,0x1E,0x10,0x10,0x10],
  "Q": [0x0E,0x11,0x11,0x11,0x15,0x12,0x0D],
  "R": [0x1E,0x11,0x11,0x1E,0x14,0x12,0x11],
  "S": [0x0F,0x10,0x10,0x0E,0x01,0x01,0x1E],
  "T": [0x1F,0x04,0x04,0x04,0x04,0x04,0x04],
  "U": [0x11,0x11,0x11,0x11,0x11,0x11,0x0E],
  "V": [0x11,0x11,0x11,0x11,0x11,0x0A,0x04],
  "W": [0x11,0x11,0x11,0x15,0x15,0x1B,0x11],
  "X": [0x11,0x11,0x0A,0x04,0x0A,0x11,0x11],
  "Y": [0x11,0x11,0x0A,0x04,0x04,0x04,0x04],
  "Z": [0x1F,0x01,0x02,0x04,0x08,0x10,0x1F],
  "0": [0x0E,0x11,0x13,0x15,0x19,0x11,0x0E],
  "1": [0x04,0x0C,0x04,0x04,0x04,0x04,0x0E],
  "2": [0x0E,0x11,0x01,0x02,0x04,0x08,0x1F],
  "3": [0x1F,0x02,0x04,0x02,0x01,0x11,0x0E],
  "4": [0x02,0x06,0x0A,0x12,0x1F,0x02,0x02],
  "5": [0x1F,0x10,0x1E,0x01,0x01,0x11,0x0E],
  "6": [0x06,0x08,0x10,0x1E,0x11,0x11,0x0E],
  "7": [0x1F,0x01,0x02,0x04,0x08,0x08,0x08],
  "8": [0x0E,0x11,0x11,0x0E,0x11,0x11,0x0E],
  "9": [0x0E,0x11,0x11,0x0F,0x01,0x02,0x0C],
  "&": [0x0C,0x12,0x14,0x08,0x15,0x12,0x0D],
  "-": [0x00,0x00,0x00,0x1F,0x00,0x00,0x00],
  ".": [0x00,0x00,0x00,0x00,0x00,0x0C,0x0C],
  ":": [0x00,0x0C,0x0C,0x00,0x0C,0x0C,0x00],
  " ": [0x00,0x00,0x00,0x00,0x00,0x00,0x00]
};

function normalizeText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 &.\-:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function setPixel(buf, W, H, x, y, r, g, b) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  buf[i] = r;
  buf[i + 1] = g;
  buf[i + 2] = b;
  buf[i + 3] = 255;
}

function fillRect(buf, W, H, x, y, w, h, rgb) {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.floor(x + w));
  const y1 = Math.min(H, Math.floor(y + h));
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      setPixel(buf, W, H, px, py, rgb[0], rgb[1], rgb[2]);
    }
  }
}

function strokeRect(buf, W, H, x, y, w, h, t, rgb) {
  fillRect(buf, W, H, x, y, w, t, rgb);
  fillRect(buf, W, H, x, y + h - t, w, t, rgb);
  fillRect(buf, W, H, x, y, t, h, rgb);
  fillRect(buf, W, H, x + w - t, y, t, h, rgb);
}

function drawTextCentered(buf, W, H, text, cx, y, scale, rgb) {
  const clean = normalizeText(text);
  if (!clean) return;
  const charW = 5 * scale;
  const gap = 1 * scale;
  const totalW = clean.length * charW + Math.max(0, clean.length - 1) * gap;
  let startX = Math.round(cx - totalW / 2);

  for (let i = 0; i < clean.length; i++) {
    const glyph = FONT_5X7[clean[i]] || FONT_5X7[" "];
    for (let row = 0; row < 7; row++) {
      const bits = glyph[row];
      for (let col = 0; col < 5; col++) {
        if ((bits >> (4 - col)) & 1) {
          fillRect(buf, W, H, startX + col * scale, y + row * scale, scale, scale, rgb);
        }
      }
    }
    startX += charW + gap;
  }
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = data.length;
  const out = new Uint8Array(12 + len);
  const view = new DataView(out.buffer);
  view.setUint32(0, len, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + len));
  view.setUint32(8 + len, crc, false);
  return out;
}

async function encodePng(rgba, W, H) {
  const stride = W * 4;
  const raw = new Uint8Array(H * (stride + 1));
  for (let y = 0; y < H; y++) {
    raw[y * (stride + 1)] = 0;
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }

  const cs = new CompressionStream("deflate");
  const writer = cs.writable.getWriter();
  writer.write(raw);
  writer.close();
  const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, W, false);
  ihdrView.setUint32(4, H, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const c1 = makeChunk("IHDR", ihdr);
  const c2 = makeChunk("IDAT", compressed);
  const c3 = makeChunk("IEND", new Uint8Array(0));

  const png = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
  let off = 0;
  png.set(sig, off); off += sig.length;
  png.set(c1, off); off += c1.length;
  png.set(c2, off); off += c2.length;
  png.set(c3, off);
  return png;
}

async function fetchPassFallback(passId) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${APPS_SCRIPT_URL}?action=getPass&id=${encodeURIComponent(passId)}`, {
      signal: controller.signal
    });
    if (!res.ok) return null;
    const data = await res.json();
    return (data && data.found && data.pass) ? data.pass : null;
  } catch (_e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(request) {
  const url = new URL(request.url);
  const passId = (url.searchParams.get("id") || "FM-BODA").trim().toUpperCase();
  let guestName = (url.searchParams.get("name") || "").trim();
  let qrPayload = (url.searchParams.get("qr") || "").trim();

  if (!guestName && passId !== "FM-BODA") {
    const pass = await fetchPassFallback(passId);
    if (pass) {
      guestName = pass.titularName || "";
      qrPayload = qrPayload || pass.qrPayload || passId;
    }
  }
  if (!qrPayload) qrPayload = passId;

  const W = 800;
  const H = 420;
  const buf = new Uint8Array(W * H * 4);

  const CREAM = [250, 248, 245];
  const GOLD = [197, 160, 89];
  const GOLD_LIGHT = [234, 216, 177];
  const OLIVE = [75, 88, 66];
  const DARK = [43, 47, 44];
  const WHITE = [255, 255, 255];

  // Fondo crema + marco doble dorado
  fillRect(buf, W, H, 0, 0, W, H, CREAM);
  strokeRect(buf, W, H, 12, 12, W - 24, H - 24, 4, GOLD);
  strokeRect(buf, W, H, 20, 20, W - 40, H - 40, 2, GOLD_LIGHT);

  // Panel izquierdo verde oliva
  const leftX = 32;
  const leftY = 32;
  const leftW = 396;
  const leftH = H - 64;
  fillRect(buf, W, H, leftX, leftY, leftW, leftH, OLIVE);
  strokeRect(buf, W, H, leftX + 8, leftY + 8, leftW - 16, leftH - 16, 1, GOLD);

  const leftCx = leftX + leftW / 2;
  drawTextCentered(buf, W, H, "PASE OFICIAL DE BODA", leftCx, 62, 2, GOLD_LIGHT);
  fillRect(buf, W, H, leftCx - 70, 88, 140, 2, GOLD);

  drawTextCentered(buf, W, H, "FLOR & MAX", leftCx, 114, 5, WHITE);
  drawTextCentered(buf, W, H, "21 . 03 . 2027  -  15:00 HS", leftCx, 168, 2, GOLD_LIGHT);

  // Nombre del invitado
  if (guestName) {
    const cleanGuest = normalizeText(guestName).slice(0, 22);
    drawTextCentered(buf, W, H, "INVITADO:", leftCx, 214, 2, GOLD_LIGHT);
    drawTextCentered(buf, W, H, cleanGuest, leftCx, 238, cleanGuest.length > 16 ? 2 : 3, WHITE);
  } else {
    drawTextCentered(buf, W, H, "CLUB DE CAMPO", leftCx, 218, 2, WHITE);
    drawTextCentered(buf, W, H, "MARIA ANTONIA", leftCx, 242, 2, WHITE);
  }

  // Píldora dorada con el código del pase
  fillRect(buf, W, H, leftCx - 110, 290, 220, 40, CREAM);
  strokeRect(buf, W, H, leftCx - 110, 290, 220, 40, 2, GOLD);
  drawTextCentered(buf, W, H, passId, leftCx, 300, 3, OLIVE);

  drawTextCentered(buf, W, H, "ROSARIO - SANTA FE", leftCx, 352, 2, GOLD_LIGHT);

  // Caja derecha blanca con QR
  const qrCardSize = 326;
  const qrCardX = 446;
  const qrCardY = Math.round((H - qrCardSize) / 2);
  fillRect(buf, W, H, qrCardX, qrCardY, qrCardSize, qrCardSize, WHITE);
  strokeRect(buf, W, H, qrCardX, qrCardY, qrCardSize, qrCardSize, 3, GOLD);

  const qr = qrcode(0, "H");
  qr.addData(qrPayload);
  qr.make();
  const modules = qr.getModuleCount();
  const innerPad = 22;
  const usable = qrCardSize - innerPad * 2;
  const cell = Math.floor(usable / modules);
  const qrDrawSize = cell * modules;
  const qrOriginX = qrCardX + Math.floor((qrCardSize - qrDrawSize) / 2);
  const qrOriginY = qrCardY + Math.floor((qrCardSize - qrDrawSize) / 2);

  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (qr.isDark(r, c)) {
        fillRect(buf, W, H, qrOriginX + c * cell, qrOriginY + r * cell, cell, cell, DARK);
      }
    }
  }

  // Sello central dorado "F&M" dentro del QR (con corrección H sigue 100% escaneable)
  const sealSize = 52;
  const sealX = qrCardX + Math.floor((qrCardSize - sealSize) / 2);
  const sealY = qrCardY + Math.floor((qrCardSize - sealSize) / 2);
  fillRect(buf, W, H, sealX - 4, sealY - 4, sealSize + 8, sealSize + 8, WHITE);
  fillRect(buf, W, H, sealX, sealY, sealSize, sealSize, OLIVE);
  strokeRect(buf, W, H, sealX, sealY, sealSize, sealSize, 2, GOLD);
  drawTextCentered(buf, W, H, "F&M", sealX + sealSize / 2, sealY + 19, 2, GOLD_LIGHT);

  const png = await encodePng(buf, W, H);
  return new Response(png, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600"
    }
  });
}