import { createContext, useContext } from "react";

import type { BrevetsMeta } from "../../api/brevets.ts";
import type { Entite, Selection } from "../../api/index.ts";
import type { StartupsMeta } from "../../api/startups.ts";

export type InnovationContextValue = {
  selection: Selection;
  entites: Entite[];
  entiteNom: string;
  brevetsMeta: BrevetsMeta | null;
  brevetsMetaError: boolean;
  startupsMeta: StartupsMeta | null;
  startupsMetaError: boolean;
  brevetsActif: boolean;
  startupsActif: boolean;
};

const InnovationContext = createContext<InnovationContextValue | null>(null);

export const InnovationProvider = InnovationContext.Provider;

export function useInnovation() {
  const value = useContext(InnovationContext);
  if (!value) throw new Error("Innovation context is unavailable");
  return value;
}
