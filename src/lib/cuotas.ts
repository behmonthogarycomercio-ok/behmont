// Recargo real por cuotas con tarjeta de crédito (según el plan vigente
// acordado con el proveedor de la terminal).
//
// Regla de negocio: 1 pago y 3 cuotas quedan al mismo precio de lista (se
// absorbe el costo). Desde 6 cuotas en adelante se traslada el recargo real.
// Esto solo aplica a quien paga con tarjeta de crédito en cuotas -- débito,
// 1 pago y transferencia no llevan este recargo.
export const CUOTAS_COEFICIENTE: Record<number, number> = {
  6: 1.11,
  9: 1.155,
  12: 1.2,
  18: 1.26,
};

export const CUOTAS_SIN_INTERES = [1, 3] as const;
export const CUOTAS_CON_INTERES = [6, 9, 12, 18] as const;
export const CUOTAS_DISPONIBLES = [...CUOTAS_SIN_INTERES, ...CUOTAS_CON_INTERES];

// Pagando con tarjeta de débito: 5% de descuento en toda la web, siempre en
// un solo pago (no aplican cuotas).
export const DEBITO_DESCUENTO = 0.05;

export type TipoTarjeta = 'debito' | 'credito';

/** Total a cobrar para una cantidad de cuotas dada, sobre el precio de lista. */
export function totalConCuotas(listTotal: number, installments: number): number {
  const coef = CUOTAS_COEFICIENTE[installments];
  return coef ? listTotal * coef : listTotal;
}

/** Monto de cada cuota individual. */
export function montoPorCuota(listTotal: number, installments: number): number {
  return totalConCuotas(listTotal, installments) / installments;
}

/** Total con débito (5% off, 1 pago). */
export function totalConDebito(listTotal: number): number {
  return listTotal * (1 - DEBITO_DESCUENTO);
}
