import React, { useEffect, useState } from 'react';
import {
  DEFAULT_CATEGORY_LIMITS,
  PackageCategoryLimits,
  validateCategoryLimits,
} from '../lib/categoryLimits';

interface Props {
  categoryLimits: PackageCategoryLimits;
  onSaveCategoryLimits: (limits: PackageCategoryLimits) => void;
  onResetCategoryLimits: () => void;
}

type TierKey = 'pequeno' | 'mediano' | 'grande';
type TierField = 'maxWeightKg' | 'maxLengthCm' | 'maxWidthCm' | 'maxHeightCm' | 'tarifa';
type ExcessField = 'weightOverKg' | 'lengthOverCm' | 'widthOverCm' | 'heightOverCm';

export const AdministrationView: React.FC<Props> = ({
  categoryLimits,
  onSaveCategoryLimits,
  onResetCategoryLimits,
}) => {
  const [draft, setDraft] = useState<PackageCategoryLimits>(categoryLimits);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    setDraft(categoryLimits);
  }, [categoryLimits]);

  const hasChanges = JSON.stringify(draft) !== JSON.stringify(categoryLimits);

  const handleTierChange = (tier: TierKey, field: TierField, rawValue: string) => {
    const num = rawValue === '' ? 0 : Number(rawValue);
    if (Number.isNaN(num)) return;

    setDraft((prev) => {
      const updatedTier = { ...prev[tier], [field]: num };
      const next: PackageCategoryLimits = {
        ...prev,
        [tier]: updatedTier,
      };

      // Keep Grande ceiling synced with Exceso threshold so there are no uncategorized gaps
      if (tier === 'grande') {
        if (field === 'maxWeightKg') next.exceso = { ...prev.exceso, weightOverKg: num };
        if (field === 'maxLengthCm') next.exceso = { ...prev.exceso, lengthOverCm: num };
        if (field === 'maxWidthCm') next.exceso = { ...prev.exceso, widthOverCm: num };
        if (field === 'maxHeightCm') next.exceso = { ...prev.exceso, heightOverCm: num };
      }

      return next;
    });

    setValidationError(null);
    setSaveSuccess(null);
  };

  const handleExcessChange = (field: ExcessField, rawValue: string) => {
    const num = rawValue === '' ? 0 : Number(rawValue);
    if (Number.isNaN(num)) return;

    setDraft((prev) => {
      const nextExceso = { ...prev.exceso, [field]: num };
      const nextGrande = { ...prev.grande };
      if (field === 'weightOverKg') nextGrande.maxWeightKg = num;
      if (field === 'lengthOverCm') nextGrande.maxLengthCm = num;
      if (field === 'widthOverCm') nextGrande.maxWidthCm = num;
      if (field === 'heightOverCm') nextGrande.maxHeightCm = num;

      return {
        ...prev,
        grande: nextGrande,
        exceso: nextExceso,
      };
    });

    setValidationError(null);
    setSaveSuccess(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateCategoryLimits(draft);
    if (err) {
      setDraft(categoryLimits);
      setValidationError(`${err} Se restauraron los valores anteriores.`);
      setSaveSuccess(null);
      return;
    }

    setValidationError(null);
    onSaveCategoryLimits(draft);
    setSaveSuccess('Límites guardados y aplicados en tiempo real en toda la plataforma.');
    setTimeout(() => setSaveSuccess(null), 4000);
  };

  const handleReset = () => {
    setDraft(DEFAULT_CATEGORY_LIMITS);
    setValidationError(null);
    onResetCategoryLimits();
    setSaveSuccess('Valores restaurados a los límites estándar de la estación (2 / 5 / 10 kg y 20 / 50 / 70 cm).');
    setTimeout(() => setSaveSuccess(null), 4000);
  };

  const tierCards: Array<{
    key: TierKey;
    title: string;
    code: string;
    accentBadge: string;
    accentDot: string;
    subtitle: string;
  }> = [
    {
      key: 'pequeno',
      title: 'Pequeño',
      code: 'PEQ',
      accentBadge: 'bg-secondary-container/40 text-secondary border-secondary/30',
      accentDot: 'bg-secondary',
      subtitle: 'Paquetes livianos y compactos',
    },
    {
      key: 'mediano',
      title: 'Mediano',
      code: 'MED',
      accentBadge: 'bg-primary-fixed text-on-primary-fixed border-outline-variant/40',
      accentDot: 'bg-primary-container',
      subtitle: 'Cajas estándar de comercio',
    },
    {
      key: 'grande',
      title: 'Grande',
      code: 'GRA',
      accentBadge: 'bg-tertiary-fixed/60 text-on-tertiary-fixed border-tertiary-fixed-dim/50',
      accentDot: 'bg-tertiary-fixed-dim',
      subtitle: 'Bultos de gran volumen permitidos',
    },
  ];

  return (
    <div className="flex flex-col w-full">
      <div className="max-w-[1400px] w-full mx-auto px-space-xl py-space-xl flex flex-col gap-space-xl">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-lg">
          <div className="flex flex-col gap-space-xs">
            <span className="font-label-sm text-label-sm text-outline tracking-wider uppercase">
              Configuración y Telemetría • Infraestructura IoT
            </span>
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
              Administración de Categorías y Sensores
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Definí los límites de peso y dimensiones por categoría para la clasificación automática de paquetes.
            </p>
          </div>
        </div>

        {/* Package Category Limits Configuration Section */}
        <form
          onSubmit={handleSave}
          className="bg-surface-container-lowest p-space-xl rounded-2xl shadow-sm border border-outline-variant/30 flex flex-col gap-space-lg"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-surface-container pb-space-md">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-secondary-container/40 text-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">straighten</span>
              </div>
              <div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                  Límites de Tamaño y Peso por Categoría
                </h2>
                <p className="font-body-sm text-on-surface-variant mt-0.5">
                  Configurá los máximos permitidos (kg y cm) para Pequeño, Mediano, Grande y el umbral de rechazo por Exceso.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                className="px-3.5 py-2 rounded-xl border border-outline-variant/50 text-xs font-semibold text-on-surface-variant hover:bg-surface-container-low transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">restart_alt</span>
                <span>Restaurar por defecto</span>
              </button>

              <button
                type="submit"
                disabled={!hasChanges}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  hasChanges
                    ? 'bg-secondary text-on-secondary hover:bg-on-secondary-fixed-variant shadow-sm cursor-pointer'
                    : 'bg-surface-container text-outline cursor-not-allowed'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">save</span>
                <span>Guardar Límites</span>
              </button>
            </div>
          </div>

          {validationError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-red-600 text-[18px]">error</span>
              <span>{validationError}</span>
            </div>
          )}

          {saveSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-600 text-[18px]">
                check_circle
              </span>
              <span>{saveSuccess}</span>
            </div>
          )}

          {/* 4 Category Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-space-md">
            {tierCards.map((card) => {
              const spec = draft[card.key];
              return (
                <div
                  key={card.key}
                  className="bg-surface-container-low/40 rounded-xl p-4 border border-outline-variant/30 flex flex-col gap-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-headline-sm text-base font-bold text-on-surface">
                        {card.title}
                      </h3>
                      <p className="text-[11px] text-on-surface-variant">{card.subtitle}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${card.accentBadge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${card.accentDot}`}></span>
                      {card.code}
                    </span>
                  </div>

                  {/* Peso Max */}
                  <div>
                    <label
                      htmlFor={`limit-${card.key}-weight`}
                      className="text-[11px] font-semibold text-on-surface-variant block mb-1"
                    >
                      Peso máximo (kg)
                    </label>
                    <div className="relative">
                      <input
                        id={`limit-${card.key}-weight`}
                        type="number"
                        step="0.1"
                        min="0.1"
                        value={spec.maxWeightKg}
                        onChange={(e) => handleTierChange(card.key, 'maxWeightKg', e.target.value)}
                        className="w-full px-3 py-1.5 pr-9 rounded-lg bg-surface-container-lowest border border-outline-variant/60 focus:border-secondary focus:ring-1 focus:ring-secondary text-sm font-mono font-semibold text-on-surface outline-none"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-outline font-semibold">
                        kg
                      </span>
                    </div>
                  </div>

                  {/* Dimensiones Max: Largo, Ancho, Alto */}
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label
                        htmlFor={`limit-${card.key}-length`}
                        className="text-[10px] font-semibold text-outline uppercase block mb-1"
                      >
                        Largo (cm)
                      </label>
                      <input
                        id={`limit-${card.key}-length`}
                        type="number"
                        step="1"
                        min="1"
                        value={spec.maxLengthCm}
                        onChange={(e) => handleTierChange(card.key, 'maxLengthCm', e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/60 focus:border-secondary focus:ring-1 focus:ring-secondary text-xs font-mono font-semibold text-on-surface outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`limit-${card.key}-width`}
                        className="text-[10px] font-semibold text-outline uppercase block mb-1"
                      >
                        Ancho (cm)
                      </label>
                      <input
                        id={`limit-${card.key}-width`}
                        type="number"
                        step="1"
                        min="1"
                        value={spec.maxWidthCm}
                        onChange={(e) => handleTierChange(card.key, 'maxWidthCm', e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/60 focus:border-secondary focus:ring-1 focus:ring-secondary text-xs font-mono font-semibold text-on-surface outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`limit-${card.key}-height`}
                        className="text-[10px] font-semibold text-outline uppercase block mb-1"
                      >
                        Alto (cm)
                      </label>
                      <input
                        id={`limit-${card.key}-height`}
                        type="number"
                        step="1"
                        min="1"
                        value={spec.maxHeightCm}
                        onChange={(e) => handleTierChange(card.key, 'maxHeightCm', e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/60 focus:border-secondary focus:ring-1 focus:ring-secondary text-xs font-mono font-semibold text-on-surface outline-none"
                      />
                    </div>
                  </div>

                  {/* Tarifa */}
                  <div className="pt-2 border-t border-surface-container mt-auto">
                    <label
                      htmlFor={`limit-${card.key}-tarifa`}
                      className="text-[11px] font-semibold text-on-surface-variant block mb-1"
                    >
                      Tarifa asignada ($)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-outline font-bold">
                        $
                      </span>
                      <input
                        id={`limit-${card.key}-tarifa`}
                        type="number"
                        step="50"
                        min="0"
                        value={spec.tarifa}
                        onChange={(e) => handleTierChange(card.key, 'tarifa', e.target.value)}
                        className="w-full pl-7 pr-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/60 focus:border-secondary focus:ring-1 focus:ring-secondary text-sm font-mono font-semibold text-on-surface outline-none"
                      />
                    </div>
                  </div>
                </div>
              );
            })}

            {/* 4th Card: EXCESO */}
            <div className="bg-red-50/70 rounded-xl p-4 border border-red-200 flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-headline-sm text-base font-bold text-red-900">Exceso</h3>
                  <p className="text-[11px] text-red-700">Bloquea etiqueta y guardado en BD</p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700 border border-red-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                  EXC
                </span>
              </div>

              {/* Peso Exceso */}
              <div>
                <label
                  htmlFor="limit-exceso-weight"
                  className="text-[11px] font-semibold text-red-900 block mb-1"
                >
                  Peso mayor a (kg)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-red-600 font-bold">
                    &gt;
                  </span>
                  <input
                    id="limit-exceso-weight"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={draft.exceso.weightOverKg}
                    onChange={(e) => handleExcessChange('weightOverKg', e.target.value)}
                    className="w-full pl-7 pr-9 py-1.5 rounded-lg bg-white border border-red-200 focus:border-red-500 focus:ring-1 focus:ring-red-500 text-sm font-mono font-semibold text-red-900 outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-red-600 font-semibold">
                    kg
                  </span>
                </div>
              </div>

              {/* Dimensiones Exceso */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="limit-exceso-length"
                    className="text-[10px] font-semibold text-red-800 uppercase block mb-1"
                  >
                    Largo &gt;
                  </label>
                  <input
                    id="limit-exceso-length"
                    type="number"
                    step="1"
                    min="1"
                    value={draft.exceso.lengthOverCm}
                    onChange={(e) => handleExcessChange('lengthOverCm', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-white border border-red-200 focus:border-red-500 focus:ring-1 focus:ring-red-500 text-xs font-mono font-semibold text-red-900 outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="limit-exceso-width"
                    className="text-[10px] font-semibold text-red-800 uppercase block mb-1"
                  >
                    Ancho &gt;
                  </label>
                  <input
                    id="limit-exceso-width"
                    type="number"
                    step="1"
                    min="1"
                    value={draft.exceso.widthOverCm}
                    onChange={(e) => handleExcessChange('widthOverCm', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-white border border-red-200 focus:border-red-500 focus:ring-1 focus:ring-red-500 text-xs font-mono font-semibold text-red-900 outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="limit-exceso-height"
                    className="text-[10px] font-semibold text-red-800 uppercase block mb-1"
                  >
                    Alto &gt;
                  </label>
                  <input
                    id="limit-exceso-height"
                    type="number"
                    step="1"
                    min="1"
                    value={draft.exceso.heightOverCm}
                    onChange={(e) => handleExcessChange('heightOverCm', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-white border border-red-200 focus:border-red-500 focus:ring-1 focus:ring-red-500 text-xs font-mono font-semibold text-red-900 outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-red-200/70 mt-auto text-[11px] text-red-800 leading-snug flex items-start gap-1.5">
                <span className="material-symbols-outlined text-[15px] text-red-600 shrink-0 mt-0.5">
                  sync
                </span>
                <span>
                  Sincronizado con el techo de <strong>Grande</strong>. Superar cualquiera de estos valores impide el despacho.
                </span>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
