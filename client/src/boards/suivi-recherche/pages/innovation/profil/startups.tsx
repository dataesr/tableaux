import { Alert } from "@dataesr/dsfr-plus";

import { useInnovation } from "../context.ts";
import StartupsEvolutionChart from "../charts/startups-evolution/index.tsx";
import StartupsProfilCharts from "../charts/startups-profil/index.tsx";
import StartupsPanelsChart from "../charts/startups-panels/index.tsx";

export default function StartupsProfil() {
  const { entites, selection, startupsMeta, startupsMetaError } = useInnovation();

  if (startupsMetaError || !startupsMeta) {
    return <Alert description="Les métadonnées des start-ups n’ont pas pu être chargées." title="Erreur de chargement" variant="error" />;
  }

  return (
    <>
      <StartupsEvolutionChart entites={entites} meta={startupsMeta} selection={selection} />
      <StartupsProfilCharts entites={entites} selection={selection} />
      <StartupsPanelsChart />
    </>
  );
}
