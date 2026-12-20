/**
 * Deterministic currency arithmetic in integer minor units (paise).
 * PRD Sections 1.2, 12.4, 17.1: Never use floating-point math for money.
 */

export function toPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error("Money value must be a finite number");
  }
  return Math.round(rupees * 100);
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function sumPaise(values: number[]): number {
  return values.reduce((acc, v) => acc + Math.trunc(v), 0);
}

export function lineTotalPaise(params: {
  quantity: number;
  unitRatePaise: number;
  taxPaise?: number;
  discountPaise?: number;
}): number {
  const gross = Math.round(params.quantity * params.unitRatePaise);
  const tax = Math.trunc(params.taxPaise ?? 0);
  const discount = Math.trunc(params.discountPaise ?? 0);
  return gross + tax - discount;
}

export function computeVariancePercent(
  quoteTotalPaise: number,
  invoiceTotalPaise: number
): number | null {
  if (quoteTotalPaise <= 0) return null; // PRD 12.4: compute only if quote_total > 0
  const delta = invoiceTotalPaise - quoteTotalPaise;
  return Number(((delta / quoteTotalPaise) * 100).toFixed(2));
}

export function formatPaiseAsINR(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const rupees = Math.abs(paise) / 100;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: Math.abs(paise) % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
  return `${sign}₹${formatted}`;
}
