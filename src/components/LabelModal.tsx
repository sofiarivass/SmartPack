import React, { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Shipment } from '../types';
import { SmartPackLogo } from './SmartPackLogo';
import { downloadThermalLabelPdf, generateQrDataUrl } from '../lib/labelPdf';

interface Props {
  shipment: Shipment;
  onClose: () => void;
  onTrack: (id: string) => void;
}

export const LabelModal: React.FC<Props> = ({ shipment, onClose, onTrack }) => {
  const [copiedZPL, setCopiedZPL] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const barcodeSvgRef = useRef<SVGSVGElement | null>(null);

  // Mark body while modal is open so @media print isolates only the thermal label on 1 page
  useEffect(() => {
    document.body.classList.add('has-label-modal');
    return () => {
      document.body.classList.remove('has-label-modal');
    };
  }, []);

  // Render real scannable CODE128 barcode as crisp SVG (always visible in print and screen)
  useEffect(() => {
    if (barcodeSvgRef.current) {
      try {
        JsBarcode(barcodeSvgRef.current, shipment.id, {
          format: 'CODE128',
          lineColor: '#000000',
          background: 'transparent',
          width: 2,
          height: 52,
          displayValue: false,
          margin: 4,
        });
      } catch (err) {
        console.warn('Error generando código de barras:', err);
      }
    }
  }, [shipment.id]);

  // Generate real scannable QR code data URL
  useEffect(() => {
    let active = true;
    generateQrDataUrl(shipment)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.warn('Error generando código QR:', err);
      });
    return () => {
      active = false;
    };
  }, [shipment]);

  const zplCode = `^XA
^FO50,45^A0N,38,38^FDSmartPack IoT Logistics^FS
^FO50,90^BY3^BCN,85,Y,N,N^FD${shipment.id}^FS
^FO50,195^A0N,22,22^FDRECEPTOR: ${shipment.recipient ? `${shipment.recipient.nombre.toUpperCase()} ${shipment.recipient.apellido.toUpperCase()} - DNI: ${shipment.recipient.dni}` : (shipment.client || 'CLIENTE')}^FS
^FO50,225^A0N,24,24^FDORIGEN: ${shipment.origin.hub}^FS
^FO50,255^A0N,24,24^FDDESTINO: ${shipment.destination.hub}^FS
^FO50,285^A0N,22,22^FDPESO REAL: ${shipment.weight} KG  VOLUMEN: ${shipment.volumeM3} M3^FS
^FO50,315^A0N,22,22^FDPESO VOLUMETRICO (IATA 1:5000): ${shipment.volumetricWeight} KG^FS
^FO50,350^BQN,2,5^FDQA,${shipment.id};DEST:${shipment.destination.hub};RECEPTOR:${shipment.recipient?.dni || 'N/A'}^FS
^XZ`;

  const handleCopyZPL = () => {
    navigator.clipboard.writeText(zplCode);
    setCopiedZPL(true);
    setTimeout(() => setCopiedZPL(false), 2000);
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await downloadThermalLabelPdf(shipment);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="label-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div className="label-modal-card bg-surface-container-lowest rounded-2xl shadow-2xl border border-surface-container max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden my-auto">
        {/* Modal Header (hidden in print) */}
        <div className="label-modal-chrome shrink-0 flex items-center justify-between px-5 py-3 sm:px-6 sm:py-4 border-b border-surface-container bg-surface-container-low/50">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary text-[24px]">
              verified
            </span>
            <div className="flex flex-col">
              <span className="font-headline-sm text-sm font-bold text-on-surface">
                Guía de Despacho ZPL Emitida
              </span>
              <div className="flex items-center gap-1.5 font-code-telemetry text-xs text-secondary">
                <span>{shipment.id} • Impresora #Z4M-01</span>
                <span>•</span>
                <span className="flex items-center gap-0.5 text-on-surface-variant font-medium">
                  <span className="material-symbols-outlined text-[13px] text-secondary">cloud_done</span>
                  Firebase: smartpack-64dfc
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg transition-colors cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Physical Thermal Label Preview */}
        <div className="label-modal-body p-4 sm:p-6 bg-surface-container-low/30 flex flex-col items-center overflow-y-auto flex-1 min-h-0 overscroll-contain">
          <div
            id="smartpack-thermal-label"
            className="w-full max-w-sm bg-white border-2 border-dashed border-outline-variant rounded-xl p-5 shadow-sm text-black font-mono flex flex-col gap-3"
          >
            {/* Label Header */}
            <div className="flex items-center justify-between pb-2 border-b-2 border-black">
              <div className="flex items-center">
                <SmartPackLogo size="sm" />
              </div>
              <span className="text-xs font-sans font-bold uppercase bg-black text-white px-2 py-0.5 rounded">
                EXPRESS 24H
              </span>
            </div>

            {/* Real Scannable CODE128 Barcode SVG */}
            <div className="flex flex-col items-center py-2 bg-slate-50 border border-slate-200 rounded p-2">
              <svg
                ref={barcodeSvgRef}
                className="w-full max-w-[260px] h-14 block"
                aria-label={`Código de barras ${shipment.id}`}
              />
              <span className="font-mono text-xs font-bold tracking-widest mt-1 text-black">
                *{shipment.id}*
              </span>
            </div>

            {/* Recipient Details in thermal label */}
            <div className="bg-slate-50 p-2 rounded text-xs font-sans border border-slate-200">
              <span className="text-[9px] text-slate-500 uppercase block font-bold">
                RECEPTOR DEL PAQUETE (DESTINATARIO)
              </span>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="font-bold text-black truncate">
                  {shipment.recipient
                    ? `${shipment.recipient.nombre} ${shipment.recipient.apellido}`
                    : shipment.client || 'Cliente General'}
                </span>
                <span className="font-mono text-[11px] font-bold text-secondary shrink-0">
                  DNI: {shipment.recipient?.dni || 'REG-IOT'}
                </span>
              </div>
            </div>

            {/* Origin & Destination details */}
            <div className="grid grid-cols-2 gap-2 text-xs border-b pb-2 border-slate-300 font-sans">
              <div>
                <span className="text-[10px] text-slate-500 uppercase block font-semibold">
                  ORIGEN (FIJO)
                </span>
                <span className="font-semibold block leading-snug">
                  {shipment.origin.hub}
                </span>
                <span className="text-[10px] text-slate-600 block mt-0.5">
                  Operador: Elena Morales
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase block font-semibold">
                  DESTINO
                </span>
                <span className="font-semibold block leading-snug text-secondary">
                  {shipment.destination.hub}
                </span>
                <span className="text-[10px] text-slate-600 block mt-0.5">
                  {shipment.destination.estimatedDelivery}
                </span>
              </div>
            </div>

            {/* Telemetry & Volumetric Specs */}
            <div className="grid grid-cols-3 gap-1 text-[11px] font-sans bg-slate-100 p-2 rounded">
              <div>
                <span className="text-[9px] text-slate-500 block uppercase font-bold">
                  PESO REAL
                </span>
                <span className="font-bold">{shipment.weight.toFixed(2)} kg</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 block uppercase font-bold">
                  DIMENSIONES
                </span>
                <span className="font-bold">
                  {shipment.length}×{shipment.width}×{shipment.height}
                </span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 block uppercase font-bold">
                  VOLUMÉTRICO
                </span>
                <span className="font-bold text-secondary">
                  {shipment.volumetricWeight} kg
                </span>
              </div>
            </div>

            {/* Bottom Real Scannable QR Code */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex flex-col text-[10px] text-slate-600 font-sans">
                <span>SENSOR: SmartPack v4 Active BLE</span>
                <span>TELEMETRÍA: Temp + Shock + E-Seal</span>
                <span className="font-bold text-black mt-1 text-xs">
                  TARIFA CALCULADA: ${(shipment.shippingFee ?? 0).toLocaleString('es-AR')}
                </span>
              </div>
              <div className="w-16 h-16 bg-white border border-slate-900 p-1 rounded flex items-center justify-center shrink-0">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR de rastreo ${shipment.id}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[9px] text-slate-400">QR</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Actions (hidden in print) */}
        <div className="label-modal-chrome shrink-0 p-3 sm:p-4 border-t border-surface-container bg-surface-container-lowest flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleCopyZPL}
              className="px-3 py-2 border border-surface-container rounded-lg text-xs font-medium text-on-surface hover:bg-surface-container-low transition-colors flex items-center gap-1.5 cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">
                {copiedZPL ? 'check' : 'content_copy'}
              </span>
              <span>{copiedZPL ? 'Copiado' : 'ZPL'}</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onTrack(shipment.id);
              }}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-secondary hover:bg-secondary-container/30 transition-colors flex items-center gap-1.5 cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">travel_explore</span>
              <span>Rastrear</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-2 border border-outline-variant/60 rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container-low transition-colors flex items-center gap-1.5 cursor-pointer"
              type="button"
              title="Imprimir solo la etiqueta"
            >
              <span className="material-symbols-outlined text-[16px]">print</span>
              <span>Imprimir</span>
            </button>

            <button
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="px-4 py-2 bg-secondary text-white rounded-lg text-xs font-semibold hover:bg-secondary/90 transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-70"
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">
                {downloadingPdf ? 'progress_activity' : 'download'}
              </span>
              <span>{downloadingPdf ? 'Generando...' : 'Descargar PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
