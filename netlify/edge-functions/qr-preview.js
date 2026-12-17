import qrcode from "https://esm.sh/qrcode-generator@1.4.4?target=deno";
import jpeg from "https://esm.sh/jpeg-js@0.4.4?target=deno";

const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwRP_zryXmQp94oXQrMG18mhSKceOX8lW_95jZhh9MTSjyXH9v1875t7RGWzvVfmaKc/exec";

let cachedLogo = null;

async function getWeddingLogo(origin) {
  if (cachedLogo) return cachedLogo;
  try {
    const res = await fetch(`${origin}/assets/images/monograma-flor-y-max.jpg`);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const decoded = jpeg.decode(bytes, { useTArray: true });
    if (decoded && decoded.data && decoded.width && decoded.height) {
      cachedLogo = decoded;
      return cachedLogo;
    }
  } catch (_e) {
    return null;
  }
  return null;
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

function fillCircle(buf, W, H, cx, cy, r, rgb) {
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(H - 1, Math.ceil(cy + r));
  for (let py = y0; py <= y1; py++) {
    const dy = py - cy;
    for (let px = x0; px <= x1; px++) {
      const dx = px - cx;
      if (dx * dx + dy * dy <= r2) {
        setPixel(buf, W, H, px, py, rgb[0], rgb[1], rgb[2]);
      }
    }
  }
}

function drawCircularLogo(buf, W, H, logo, cx, cy, r) {
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(H - 1, Math.ceil(cy + r));
  const diam = r * 2;
  const srcSize = Math.min(logo.width, logo.height);
  const srcOffX = Math.floor((logo.width - srcSize) / 2);
  const srcOffY = Math.floor((logo.height - srcSize) / 2);

  for (let py = y0; py <= y1; py++) {
    const dy = py - cy;
    for (let px = x0; px <= x1; px++) {
      const dx = px - cx;
      if (dx * dx + dy * dy <= r2) {
        const u = (px - (cx - r)) / diam;
        const v = (py - (cy - r)) / diam;
        const sx = Math.min(logo.width - 1, Math.max(0, srcOffX + Math.floor(u * srcSize)));
        const sy = Math.min(logo.height - 1, Math.max(0, srcOffY + Math.floor(v * srcSize)));
        const si = (sy * logo.width + sx) * 4;
        setPixel(buf, W, H, px, py, logo.data[si], logo.data[si + 1], logo.data[si + 2]);
      }
    }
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
  ihdr[8] = 8;
  ihdr[9] = 6;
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
  let qrPayload = (url.searchParams.get("qr") || "").trim();

  if (!qrPayload && passId !== "FM-BODA") {
    const pass = await fetchPassFallback(passId);
    if (pass && pass.qrPayload) {
      qrPayload = pass.qrPayload;
    }
  }
  if (!qrPayload) qrPayload = passId;

  const logo = await getWeddingLogo(url.origin);

  const W = 600;
  const H = 600;
  const buf = new Uint8Array(W * H * 4);

  const CREAM = [250, 248, 245];
  const GOLD = [197, 160, 89];
  const GOLD_LIGHT = [234, 216, 177];
  const DARK = [43, 47, 44];
  const WHITE = [255, 255, 255];

  // Fondo crema + marco doble dorado
  fillRect(buf, W, H, 0, 0, W, H, CREAM);
  strokeRect(buf, W, H, 12, 12, W - 24, H - 24, 4, GOLD);
  strokeRect(buf, W, H, 20, 20, W - 40, H - 40, 2, GOLD_LIGHT);

  // Caja blanca central del QR
  const qrBoxSize = 516;
  const qrBoxX = Math.round((W - qrBoxSize) / 2);
  const qrBoxY = Math.round((H - qrBoxSize) / 2);
  fillRect(buf, W, H, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, WHITE);

  // QR con alta corrección de errores (H)
  const qr = qrcode(0, "H");
  qr.addData(qrPayload);
  qr.make();
  const modules = qr.getModuleCount();
  const innerPad = 24;
  const usable = qrBoxSize - innerPad * 2;
  const cell = Math.floor(usable / modules);
  const qrDrawSize = cell * modules;
  const qrOriginX = qrBoxX + Math.floor((qrBoxSize - qrDrawSize) / 2);
  const qrOriginY = qrBoxY + Math.floor((qrBoxSize - qrDrawSize) / 2);

  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (qr.isDark(r, c)) {
        fillRect(buf, W, H, qrOriginX + c * cell, qrOriginY + r * cell, cell, cell, DARK);
      }
    }
  }

  // Logo oficial del casamento no centro do QR
  const cx = Math.floor(W / 2);
  const cy = Math.floor(H / 2);
  const logoR = 50;
  fillCircle(buf, W, H, cx, cy, logoR + 7, WHITE);
  fillCircle(buf, W, H, cx, cy, logoR + 3, GOLD);
  if (logo) {
    drawCircularLogo(buf, W, H, logo, cx, cy, logoR);
  } else {
    fillCircle(buf, W, H, cx, cy, logoR, CREAM);
  }

  const png = await encodePng(buf, W, H);
  return new Response(png, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600"
    }
  });
}