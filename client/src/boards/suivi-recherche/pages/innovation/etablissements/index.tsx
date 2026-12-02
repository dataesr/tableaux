import { Alert } from "@dataesr/dsfr-plus";

import BrevetsEtablissementsChart from "./charts/brevets-etablissements/index.tsx";
import { useInnovation } from "../context.ts";
import Sujets from "../components/sujets/index.tsx";

export default function EtablissementsSection() {
  const { brevetsActif, brevetsMeta, brevetsMetaError, startupsActif } = useInnovation();
  return (
    <Sujets contenus={{
      ...(brevetsActif && {
        brevets: {
          bloc: brevetsMeta && !brevetsMetaError
            ? <BrevetsEtablissementsChart />
            : <Alert description="Les données des brevets ne sont pas disponibles pour comparer les établissements." title="Erreur de chargement" variant="error" />,
        },
      }),
      ...(startupsActif && { startups: { enPreparation: true } }),
    }} />
  );
}
