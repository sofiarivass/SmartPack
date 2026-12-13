import React, { useMemo, useState } from 'react';
import { Shipment, TimeRange } from '../types';

interface Props {
  shipments: Shipment[];
  loading?: boolean;
  error?: string | null;
  onNavigateToShipments: () => void;
  onNavigateToTracking?: (id: string) => void;
}

const RANGE_DAYS: Record<TimeRange, number> = {
  '30d': 30,
  trimestre: 90,
  anual: 365,
};

function classifyShipment(s: Shipment): 'PEQ' | 'MED' | 'GRA' {
  if (s.weight <= 2.0 && s.length <= 20.0 && s.width <= 20.0 && s.height <= 20.0) {
    return 'PEQ';
  }
  if (s.weight <= 5.0 && s.length <= 50.0 && s.width <= 50.0 && s.height <= 50.0) {
    return 'MED';
  }
  return 'GRA';
}

function formatCurrencyARS(amount: number): string {
  return `$${amount.toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const ExecutiveSummaryView: React.FC<Props> = ({
  shipments,
  loading = false,
  error = null,
  onNavigateToShipments,
}) => {
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<'PEQ' | 'MED' | 'GRA' | null>(null);

  const metrics = useMemo(() => {
    const now = Date.now();
    const days = RANGE_DAYS[timeRange];
    const msWindow = days * 24 * 60 * 60 * 1000;
    const currentStart = now - msWindow;
    const prevStart = now - msWindow * 2;

    const inCurrentRange: Shipment[] = [];
    const inPreviousRange: Shipment[] = [];

    for (const s of shipments) {
      if (!s.createdAt) {
        // Records without createdAt are included in the active period
        inCurrentRange.push(s);
        continue;
      }
      const ts = Date.parse(s.createdAt);
      if (Number.isNaN(ts) || ts >= currentStart) {
        inCurrentRange.push(s);
      } else if (ts >= prevStart && ts < currentStart) {
        inPreviousRange.push(s);
      }
    }

    const totalCount = inCurrentRange.length;
    const prevCount = inPreviousRange.length;

    const totalRevenue = inCurrentRange.reduce(
      (acc, s) => acc + (typeof s.shippingFee === 'number' && !Number.isNaN(s.shippingFee) ? s.shippingFee : 0),
      0
    );
    const prevRevenue = inPreviousRange.reduce(
      (acc, s) => acc + (typeof s.shippingFee === 'number' && !Number.isNaN(s.shippingFee) ? s.shippingFee : 0),
      0
    );

    const avgTicket = totalCount > 0 ? totalRevenue / totalCount : 0;
    const billedCount = inCurrentRange.filter((s) => (s.shippingFee || 0) > 0).length;
    const billedPercent = totalCount > 0 ? Math.round((billedCount / totalCount) * 100) : 0;

    const totalWeight = inCurrentRange.reduce((acc, s) => acc + (s.weight || 0), 0);
    const avgWeight = totalCount > 0 ? totalWeight / totalCount : 0;
    const totalVolumeM3 = inCurrentRange.reduce((acc, s) => acc + (s.volumeM3 || 0), 0);

    const validMeasurementsCount = inCurrentRange.filter(
      (s) => s.weight > 0 && s.length > 0 && s.width > 0 && s.height > 0
    ).length;
    const validMeasurementsPercent =
      totalCount > 0 ? Math.round((validMeasurementsCount / totalCount) * 100) : 0;

    let peqCount = 0;
    let medCount = 0;
    let graCount = 0;

    const uniqueDestinations = new Set<string>();
    for (const s of inCurrentRange) {
      const cat = classifyShipment(s);
      if (cat === 'PEQ') peqCount++;
      else if (cat === 'MED') medCount++;
      else graCount++;

      if (s.destination?.hub) {
        uniqueDestinations.add(s.destination.hub);
      }
    }

    const peqFrac = totalCount > 0 ? peqCount / totalCount : 0;
    const medFrac = totalCount > 0 ? medCount / totalCount : 0;
    const graFrac = totalCount > 0 ? graCount / totalCount : 0;

    const peqPercent = Math.round(peqFrac * 100);
    const medPercent = Math.round(medFrac * 100);
    const graPercent = totalCount > 0 ? Math.max(0, 100 - peqPercent - medPercent) : 0;

    const formatDelta = (curr: number, prev: number, fallback: string) => {
      if (prev > 0) {
        const diffPct = ((curr - prev) / prev) * 100;
        const sign = diffPct >= 0 ? '+' : '';
        return `${sign}${diffPct.toFixed(1)}% vs período ant.`;
      }
      return fallback;
    };

    const revenueDelta = formatDelta(
      totalRevenue,
      prevRevenue,
      totalCount > 0 ? `Prom: ${formatCurrencyARS(avgTicket)}` : 'Sin registros'
    );

    const shipmentsDelta = formatDelta(
      totalCount,
      prevCount,
      totalCount > 0 ? `${totalWeight.toFixed(2)} kg totales` : '0 envíos'
    );

    const circumference = 2 * Math.PI * 38; // ~238.76
    const peqOffset = circumference * (1 - peqFrac);
    const medOffset = circumference * (1 - medFrac);
    const graOffset = circumference * (1 - graFrac);

    const medRotate = peqFrac * 360;
    const graRotate = (peqFrac + medFrac) * 360;

    return {
      totalCount,
      totalRevenue,
      revenueFormatted: formatCurrencyARS(totalRevenue),
      revenueDelta,
      avgTicketFormatted: formatCurrencyARS(avgTicket),
      billedCount,
      billedPercent,
      shipmentsCountFormatted: totalCount.toLocaleString('es-AR'),
      shipmentsDelta,
      totalWeight,
      avgWeight,
      totalVolumeM3,
      validMeasurementsCount,
      validMeasurementsPercent,
      peqCount,
      medCount,
      graCount,
      peqPercent,
      medPercent,
      graPercent,
      circumference,
      peqOffset,
      medOffset,
      graOffset,
      medRotate,
      graRotate,
      uniqueDestinationsCount: uniqueDestinations.size,
    };
  }, [shipments, timeRange]);

  const handleExport = () => {
    setExportNotice('Generando informe ejecutivo consolidado (CSV)...');
    setTimeout(() => {
      const csvContent =
        'data:text/csv;charset=utf-8,Periodo,Ingresos_ARS,Total_Envios,Peso_Total_KG,Volumen_Total_M3,PEQ,MED,GRA,Destinos_Activos\n' +
        `${timeRange},${metrics.totalRevenue.toFixed(2)},${metrics.totalCount},${metrics.totalWeight.toFixed(2)},${metrics.totalVolumeM3.toFixed(3)},${metrics.peqCount},${metrics.medCount},${metrics.graCount},${metrics.uniqueDestinationsCount}\n`;
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `SmartPack_Informe_Ejecutivo_${timeRange}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setExportNotice('¡Informe exportado con éxito!');
      setTimeout(() => setExportNotice(null), 2500);
    }, 300);
  };

  return (
    <div className="flex flex-col w-full">
      <div className="px-space-xl py-space-xl max-w-[1600px] mx-auto w-full flex flex-col gap-space-xl">
        {/* Top Header Row with Title and Timeframe Filters */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-lg">
          <div className="flex flex-col gap-space-xs">
            <div className="flex items-center gap-space-sm">
              <span className="w-2 h-2 rounded-full bg-secondary"></span>
              <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider">
                Métricas Ejecutivas • Firestore en Tiempo Real
              </span>
            </div>
            <h2 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
              Resumen de Rendimiento y Operaciones
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">
              Métricas calculadas en vivo a partir de los envíos registrados en tu base de datos Firestore.
            </p>
          </div>

          <div className="flex items-center gap-space-sm bg-surface-container-lowest shadow-sm p-1 rounded-xl border border-surface-container/60 self-start md:self-auto">
            <button
              onClick={() => setTimeRange('30d')}
              className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
                timeRange === '30d'
                  ? 'bg-surface-container-low text-on-surface font-semibold shadow-xs'
                  : 'text-outline hover:text-on-surface'
              }`}
              type="button"
            >
              Últimos 30 días
            </button>
            <button
              onClick={() => setTimeRange('trimestre')}
              className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
                timeRange === 'trimestre'
                  ? 'bg-surface-container-low text-on-surface font-semibold shadow-xs'
                  : 'text-outline hover:text-on-surface'
              }`}
              type="button"
            >
              Trimestre
            </button>
            <button
              onClick={() => setTimeRange('anual')}
              className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
                timeRange === 'anual'
                  ? 'bg-surface-container-low text-on-surface font-semibold shadow-xs'
                  : 'text-outline hover:text-on-surface'
              }`}
              type="button"
            >
              Anual
            </button>
            <div className="w-px h-5 bg-surface-container mx-1"></div>
            <button
              aria-label="Exportar informe"
              onClick={handleExport}
              className="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg transition-colors cursor-pointer"
              type="button"
              title="Exportar informe en CSV"
            >
              <span className="material-symbols-outlined text-[20px]">file_download</span>
            </button>
          </div>
        </div>

        {/* Error banner if Firestore failed */}
        {error && (
          <div className="bg-error-container/40 border border-error/30 text-error px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>Error al sincronizar métricas desde Firestore: {error}</span>
          </div>
        )}

        {/* Notification pill if export clicked */}
        {exportNotice && (
          <div className="bg-secondary-container/30 border border-secondary/30 text-secondary px-4 py-2 rounded-xl text-sm font-medium flex items-center justify-between animate-in fade-in duration-200">
            <span className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              {exportNotice}
            </span>
            <button
              onClick={() => setExportNotice(null)}
              className="text-secondary/70 hover:text-secondary"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </div>
        )}

        {/* 3 Main KPI Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-space-lg items-stretch">
          {/* CARD 1: Ingresos Totales */}
          <div className="bg-surface-container-lowest rounded-xl p-space-xl shadow-sm border border-outline-variant/30 flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-space-sm">
                <div className="w-9 h-9 rounded-lg bg-surface-container-low flex items-center justify-center text-on-surface">
                  <span className="material-symbols-outlined text-[20px]">payments</span>
                </div>
                <span className="font-label-md text-label-md text-on-surface-variant font-medium">
                  Ingresos Totales
                </span>
              </div>
              <span className="inline-flex items-center gap-1 bg-secondary-container/40 text-secondary px-2.5 py-1 rounded-full font-label-sm text-label-sm font-semibold">
                <span className="material-symbols-outlined text-[14px]">trending_up</span>
                {loading ? '...' : metrics.revenueDelta}
              </span>
            </div>

            <div className="my-space-lg flex flex-col gap-space-xs">
              <div className="font-metric-xl text-metric-xl text-primary font-bold tracking-tight">
                {loading ? '...' : metrics.revenueFormatted}
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {metrics.totalCount > 0
                  ? `Facturación real acumulada sobre ${metrics.totalCount} ${
                      metrics.totalCount === 1 ? 'envío registrado' : 'envíos registrados'
                    }.`
                  : 'Generá etiquetas en la pestaña Envíos para comenzar a sumar facturación.'}
              </p>
            </div>

            <div className="pt-space-md bg-surface-container-low/50 -mx-space-xl -mb-space-xl px-space-xl pb-space-lg mt-auto border-t border-surface-container/30">
              <div className="flex items-center justify-between text-outline font-label-sm text-label-sm mb-2">
                <span>Envíos tarifados ({metrics.billedCount}/{metrics.totalCount})</span>
                <span className="font-code-telemetry text-code-telemetry text-on-surface font-semibold">
                  {metrics.billedPercent}%
                </span>
              </div>
              <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-secondary h-full rounded-full transition-all duration-700"
                  style={{ width: `${metrics.billedPercent}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* CARD 2: Total de Envíos */}
          <div
            onClick={onNavigateToShipments}
            className="bg-surface-container-lowest rounded-xl p-space-xl shadow-sm border border-outline-variant/30 flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-all cursor-pointer"
            title="Ver puestos de cubicación y envíos recientes"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-space-sm">
                <div className="w-9 h-9 rounded-lg bg-surface-container-low flex items-center justify-center text-on-surface">
                  <span className="material-symbols-outlined text-[20px]">inventory_2</span>
                </div>
                <span className="font-label-md text-label-md text-on-surface-variant font-medium">
                  Total de Envíos
                </span>
              </div>
              <span className="inline-flex items-center gap-1 bg-secondary-container/40 text-secondary px-2.5 py-1 rounded-full font-label-sm text-label-sm font-semibold">
                <span className="material-symbols-outlined text-[14px]">scale</span>
                {loading ? '...' : metrics.shipmentsDelta}
              </span>
            </div>

            <div className="my-space-lg flex flex-col gap-space-xs">
              <div className="font-metric-xl text-metric-xl text-primary font-bold tracking-tight">
                {loading ? '...' : metrics.shipmentsCountFormatted}
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {metrics.totalCount > 0
                  ? `Peso promedio: ${metrics.avgWeight.toFixed(2)} kg • Volumen acumulado: ${metrics.totalVolumeM3.toFixed(3)} m³.`
                  : 'Todavía no hay envíos en Firestore dentro de este período.'}
              </p>
            </div>

            <div className="pt-space-md bg-surface-container-low/50 -mx-space-xl -mb-space-xl px-space-xl pb-space-lg mt-auto border-t border-surface-container/30">
              <div className="flex items-center justify-between text-outline font-label-sm text-label-sm mb-2">
                <span>Mediciones IoT completas</span>
                <span className="font-code-telemetry text-code-telemetry text-secondary font-semibold">
                  {metrics.validMeasurementsPercent}% ({metrics.validMeasurementsCount}/{metrics.totalCount})
                </span>
              </div>
              <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-primary-container h-full rounded-full transition-all duration-700"
                  style={{ width: `${metrics.validMeasurementsPercent}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* CARD 3: Distribución de Volumen */}
          <div className="bg-surface-container-lowest rounded-xl p-space-xl shadow-sm border border-outline-variant/30 flex flex-col justify-between relative hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-space-sm">
                <div className="w-9 h-9 rounded-lg bg-surface-container-low flex items-center justify-center text-on-surface">
                  <span className="material-symbols-outlined text-[20px]">pie_chart</span>
                </div>
                <span className="font-label-md text-label-md text-on-surface-variant font-medium">
                  Distribución de Volumen
                </span>
              </div>
              <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider font-semibold">
                3 Categorías
              </span>
            </div>

            {/* Circular Donut Chart */}
            <div className="flex items-center justify-center my-space-md relative">
              <svg
                aria-label="Gráfico de volumen por categoría"
                className="w-36 h-36 transform -rotate-90"
                viewBox="0 0 100 100"
              >
                {/* Background Ring */}
                <circle
                  className="text-surface-container-high"
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="38"
                  stroke="currentColor"
                  strokeWidth="14"
                ></circle>
                {/* Segment 1: Secondary (PEQ) */}
                {metrics.peqCount > 0 && (
                  <circle
                    className="text-secondary transition-all duration-500 cursor-pointer hover:opacity-90"
                    cx="50"
                    cy="50"
                    fill="transparent"
                    r="38"
                    stroke="currentColor"
                    strokeDasharray={metrics.circumference}
                    strokeDashoffset={metrics.peqOffset}
                    strokeLinecap="butt"
                    strokeWidth="14"
                    onMouseEnter={() => setHoveredCategory('PEQ')}
                    onMouseLeave={() => setHoveredCategory(null)}
                  ></circle>
                )}
                {/* Segment 2: Primary Container (MED) */}
                {metrics.medCount > 0 && (
                  <circle
                    className="text-primary-container transition-all duration-500 cursor-pointer hover:opacity-90"
                    cx="50"
                    cy="50"
                    fill="transparent"
                    r="38"
                    stroke="currentColor"
                    strokeDasharray={metrics.circumference}
                    strokeDashoffset={metrics.medOffset}
                    strokeLinecap="butt"
                    strokeWidth="14"
                    transform={`rotate(${metrics.medRotate} 50 50)`}
                    onMouseEnter={() => setHoveredCategory('MED')}
                    onMouseLeave={() => setHoveredCategory(null)}
                  ></circle>
                )}
                {/* Segment 3: Tertiary Fixed Dim (GRA) */}
                {metrics.graCount > 0 && (
                  <circle
                    className="text-tertiary-fixed-dim transition-all duration-500 cursor-pointer hover:opacity-90"
                    cx="50"
                    cy="50"
                    fill="transparent"
                    r="38"
                    stroke="currentColor"
                    strokeDasharray={metrics.circumference}
                    strokeDashoffset={metrics.graOffset}
                    strokeLinecap="butt"
                    strokeWidth="14"
                    transform={`rotate(${metrics.graRotate} 50 50)`}
                    onMouseEnter={() => setHoveredCategory('GRA')}
                    onMouseLeave={() => setHoveredCategory(null)}
                  ></circle>
                )}
              </svg>

              {/* Center Donut Label */}
              <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="font-headline-sm text-headline-sm text-on-surface font-bold leading-none">
                  {hoveredCategory
                    ? hoveredCategory === 'PEQ'
                      ? `${metrics.peqPercent}%`
                      : hoveredCategory === 'MED'
                      ? `${metrics.medPercent}%`
                      : `${metrics.graPercent}%`
                    : loading
                    ? '...'
                    : metrics.totalCount}
                </span>
                <span className="font-label-sm text-label-sm text-outline mt-0.5">
                  {hoveredCategory
                    ? `${hoveredCategory} (${
                        hoveredCategory === 'PEQ'
                          ? metrics.peqCount
                          : hoveredCategory === 'MED'
                          ? metrics.medCount
                          : metrics.graCount
                      })`
                    : metrics.totalCount === 1
                    ? 'Paquete'
                    : 'Paquetes'}
                </span>
              </div>
            </div>

            {/* 3 Categories Legend */}
            <div className="grid grid-cols-3 gap-space-xs pt-space-sm">
              <div
                onMouseEnter={() => setHoveredCategory('PEQ')}
                onMouseLeave={() => setHoveredCategory(null)}
                className={`flex flex-col items-center text-center p-2 rounded-lg transition-colors cursor-pointer ${
                  hoveredCategory === 'PEQ'
                    ? 'bg-secondary-container/40 ring-1 ring-secondary'
                    : 'bg-surface-container-low/40 hover:bg-surface-container-low'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-2 h-2 rounded-full bg-secondary"></span>
                  <span className="font-label-sm text-label-sm text-on-surface font-semibold">
                    {metrics.peqPercent}%
                  </span>
                </div>
                <span className="font-label-sm text-label-sm text-on-surface-variant font-medium">
                  PEQ ({metrics.peqCount})
                </span>
                <span className="font-code-telemetry text-code-telemetry text-outline text-[10px]">
                  ≤ 2 kg
                </span>
              </div>

              <div
                onMouseEnter={() => setHoveredCategory('MED')}
                onMouseLeave={() => setHoveredCategory(null)}
                className={`flex flex-col items-center text-center p-2 rounded-lg transition-colors cursor-pointer ${
                  hoveredCategory === 'MED'
                    ? 'bg-primary-container/20 ring-1 ring-primary-container'
                    : 'bg-surface-container-low/40 hover:bg-surface-container-low'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-2 h-2 rounded-full bg-primary-container"></span>
                  <span className="font-label-sm text-label-sm text-on-surface font-semibold">
                    {metrics.medPercent}%
                  </span>
                </div>
                <span className="font-label-sm text-label-sm text-on-surface-variant font-medium">
                  MED ({metrics.medCount})
                </span>
                <span className="font-code-telemetry text-code-telemetry text-outline text-[10px]">
                  ≤ 5 kg
                </span>
              </div>

              <div
                onMouseEnter={() => setHoveredCategory('GRA')}
                onMouseLeave={() => setHoveredCategory(null)}
                className={`flex flex-col items-center text-center p-2 rounded-lg transition-colors cursor-pointer ${
                  hoveredCategory === 'GRA'
                    ? 'bg-tertiary-fixed-dim/30 ring-1 ring-tertiary-fixed-dim'
                    : 'bg-surface-container-low/40 hover:bg-surface-container-low'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-2 h-2 rounded-full bg-tertiary-fixed-dim"></span>
                  <span className="font-label-sm text-label-sm text-on-surface font-semibold">
                    {metrics.graPercent}%
                  </span>
                </div>
                <span className="font-label-sm text-label-sm text-on-surface-variant font-medium">
                  GRA ({metrics.graCount})
                </span>
                <span className="font-code-telemetry text-code-telemetry text-outline text-[10px]">
                  &gt; 5 kg
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Banner: Resumen Operativo en Vivo */}
        <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm border border-outline-variant/30 flex flex-col md:flex-row md:items-center justify-between gap-space-md">
          <div className="flex items-center gap-space-md">
            <div className="w-10 h-10 rounded-full bg-secondary-container/40 flex items-center justify-center text-secondary shrink-0">
              <span className="material-symbols-outlined text-[22px]">speed</span>
            </div>
            <div className="flex flex-col">
              <span className="font-label-md text-label-md text-on-surface font-semibold">
                Consolidado Operativo de la Red
              </span>
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Valores calculados automáticamente desde la colección Firestore
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-space-xl">
            <div className="flex items-center gap-space-sm">
              <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider">
                Ticket Promedio:
              </span>
              <span className="font-code-telemetry text-code-telemetry font-bold text-secondary bg-surface-container-low px-2 py-0.5 rounded">
                {metrics.avgTicketFormatted}
              </span>
            </div>

            <div className="w-px h-6 bg-surface-container hidden md:block"></div>

            <div className="flex items-center gap-space-sm">
              <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider">
                Destinos Activos:
              </span>
              <span className="font-code-telemetry text-code-telemetry font-bold text-on-surface bg-surface-container-low px-2 py-0.5 rounded">
                {metrics.uniqueDestinationsCount}
              </span>
            </div>

            <div className="w-px h-6 bg-surface-container hidden md:block"></div>

            <div className="flex items-center gap-1.5 text-secondary">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary"></span>
              </span>
              <span className="font-label-sm text-label-sm font-semibold tracking-wide">
                {loading ? 'Sincronizando...' : 'En Vivo'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
