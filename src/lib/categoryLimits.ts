export interface CategoryLimitSpec {
  maxWeightKg: number;
  maxLengthCm: number;
  maxWidthCm: number;
  maxHeightCm: number;
  tarifa: number;
}

export interface ExcessThresholdSpec {
  weightOverKg: number;
  lengthOverCm: number;
  widthOverCm: number;
  heightOverCm: number;
}

export interface PackageCategoryLimits {
  pequeno: CategoryLimitSpec;
  mediano: CategoryLimitSpec;
  grande: CategoryLimitSpec;
  exceso: ExcessThresholdSpec;
}

export type PackageCategoryCode = 'PEQUENO' | 'MEDIANO' | 'GRANDE' | 'EXCESO';

export interface ClassificationResult {
  category: PackageCategoryCode;
  shortCode: 'PEQ' | 'MED' | 'GRA' | 'EXC';
  tarifa: number;
  isExcess: boolean;
  exceedsWeight: boolean;
  exceedsDimensions: boolean;
  invalidMeasurement: boolean;
}

const STORAGE_KEY = 'smartpack_category_limits_v1';

export const DEFAULT_CATEGORY_LIMITS: PackageCategoryLimits = {
  pequeno: {
    maxWeightKg: 2,
    maxLengthCm: 20,
    maxWidthCm: 20,
    maxHeightCm: 20,
    tarifa: 1500,
  },
  mediano: {
    maxWeightKg: 5,
    maxLengthCm: 50,
    maxWidthCm: 50,
    maxHeightCm: 50,
    tarifa: 2800,
  },
  grande: {
    maxWeightKg: 10,
    maxLengthCm: 70,
    maxWidthCm: 70,
    maxHeightCm: 70,
    tarifa: 4200,
  },
  exceso: {
    weightOverKg: 10,
    lengthOverCm: 70,
    widthOverCm: 70,
    heightOverCm: 70,
  },
};

function isPositiveFinite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0;
}

function isNonNegativeFinite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

export function validateCategoryLimits(limits: PackageCategoryLimits): string | null {
  const tiers: Array<{ name: string; spec: CategoryLimitSpec }> = [
    { name: 'Pequeño', spec: limits.pequeno },
    { name: 'Mediano', spec: limits.mediano },
    { name: 'Grande', spec: limits.grande },
  ];

  for (const { name, spec } of tiers) {
    if (
      !isPositiveFinite(spec.maxWeightKg) ||
      !isPositiveFinite(spec.maxLengthCm) ||
      !isPositiveFinite(spec.maxWidthCm) ||
      !isPositiveFinite(spec.maxHeightCm)
    ) {
      return `Todos los valores de peso y dimensiones en ${name} deben ser mayores a 0.`;
    }
    if (!isNonNegativeFinite(spec.tarifa)) {
      return `La tarifa de ${name} debe ser un número válido mayor o igual a 0.`;
    }
  }

  if (
    !isPositiveFinite(limits.exceso.weightOverKg) ||
    !isPositiveFinite(limits.exceso.lengthOverCm) ||
    !isPositiveFinite(limits.exceso.widthOverCm) ||
    !isPositiveFinite(limits.exceso.heightOverCm)
  ) {
    return 'Todos los umbrales de Exceso deben ser mayores a 0.';
  }

  // Ensure strictly increasing, unique limits across categories: Pequeño < Mediano < Grande
  const checks: Array<{
    label: string;
    peq: number;
    med: number;
    gra: number;
  }> = [
    {
      label: 'peso máximo',
      peq: limits.pequeno.maxWeightKg,
      med: limits.mediano.maxWeightKg,
      gra: limits.grande.maxWeightKg,
    },
    {
      label: 'largo máximo',
      peq: limits.pequeno.maxLengthCm,
      med: limits.mediano.maxLengthCm,
      gra: limits.grande.maxLengthCm,
    },
    {
      label: 'ancho máximo',
      peq: limits.pequeno.maxWidthCm,
      med: limits.mediano.maxWidthCm,
      gra: limits.grande.maxWidthCm,
    },
    {
      label: 'alto máximo',
      peq: limits.pequeno.maxHeightCm,
      med: limits.mediano.maxHeightCm,
      gra: limits.grande.maxHeightCm,
    },
  ];

  for (const c of checks) {
    if (c.peq === c.med) {
      return `No se permiten valores repetidos: Pequeño y Mediano tienen el mismo ${c.label} (${c.peq}).`;
    }
    if (c.med === c.gra) {
      return `No se permiten valores repetidos: Mediano y Grande tienen el mismo ${c.label} (${c.med}).`;
    }
    if (c.peq === c.gra) {
      return `No se permiten valores repetidos: Pequeño y Grande tienen el mismo ${c.label} (${c.peq}).`;
    }
    if (c.peq > c.med) {
      return `El ${c.label} de Pequeño debe ser menor que el de Mediano.`;
    }
    if (c.med > c.gra) {
      return `El ${c.label} de Mediano debe ser menor que el de Grande.`;
    }
  }

  if (
    limits.grande.maxWeightKg > limits.exceso.weightOverKg ||
    limits.grande.maxLengthCm > limits.exceso.lengthOverCm ||
    limits.grande.maxWidthCm > limits.exceso.widthOverCm ||
    limits.grande.maxHeightCm > limits.exceso.heightOverCm
  ) {
    return 'Los límites de Grande no pueden superar el umbral de Exceso.';
  }

  return null;
}

export function loadCategoryLimits(): PackageCategoryLimits {
  if (typeof window === 'undefined') return DEFAULT_CATEGORY_LIMITS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CATEGORY_LIMITS;
    const parsed = JSON.parse(raw) as PackageCategoryLimits;
    if (!parsed || !parsed.pequeno || !parsed.mediano || !parsed.grande || !parsed.exceso) {
      saveCategoryLimits(DEFAULT_CATEGORY_LIMITS);
      return DEFAULT_CATEGORY_LIMITS;
    }
    if (validateCategoryLimits(parsed) !== null) {
      saveCategoryLimits(DEFAULT_CATEGORY_LIMITS);
      return DEFAULT_CATEGORY_LIMITS;
    }
    return parsed;
  } catch {
    saveCategoryLimits(DEFAULT_CATEGORY_LIMITS);
    return DEFAULT_CATEGORY_LIMITS;
  }
}

export function saveCategoryLimits(limits: PackageCategoryLimits): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(limits));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Classifies a package based on weight (kg) and dimensions (cm) using the configured category limits.
 */
export function classifyPackage(
  weightKg: number,
  lengthCm: number,
  widthCm: number,
  heightCm: number,
  limits: PackageCategoryLimits = DEFAULT_CATEGORY_LIMITS
): ClassificationResult {
  const invalidMeasurement = lengthCm <= 0 || widthCm <= 0 || heightCm <= 0;
  const maxWeightAllowed = Math.min(limits.grande.maxWeightKg, limits.exceso.weightOverKg);
  const maxLengthAllowed = Math.min(limits.grande.maxLengthCm, limits.exceso.lengthOverCm);
  const maxWidthAllowed = Math.min(limits.grande.maxWidthCm, limits.exceso.widthOverCm);
  const maxHeightAllowed = Math.min(limits.grande.maxHeightCm, limits.exceso.heightOverCm);

  const exceedsWeight = weightKg > maxWeightAllowed;
  const exceedsDimensions =
    lengthCm > maxLengthAllowed || widthCm > maxWidthAllowed || heightCm > maxHeightAllowed;

  if (invalidMeasurement || exceedsWeight || exceedsDimensions) {
    return {
      category: 'EXCESO',
      shortCode: 'EXC',
      tarifa: 0,
      isExcess: true,
      exceedsWeight,
      exceedsDimensions,
      invalidMeasurement,
    };
  }

  if (
    weightKg <= limits.pequeno.maxWeightKg &&
    lengthCm <= limits.pequeno.maxLengthCm &&
    widthCm <= limits.pequeno.maxWidthCm &&
    heightCm <= limits.pequeno.maxHeightCm
  ) {
    return {
      category: 'PEQUENO',
      shortCode: 'PEQ',
      tarifa: limits.pequeno.tarifa,
      isExcess: false,
      exceedsWeight: false,
      exceedsDimensions: false,
      invalidMeasurement: false,
    };
  }

  if (
    weightKg <= limits.mediano.maxWeightKg &&
    lengthCm <= limits.mediano.maxLengthCm &&
    widthCm <= limits.mediano.maxWidthCm &&
    heightCm <= limits.mediano.maxHeightCm
  ) {
    return {
      category: 'MEDIANO',
      shortCode: 'MED',
      tarifa: limits.mediano.tarifa,
      isExcess: false,
      exceedsWeight: false,
      exceedsDimensions: false,
      invalidMeasurement: false,
    };
  }

  return {
    category: 'GRANDE',
    shortCode: 'GRA',
    tarifa: limits.grande.tarifa,
    isExcess: false,
    exceedsWeight: false,
    exceedsDimensions: false,
    invalidMeasurement: false,
  };
}
