import { Alert, Select, SelectOption } from "@dataesr/dsfr-plus";
import { useEffect } from "react";

import DefaultSkeleton from "../../../../../components/charts-skeletons/default.tsx";
import { useStartupsProfil } from "../../../api/startups.ts";
import { useSetParams } from "../../../hooks/use-selection";
import { useInnovation } from "../context.ts";
import StartupsEvolutionChart from "../charts/startups-evolution/index.tsx";
import StartupsProfilCharts from "../charts/startups-profil/index.tsx";

function isOtherSector(libelle: string) {
  return ["autre", "autres"].includes(libelle.trim().toLocaleLowerCase("fr"));
}

export default function StartupsProfil() {
  const { entites, selection, startupsMeta, startupsMetaError } = useInnovation();
  const query = useStartupsProfil(selection);
  const setParams = useSetParams();
  const secteurs = (query.data?.secteurs_disponibles ?? []).filter(({ libelle }) => !isOtherSector(libelle));
  const secteurSelectionne = query.data?.secteur;

  useEffect(() => {
    if (selection.secteur && secteurSelectionne && isOtherSector(secteurSelectionne.libelle)) {
      setParams({ secteur: null });
    }
  }, [secteurSelectionne, selection.secteur, setParams]);

  if (startupsMetaError || !startupsMeta) {
    return <Alert description="Les métadonnées des start-ups n’ont pas pu être chargées." title="Erreur de chargement" variant="error" />;
  }
  if (query.isError) {
    return <Alert description="Le profil des start-ups n’a pas pu être chargé." title="Erreur de chargement" variant="error" />;
  }

  return (
    <>
      <p className="fr-text--sm fr-text-mention--grey">
        Les start-ups sont segmentées par secteur BPI ; le filtre de discipline ERC ne s’applique pas à ce bloc.
      </p>
      {query.isLoading && <DefaultSkeleton height="80px" label="Chargement des secteurs BPI" />}
      {query.data && (
        <div className="fr-mb-2w">
          <Select
            label="Secteur d’activité"
            onChange={(key) => setParams({ secteur: String(key) === "tous" ? null : String(key) })}
            value={selection.secteur ?? "tous"}
          >
            {[
              <SelectOption key="tous">Tous secteurs</SelectOption>,
              ...secteurs.map(({ code, libelle }) => <SelectOption key={code}>{libelle}</SelectOption>),
            ]}
          </Select>
        </div>
      )}
      <StartupsEvolutionChart entites={entites} meta={startupsMeta} selection={selection} />
      <StartupsProfilCharts entites={entites} selection={selection} />
    </>
  );
}
