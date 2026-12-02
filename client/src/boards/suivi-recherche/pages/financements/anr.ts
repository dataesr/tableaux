import type { Ratio } from "../../api";
import type { AnrMeta } from "../../api/anr.ts";
import { formatNombre, formatPart } from "../../utils";

// « 9,4 % du total (806 / 8 581 projets) »
export function formatPartTotalAnr(ratio: Ratio): string {
  return `${formatPart(ratio.valeur)} du total (${formatNombre(ratio.numerateur)} / ${formatNombre(ratio.denominateur)} projets)`;
}

// « 56,2 % coordonnés (453 / 806 projets) »
export function formatCoordination(ratio: Ratio): string {
  return `${formatPart(ratio.valeur)} coordonnés (${formatNombre(ratio.numerateur)} / ${formatNombre(ratio.denominateur)} projets)`;
}

// `composante` null : tous les projets ANR
export const TOUTES_COMPOSANTES = "Tous les projets ANR";

export function getComposanteLibelle(meta: AnrMeta, composante: string | null): string {
  if (!composante) return TOUTES_COMPOSANTES;
  return meta.composantes.find(({ code }) => code === composante)?.libelle ?? composante;
}
