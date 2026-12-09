import { Alert } from "@dataesr/dsfr-plus";

import BrevetsCpcChart from "./charts/brevets-cpc/index.tsx";
import BrevetsAlignementChart from "./charts/brevets-alignement/index.tsx";
import BrevetsComplementaireChart from "./charts/brevets-complementaires/index.tsx";
import BrevetsEvolutionChart from "./charts/brevets-evolution/index.tsx";
import BrevetsInventeursChart from "./charts/brevets-inventeurs/index.tsx";
import BrevetsTechnologiesChart from "./charts/brevets-technologies/index.tsx";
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
          Le filtre s’applique aux panels ERC candidats associés aux familles de brevets. Cette attribution exploratoire ne prouve pas une discipline de recherche et les panels peuvent se recouper : leurs effectifs ne sont pas additifs.
        </p>
      )}
      <BrevetsChiffresCles />
      <BrevetsEvolutionChart />
      <BrevetsCpcChart />
      <BrevetsAlignementChart />
      <BrevetsTechnologiesChart />
      <BrevetsComplementaireChart indicateur="publications" />
      <BrevetsComplementaireChart indicateur="portee" />
      <BrevetsComplementaireChart indicateur="nouveaute" />
      <BrevetsInventeursChart />
      <MethodeBrevets meta={brevetsMeta} />
    </>
  );
}
