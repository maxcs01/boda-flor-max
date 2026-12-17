// ============================================================
// UTILIDADES COMPARTIDAS DE PASE DIGITAL Y QR CODE
// Boda Flor & Max
// ============================================================

(function(global) {
  /**
   * Escapa caracteres especiales para evitar inyección HTML/XSS
   */
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Devuelve la URL pública del pase digital para un ID dado
   */
  function buildPassUrl(passId) {
    const base = (global.WEDDING_CONFIG && global.WEDDING_CONFIG.basePassUrl)
      ? global.WEDDING_CONFIG.basePassUrl
      : 'https://bodaflor-max.netlify.app/pase.html';
    return `${base}?id=${encodeURIComponent(passId)}`;
  }

  /**
   * Analiza el texto escaneado por la cámara del App Validador.
   * Reconoce el formato exclusivo BODA-FM|<ID>|<FIRMA> o un código manual FM-XXXXXX.
   */
  function parseScannedQr(rawText) {
    if (!rawText) return { isOfficialToken: false, passId: '', qrRaw: '' };
    const text = String(rawText).trim();

    if (text.toUpperCase().indexOf('BODA-FM|') === 0) {
      const parts = text.split('|');
      if (parts.length === 3 && parts[1]) {
        return {
          isOfficialToken: true,
          passId: parts[1].trim().toUpperCase(),
          qrRaw: text.toUpperCase()
        };
      }
    }

    const extracted = extractPassIdFromScan(text);
    return {
      isOfficialToken: false,
      passId: extracted,
      qrRaw: ''
    };
  }

  /**
   * Extrae el código de pase (ej: FM-8F2A9C) desde texto o código ingresado manualmente
   */
  function extractPassIdFromScan(rawText) {
    if (!rawText) return '';
    const text = String(rawText).trim();

    if (text.toUpperCase().indexOf('BODA-FM|') === 0) {
      const parts = text.split('|');
      if (parts[1]) return parts[1].trim().toUpperCase();
    }

    try {
      if (text.indexOf('http') === 0 || text.indexOf('pase.html') !== -1) {
        const url = new URL(text.indexOf('http') === 0 ? text : `https://example.com/${text}`);
        const idParam = url.searchParams.get('id');
        if (idParam) return idParam.trim().toUpperCase();
      }
    } catch (e) {
      // Fallback regex si no es URL completa
    }

    const match = text.match(/FM-[A-Z0-9]{4,12}/i);
    if (match) return match[0].toUpperCase();

    return text.toUpperCase();
  }

  /**
   * Dibuja el código QR en un elemento <canvas> utilizando QRious
   */
  function renderQrToCanvas(canvasEl, value, size, level) {
    if (!canvasEl || !value) return null;
    const qrSize = size || 240;

    if (typeof global.QRious === 'function') {
      return new global.QRious({
        element: canvasEl,
        value: value,
        size: qrSize,
        level: level || 'H',
        background: '#FFFFFF',
        foreground: '#2B2F2C',
        padding: 10
      });
    }
    return null;
  }

  /**
   * Divide una línea de texto larga para ajustarla dentro del ancho máximo de un canvas
   */
  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || '').split(' ');
    const lines = [];
    let currentLine = '';

    for (let i = 0; i < words.length; i++) {
      const testLine = currentLine ? `${currentLine} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = words[i];
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  }

  /**
   * Carga una imagen de forma segura con timeout para usar en Canvas
   */
  function loadImageSafe(src, timeoutMs) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, timeoutMs || 2500);

      img.onload = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(img);
        }
      };
      img.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      };
      img.src = src;
    });
  }

  /**
   * Dibuja una imagen recortada en círculo (aspect fill)
   */
  function drawCircularImage(ctx, img, cx, cy, radius) {
    if (!img || !img.width || !img.height) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const scale = Math.max((radius * 2) / img.width, (radius * 2) / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    ctx.restore();
  }

  /**
   * Genera el <canvas> de la tarjeta personalizada del Pase de Boda
   */
  async function generatePassCardCanvas(passData) {
    if (!passData || !passData.id) return null;

    const qrContent = passData.qrPayload || passData.id;
    const companions = Array.isArray(passData.companions) ? passData.companions : [];
    const totalGuests = passData.totalGuests || (1 + companions.length);
    const firstName = String(passData.titularName || 'Invitado').trim().split(/\s+/)[0] || 'Invitado';

    const [coupleImg, monogramImg] = await Promise.all([
      loadImageSafe('assets/images/foto-pareja.jpg', 2500),
      loadImageSafe('assets/images/monograma-flor-y-max.jpg', 2500)
    ]);

    // Canvas temporal para el QR con corrección de error H (permite sello central sin perder lectura)
    const qrCanvas = document.createElement('canvas');
    renderQrToCanvas(qrCanvas, qrContent, 340, 'H');

    const W = 720;
    const card = document.createElement('canvas');
    card.width = W;
    const measureCtx = card.getContext('2d');

    measureCtx.font = '700 30px Georgia, serif';
    const titularLines = wrapCanvasText(measureCtx, passData.titularName, W - 120);

    measureCtx.font = '500 22px Montserrat, Arial, sans-serif';
    const allCompLines = [];
    if (companions.length > 0) {
      companions.forEach((comp, idx) => {
        const suffix = comp.isChild ? ' (Menor de 3 años)' : '';
        const text = `${idx + 1}. ${comp.name}${suffix}`;
        wrapCanvasText(measureCtx, text, W - 120).forEach(l => allCompLines.push(l));
      });
    }

    const headerHeight = coupleImg ? 245 : 190;
    const greetingY = 36 + headerHeight + 44;
    const qrBoxSize = 330;
    const qrBoxX = (W - qrBoxSize) / 2;
    const qrBoxY = greetingY + 26;

    const bodyLinesHeight = (titularLines.length * 36) + (Math.max(1, allCompLines.length) * 32);
    const H = Math.max(1040, qrBoxY + qrBoxSize + 150 + bodyLinesHeight + 135);
    card.height = H;
    const ctx = card.getContext('2d');

    // Fondo crema perlado
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(0, 0, W, H);

    // Marco dorado exterior e interior
    ctx.strokeStyle = '#C5A059';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    ctx.strokeStyle = '#EAD8B1';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(34, 34, W - 68, H - 68);

    // Encabezado verde oliva
    ctx.fillStyle = '#4B5842';
    ctx.fillRect(36, 36, W - 72, headerHeight);

    ctx.textAlign = 'center';
    if (coupleImg) {
      const photoCx = W / 2;
      const photoCy = 96;
      const photoR = 44;
      ctx.fillStyle = '#EAD8B1';
      ctx.beginPath();
      ctx.arc(photoCx, photoCy, photoR + 4, 0, Math.PI * 2);
      ctx.fill();
      drawCircularImage(ctx, coupleImg, photoCx, photoCy, photoR);

      ctx.fillStyle = '#EAD8B1';
      ctx.font = '600 16px Montserrat, Arial, sans-serif';
      ctx.fillText('PASE PERSONALIZADO  •  NUESTRA BODA', W / 2, 168);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '400 48px Georgia, serif';
      ctx.fillText('Flor & Max', W / 2, 220);

      ctx.fillStyle = '#F0ECE4';
      ctx.font = '500 17px Montserrat, Arial, sans-serif';
      ctx.fillText('21 DE MARZO DE 2027  •  15:00 HS', W / 2, 258);
    } else {
      ctx.fillStyle = '#EAD8B1';
      ctx.font = '600 18px Montserrat, Arial, sans-serif';
      ctx.fillText('PASE PERSONALIZADO  •  NUESTRA BODA', W / 2, 85);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '400 54px Georgia, serif';
      ctx.fillText('Flor & Max', W / 2, 146);

      ctx.fillStyle = '#F0ECE4';
      ctx.font = '500 19px Montserrat, Arial, sans-serif';
      ctx.fillText('21 DE MARZO DE 2027  •  15:00 HS', W / 2, 190);
    }

    // Saludo personalizado con el nombre del invitado
    ctx.fillStyle = '#4B5842';
    ctx.font = 'italic 28px Georgia, serif';
    ctx.fillText(`¡Te esperamos, ${firstName}!`, W / 2, greetingY);

    // Caja blanca del QR con borde dorado
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);
    ctx.strokeStyle = '#C5A059';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

    if (qrCanvas.width > 0) {
      ctx.drawImage(qrCanvas, qrBoxX + 15, qrBoxY + 15, qrBoxSize - 30, qrBoxSize - 30);

      // Sello central con el monograma F&M (ocupa ~18% del ancho para mantener lectura 100% segura)
      if (monogramImg) {
        const sealCx = qrBoxX + qrBoxSize / 2;
        const sealCy = qrBoxY + qrBoxSize / 2;
        const sealR = 28;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sealCx, sealCy, sealR + 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#C5A059';
        ctx.lineWidth = 2;
        ctx.stroke();
        drawCircularImage(ctx, monogramImg, sealCx, sealCy, sealR);
      }
    }

    // Código de Pase debajo del QR
    ctx.fillStyle = '#4B5842';
    ctx.font = '700 26px Montserrat, Arial, sans-serif';
    ctx.fillText(passData.id, W / 2, qrBoxY + qrBoxSize + 44);

    // Línea divisoria
    ctx.strokeStyle = '#E5DFD5';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(80, qrBoxY + qrBoxSize + 72);
    ctx.lineTo(W - 80, qrBoxY + qrBoxSize + 72);
    ctx.stroke();

    // Datos del Titular y Acompañantes
    let y = qrBoxY + qrBoxSize + 114;

    ctx.fillStyle = '#9F7932';
    ctx.font = '700 16px Montserrat, Arial, sans-serif';
    const headerTag = passData.isIndividual
      ? 'PASE INDIVIDUAL DE INGRESO'
      : `INVITADO TITULAR  (${totalGuests} ${totalGuests === 1 ? 'PERSONA' : 'PERSONAS'})`;
    ctx.fillText(headerTag, W / 2, y);

    y += 38;
    ctx.fillStyle = '#2B2F2C';
    ctx.font = '700 30px Georgia, serif';
    titularLines.forEach(line => {
      ctx.fillText(line, W / 2, y);
      y += 36;
    });

    y += 14;
    if (passData.isIndividual && passData.subtitleNote) {
      ctx.fillStyle = '#5A7163';
      ctx.font = '700 16px Montserrat, Arial, sans-serif';
      ctx.fillText('GRUPO FAMILIAR', W / 2, y);
      y += 32;
      ctx.fillStyle = '#2B2F2C';
      ctx.font = 'italic 20px Georgia, serif';
      ctx.fillText(passData.subtitleNote, W / 2, y);
    } else {
      ctx.fillStyle = '#5A7163';
      ctx.font = '700 16px Montserrat, Arial, sans-serif';
      ctx.fillText('ACOMPAÑANTES', W / 2, y);

      y += 32;
      if (allCompLines.length === 0) {
        ctx.fillStyle = '#6B726D';
        ctx.font = 'italic 20px Georgia, serif';
        ctx.fillText('Entrada individual (Sin acompañantes)', W / 2, y);
        y += 32;
      } else {
        ctx.fillStyle = '#2B2F2C';
        ctx.font = '500 22px Montserrat, Arial, sans-serif';
        allCompLines.forEach(line => {
          ctx.fillText(line, W / 2, y);
          y += 32;
        });
      }
    }

    // Pie de tarjeta
    ctx.fillStyle = '#6B726D';
    ctx.font = '500 17px Montserrat, Arial, sans-serif';
    ctx.fillText('Club de Campo María Antonia  •  Rosario, Santa Fe', W / 2, H - 84);

    ctx.fillStyle = '#9F7932';
    ctx.font = '600 16px Montserrat, Arial, sans-serif';
    ctx.fillText('Presentá este QR al llegar a la recepción', W / 2, H - 54);

    return card;
  }

  /**
   * Genera un Blob PNG del pase personalizado
   */
  async function generatePassCardBlob(passData) {
    const card = await generatePassCardCanvas(passData);
    if (!card) return null;
    return new Promise((resolve) => {
      card.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  /**
   * Genera y descarga una tarjeta de Pase de Boda elegante en formato PNG
   * lista para guardar en la galería del celular.
   */
  async function downloadPassCardPng(passData) {
    if (!passData || !passData.id) return;
    const card = await generatePassCardCanvas(passData);
    if (!card) return;

    const link = document.createElement('a');
    link.download = `Pase_Boda_Flor_y_Max_${passData.id}.png`;
    link.href = card.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Comparte la imagen PNG personalizada directamente (Web Share API en móvil)
   * o la descarga y abre WhatsApp como alternativa en escritorio.
   */
  async function sharePassCardToCouple(passData, fallbackWaUrl) {
    if (!passData || !passData.id) return;
    const blob = await generatePassCardBlob(passData);
    const filename = `Pase_Boda_Flor_y_Max_${passData.id}.png`;

    if (blob && typeof File === 'function' && navigator.share) {
      const file = new File([blob], filename, { type: 'image/png' });
      const shareData = {
        files: [file],
        title: `Pase Boda Flor & Max - ${passData.titularName || passData.id}`,
        text: `¡Hola! Acá envío mi Pase QR personalizado (${passData.id}) para la boda de Flor y Max 💍🥂`
      };

      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        try {
          await navigator.share(shareData);
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
    }

    // Fallback: descargar imagen y abrir WhatsApp
    await downloadPassCardPng(passData);
    if (fallbackWaUrl && fallbackWaUrl !== '#') {
      window.open(fallbackWaUrl, '_blank');
    }
  }

  /**
   * Genera el HTML seguro de la lista de acompañantes
   */
  function renderCompanionsListHtml(companions) {
    if (!Array.isArray(companions) || companions.length === 0) {
      return '<p class="pass-no-companions">Entrada individual (Sin acompañantes)</p>';
    }
    const items = companions.map((c, idx) => {
      const childTag = c.isChild
        ? ' <span class="pass-child-badge">👶 Menor de 3 años</span>'
        : '';
      return `<li><strong>${idx + 1}. ${escapeHtml(c.name)}</strong>${childTag}</li>`;
    }).join('');
    return `<ul class="pass-companions-list">${items}</ul>`;
  }

  /**
   * Genera link de WhatsApp para compartir el pase QR individual a un acompañante
   */
  function buildWhatsAppShareUrl(memberName, passUrl) {
    const cleanName = String(memberName || '').trim();
    const text = `¡Hola${cleanName ? ' ' + cleanName : ''}! ✨ Acá tenés tu Pase QR individual para entrar al casamiento de Flor y Max (21/03/2027):\n\n🎫 ${passUrl}\n\nPresentalo en la puerta al llegar 💍🥂`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  global.PassUtils = {
    escapeHtml,
    buildPassUrl,
    parseScannedQr,
    extractPassIdFromScan,
    renderQrToCanvas,
    generatePassCardBlob,
    downloadPassCardPng,
    sharePassCardToCouple,
    renderCompanionsListHtml,
    buildWhatsAppShareUrl
  };
})(window);