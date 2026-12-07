import { Alert } from "@dataesr/dsfr-plus";

import BrevetsCpcChart from "./charts/brevets-cpc/index.tsx";
import BrevetsEvolutionChart from "./charts/brevets-evolution/index.tsx";
import BrevetsChiffresCles from "./components/brevets-chiffres-cles/index.tsx";
import MethodeBrevets from "./components/methode-brevets/index.tsx";
import { useInnovation } from "../context.ts";

export default function BrevetsProfil() {
  const { selection, brevetsMeta, brevetsMetaError } = useInnovation();
  if (brevetsMetaError || !brevetsMeta) {
    return <Alert description="Les métadonnées des brevets n’ont pas pu être chargées." title="Erreur de chargement" variant="error" />;
  }

  return (
    <>
      {(selection.disciplineCode || selection.domaineCode) && (
        <p className="fr-text--sm fr-text-mention--grey">
          Le filtre disciplinaire ne s’applique pas aux brevets. Les familles et les sous-classes CPC de ce bloc couvrent toutes les disciplines.
        </p>
      )}
      <BrevetsChiffresCles />
      <BrevetsEvolutionChart />
      <BrevetsCpcChart />
      <MethodeBrevets meta={brevetsMeta} />
    </>
  );
}
