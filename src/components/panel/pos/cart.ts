/**
 * Estado del carrito del POS (en memoria).
 * No persiste en localStorage ni en servidor: en Fase 4 la venta se
 * confirmará mediante una operación transaccional en servidor con clave de
 * idempotencia; el carrito solo será el borrador local.
 */
export interface CartLine {
  variantId: string;
  quantity: number;
}

export type CartAction =
  | { type: "add"; variantId: string; quantity: number; max: number }
  | { type: "increment"; variantId: string; max: number }
  | { type: "decrement"; variantId: string }
  | { type: "remove"; variantId: string }
  | { type: "clear" };

export function cartReducer(state: CartLine[], action: CartAction): CartLine[] {
  switch (action.type) {
    case "add": {
      const existing = state.find((l) => l.variantId === action.variantId);
      if (existing) {
        return state.map((l) =>
          l.variantId === action.variantId
            ? { ...l, quantity: Math.min(action.max, l.quantity + action.quantity) }
            : l,
        );
      }
      return [...state, { variantId: action.variantId, quantity: Math.min(action.max, action.quantity) }];
    }
    case "increment":
      return state.map((l) =>
        l.variantId === action.variantId ? { ...l, quantity: Math.min(action.max, l.quantity + 1) } : l,
      );
    case "decrement":
      return state
        .map((l) => (l.variantId === action.variantId ? { ...l, quantity: l.quantity - 1 } : l))
        .filter((l) => l.quantity > 0);
    case "remove":
      return state.filter((l) => l.variantId !== action.variantId);
    case "clear":
      return [];
  }
}
