import { Notice } from "@dataesr/dsfr-plus";

import { useInnovation } from "../context.ts";

export default function InternationalSection() {
  const { brevetsActif, startupsActif } = useInnovation();
  const sources = [
    brevetsActif && "les brevets recensés par scanR",
    startupsActif && "les start-ups issues du recensement ESR",
  ].filter(Boolean);

  return (
    <Notice closeMode="disallow" type="info">
      Les sources actuellement mobilisées couvrent les entités françaises : {sources.join(" et ")}.
      Aucune comparaison internationale fiable n’est disponible pour ce volet.
    </Notice>
  );
}
