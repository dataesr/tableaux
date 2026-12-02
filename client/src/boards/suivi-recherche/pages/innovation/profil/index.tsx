import { Alert } from "@dataesr/dsfr-plus";

import DefaultSkeleton from "../../../../../components/charts-skeletons/default.tsx";
import { useInnovation } from "../context.ts";
import Sujets from "../components/sujets/index.tsx";
import BrevetsProfil from "./brevets.tsx";
import StartupsProfil from "./startups.tsx";

export default function ProfilSection() {
  const {
    brevetsActif, brevetsMeta, brevetsMetaError,
    startupsActif, startupsMeta, startupsMetaError,
  } = useInnovation();
  if ((brevetsActif && !brevetsMeta && !brevetsMetaError) || (startupsActif && !startupsMeta && !startupsMetaError)) {
    return <DefaultSkeleton height="160px" label="Chargement des données d’innovation" />;
  }
  if (brevetsActif && startupsActif && brevetsMetaError && startupsMetaError) {
    return (
      <Alert
        description="Les données des brevets et des start-ups n’ont pas pu être chargées. Vérifiez que les collections sont publiées et activées."
        title="Erreur de chargement"
        variant="error"
      />
    );
  }

  return (
    <Sujets contenus={{
      ...(brevetsActif && {
        brevets: {
          bloc: brevetsMeta
            ? <BrevetsProfil />
            : <Alert description="Les métadonnées des brevets n’ont pas pu être chargées." title="Erreur de chargement" variant="error" />,
        },
      }),
      ...(startupsActif && {
        startups: {
          bloc: startupsMeta
            ? <StartupsProfil />
            : <Alert description="Les métadonnées des start-ups n’ont pas pu être chargées." title="Erreur de chargement" variant="error" />,
        },
      }),
    }} />
  );
}
