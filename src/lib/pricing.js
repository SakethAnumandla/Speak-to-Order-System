// client/src/lib/pricing.js
/**
 * Round to 2 decimals in a currency-safe way.
 */
export function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}
/**
 * Simple line subtotal helper:
 * (base price + any upcharges) * qty
 */
export function calcLineSubtotal(price, qty, customUpcharges = 0) {
  const sub = (Number(price || 0) + Number(customUpcharges || 0)) * Number(qty || 0);
  return round2(sub);
}
/**
 * calcPricing
 * lines: [{ subtotal: number }]
 * taxRate: e.g., 0.08 for 8%
 * deliveryFee: flat number, only applied when there is at least one line
 * discountPct: 0..1 (e.g., 0.2 for 20% off)
 *
 * Returns all values rounded to 2 decimals.
 */
export function calcPricing({ lines, taxRate = 0.08, deliveryFee = 40, discountPct = 0 }) {
  const subtotal = round2((lines || []).reduce((s, l) => s + Number(l.subtotal || 0), 0));
  const discount = round2(subtotal * (Number(discountPct) || 0));
  const taxedBase = Math.max(subtotal - discount, 0);
  const tax = round2(taxedBase * (Number(taxRate) || 0));
  const df = (lines && lines.length > 0) ? round2(Number(deliveryFee || 0)) : 0;
  const total = round2(taxedBase + tax + df);
  
  // Return currency symbol as ₹
  return {
    subtotal,
    discount,
    tax,
    deliveryFee: df,
    total,
    currencySymbol: '₹' // Added currency symbol
  };
}
/**
 * Utility: given a coupon {discount} or an offer {discountPct}, return
 * a normalized percent (0..1). If both exist, prefers explicit number.
 */
export function normalizedDiscountPct(couponOrOffer) {
  if (!couponOrOffer) return 0;
  if (typeof couponOrOffer.discount === 'number') return couponOrOffer.discount;
  if (typeof couponOrOffer.discountPct === 'number') return couponOrOffer.discountPct;
  return 0;
}