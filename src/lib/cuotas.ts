// Recargo real de Fiserv por cuotas con tarjeta de crédito (tabla "Comparación
// de Planes por cantidad de Cuotas", TNA 43%, columna "Coef c/IVA" -- es el
// multiplicador que ya incluye el IVA sobre el costo financiero).
//
// Regla de negocio: 1 pago, 2 y 3 cuotas se venden al mismo precio de lista
// (se absorbe el costo). Desde 4 cuotas en adelante se traslada el recargo
// real de la tabla. Esto solo aplica quien paga con tarjeta de crédito en
// cuotas -- débito, 1 pago y MercadoPago no llevan este recargo.
export const CUOTAS_COEFICIENTE: Record<number, number> = {
  4: 1.1087,
  5: 1.1319,
  6: 1.1556,
  7: 1.1797,
  8: 1.2043,
  9: 1.2293,
  10: 1.2547,
  11: 1.2807,
  12: 1.3071,
};

export const CUOTAS_SIN_INTERES = [1, 2, 3] as const;
export const CUOTAS_CON_INTERES = [4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export const CUOTAS_DISPONIBLES = [...CUOTAS_SIN_INTERES, ...CUOTAS_CON_INTERES];

/** Total a cobrar para una cantidad de cuotas dada, sobre el precio de lista. */
export function totalConCuotas(listTotal: number, installments: number): number {
  const coef = CUOTAS_COEFICIENTE[installments];
  return coef ? listTotal * coef : listTotal;
}

/** Monto de cada cuota individual. */
export function montoPorCuota(listTotal: number, installments: number): number {
  return totalConCuotas(listTotal, installments) / installments;
}
