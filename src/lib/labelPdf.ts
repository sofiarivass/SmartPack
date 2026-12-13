import { jsPDF } from 'jspdf';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { Shipment } from '../types';

const LOGO_SRC = '/assets/aistudio/logo-smartpack_40451c04.svg';

/**
 * Generates a high-DPI PNG data URL of a scannable CODE128 barcode for the shipment ID.
 */
function generateBarcodeDataUrl(code: string): string {
  const canvas = document.createElement('canvas');
  JsBarcode(canvas, code, {
    format: 'CODE128',
    lineColor: '#000000',
    background: '#ffffff',
    width: 3,
    height: 90,
    displayValue: false,
    margin: 8,
  });
  return canvas.toDataURL('image/png');
}

/**
 * Generates a high-DPI PNG data URL of a scannable QR code containing the shipment payload.
 */
export async function generateQrDataUrl(shipment: Shipment): Promise<string> {
  const qrPayload = [
    `SMARTPACK:${shipment.id}`,
    `DEST:${shipment.destination.hub}`,
    `REC:${
      shipment.recipient
        ? `${shipment.recipient.nombre} ${shipment.recipient.apellido}`
        : shipment.client || 'N/A'
    }`,
    `DNI:${shipment.recipient?.dni || 'N/A'}`,
    `PESO:${shipment.weight.toFixed(2)}kg`,
  ].join(';');

  return QRCode.toDataURL(qrPayload, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 240,
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
  });
}

/**
 * Loads the SmartPack SVG logo and crops its empty outer padding onto a high-DPI PNG canvas.
 */
async function loadCroppedLogoDataUrl(): Promise<{ dataUrl: string; aspectRatio: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        // Artwork in logo-smartpack_40451c04.svg (viewBox 2048x682) occupies approx x:125..1935, y:205..450
        const srcW = img.naturalWidth || 2048;
        const srcH = img.naturalHeight || 682;
        const cropX = srcW * (125 / 2048);
        const cropY = srcH * (205 / 682);
        const cropW = srcW * (1810 / 2048);
        const cropH = srcH * (245 / 682);

        const outWidth = 720;
        const outHeight = Math.round((cropH / cropW) * outWidth);

        const canvas = document.createElement('canvas');
        canvas.width = outWidth;
        canvas.height = outHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, outWidth, outHeight);
        ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, outWidth, outHeight);

        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          aspectRatio: outWidth / outHeight,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = LOGO_SRC;
  });
}

/**
 * Generates and downloads a standalone thermal shipping label PDF (100mm x 148mm)
 * containing only the label with visible scannable CODE128 barcode and QR code.
 */
export async function downloadThermalLabelPdf(shipment: Shipment): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [100, 148],
  });

  const pageW = 100;
  const pageH = 148;
  const margin = 5;
  const contentW = pageW - margin * 2; // 90mm

  // Pure white background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Outer thermal label border
  doc.setDrawColor(160, 170, 185);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, margin, contentW, pageH - margin * 2, 2.5, 2.5, 'S');

  const pad = 4;
  const x = margin + pad; // 9mm
  const innerW = contentW - pad * 2; // 82mm
  let y = margin + 5;

  // --- 1. Header: Logo + EXPRESS 24H Badge ---
  const logo = await loadCroppedLogoDataUrl();
  if (logo) {
    const logoH = 7;
    const logoW = Math.min(46, logoH * logo.aspectRatio);
    doc.addImage(logo.dataUrl, 'PNG', x, y, logoW, logoH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(18, 41, 72);
    doc.text('SmartPack', x, y + 5.5);
  }

  // EXPRESS 24H badge
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(x + innerW - 25, y + 0.5, 25, 6, 1.2, 1.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text('EXPRESS 24H', x + innerW - 12.5, y + 4.5, { align: 'center' });

  y += 10;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.7);
  doc.line(x, y, x + innerW, y);
  y += 4;

  // --- 2. Scannable CODE128 Barcode Box ---
  const barcodeBoxH = 24;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, innerW, barcodeBoxH, 1.5, 1.5, 'FD');

  const barcodeDataUrl = generateBarcodeDataUrl(shipment.id);
  doc.addImage(barcodeDataUrl, 'PNG', x + 4, y + 2, innerW - 8, 15.5);

  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`*${shipment.id}*`, x + innerW / 2, y + 21.5, { align: 'center' });

  y += barcodeBoxH + 3.5;

  // --- 3. Recipient Box ---
  const recipientName = shipment.recipient
    ? `${shipment.recipient.nombre} ${shipment.recipient.apellido}`
    : shipment.client || 'Cliente General';
  const recipientDni = shipment.recipient?.dni || 'REG-IOT';

  const recBoxH = 14;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, innerW, recBoxH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text('RECEPTOR DEL PAQUETE (DESTINATARIO)', x + 2.5, y + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  const recNameLines = doc.splitTextToSize(recipientName, innerW - 34);
  doc.text(recNameLines[0] || recipientName, x + 2.5, y + 10.5);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(0, 106, 97);
  doc.text(`DNI: ${recipientDni}`, x + innerW - 2.5, y + 10.5, { align: 'right' });

  y += recBoxH + 4;

  // --- 4. Origin & Destination Columns ---
  const colGap = 3;
  const colW = (innerW - colGap) / 2;
  const rightColX = x + colW + colGap;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text('ORIGEN (FIJO)', x, y);
  doc.text('DESTINO', rightColX, y);
  y += 3.8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  const originLines = doc.splitTextToSize(shipment.origin.hub, colW);
  doc.text(originLines.slice(0, 3), x, y);

  doc.setTextColor(0, 106, 97);
  const destLines = doc.splitTextToSize(shipment.destination.hub, colW);
  doc.text(destLines.slice(0, 3), rightColX, y);

  const maxHubLines = Math.max(
    Math.min(originLines.length, 3),
    Math.min(destLines.length, 3),
    1
  );
  y += maxHubLines * 3.6 + 1;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('Operador: Elena Morales', x, y);
  doc.text(shipment.destination.estimatedDelivery || 'Mañana, < 18:00', rightColX, y);

  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(x, y, x + innerW, y);
  y += 4;

  // --- 5. Telemetry & Volumetric Specs ---
  const specBoxH = 16;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(x, y, innerW, specBoxH, 1.5, 1.5, 'F');

  const specColW = innerW / 3;
  const specYLabel = y + 5;
  const specYVal = y + 11.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text('PESO REAL', x + 2.5, specYLabel);
  doc.text('DIMENSIONES', x + specColW + 1, specYLabel);
  doc.text('VOLUMÉTRICO', x + specColW * 2 + 1, specYLabel);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`${shipment.weight.toFixed(2)} kg`, x + 2.5, specYVal);
  doc.text(
    `${shipment.length.toFixed(1)}×${shipment.width.toFixed(1)}×${shipment.height.toFixed(1)} cm`,
    x + specColW + 1,
    specYVal
  );

  doc.setTextColor(0, 106, 97);
  doc.text(`${shipment.volumetricWeight.toFixed(2)} kg`, x + specColW * 2 + 1, specYVal);

  y += specBoxH + 5;

  // --- 6. Bottom Telemetry Details + Scannable QR Code ---
  const qrSize = 24;
  const qrX = x + innerW - qrSize;
  const qrY = Math.min(y, pageH - margin - pad - qrSize - 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('SENSOR: SmartPack v4 Active BLE', x, qrY + 4);
  doc.text('TELEMETRÍA: Temp + Shock + E-Seal', x, qrY + 8.5);
  doc.text(`VOLUMEN NETO: ${shipment.volumeM3.toFixed(3)} m³`, x, qrY + 13);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  const feeValue = shipment.shippingFee ?? 0;
  doc.text(`TARIFA CALCULADA: $${feeValue.toLocaleString('es-AR')}`, x, qrY + 20);

  // Bordered QR code
  const qrDataUrl = await generateQrDataUrl(shipment);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.roundedRect(qrX - 1, qrY - 1, qrSize + 2, qrSize + 2, 1.2, 1.2, 'S');
  doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

  doc.save(`Etiqueta-${shipment.id}.pdf`);
}
