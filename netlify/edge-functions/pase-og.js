const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwRP_zryXmQp94oXQrMG18mhSKceOX8lW_95jZhh9MTSjyXH9v1875t7RGWzvVfmaKc/exec";

function escapeAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function fetchPassSummary(passId) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${APPS_SCRIPT_URL}?action=getPass&id=${encodeURIComponent(passId)}`, {
      signal: controller.signal
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.found && data.pass) {
      return data.pass;
    }
    return null;
  } catch (_e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(request, context) {
  const url = new URL(request.url);
  const passId = (url.searchParams.get("id") || "").trim().toUpperCase();
  const response = await context.next();

  if (!passId) {
    return response;
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) {
    return response;
  }

  const pass = await fetchPassSummary(passId);
  const titularName = pass && pass.titularName ? String(pass.titularName).trim() : "";
  const qrPayload = pass && pass.qrPayload ? String(pass.qrPayload).trim() : passId;
  const totalGuests = pass && pass.totalGuests ? Number(pass.totalGuests) : 1;

  const ogTitle = titularName
    ? `Pase Oficial • ${titularName} (${passId}) | Boda Flor & Max`
    : `Pase Oficial (${passId}) | Boda Flor & Max`;

  const ogDesc = titularName
    ? `Confirmación de ${titularName} (${totalGuests} ${totalGuests === 1 ? "persona" : "personas"}) • 21 de Marzo de 2027 • Club de Campo María Antonia`
    : `Pase QR oficial de ingreso (${passId}) • 21 de Marzo de 2027 • Club de Campo María Antonia`;

  const origin = url.origin;
  const imageParams = new URLSearchParams({ id: passId, qr: qrPayload });
  if (titularName) imageParams.set("name", titularName);
  const ogImage = `${origin}/og-qr.png?${imageParams.toString()}`;

  let html = await response.text();
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeAttr(ogTitle)}">`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeAttr(ogDesc)}">`
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeAttr(ogImage)}">\n  <meta property="og:image:type" content="image/png">\n  <meta property="og:image:width" content="600">\n  <meta property="og:image:height" content="600">`
  );

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.set("cache-control", "public, max-age=300");

  return new Response(html, {
    status: response.status,
    headers
  });
}