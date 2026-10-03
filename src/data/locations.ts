import type { Location } from "@/types/domain";

/**
 * Ubicaciones previstas en el plan. El tipo (bodega, custodia, vendedor o
 * tienda) está pendiente de definir, por eso `type: null`.
 */
export const plannedLocations: Location[] = [
  { id: "loc-pzr", code: "PZR", name: "Poza Rica", type: null, status: "activa", custodianUserId: null },
  { id: "loc-pue", code: "PUE", name: "Puebla", type: null, status: "planeada", custodianUserId: null },
  { id: "loc-xal", code: "XAL", name: "Xalapa", type: null, status: "planeada", custodianUserId: null },
];
