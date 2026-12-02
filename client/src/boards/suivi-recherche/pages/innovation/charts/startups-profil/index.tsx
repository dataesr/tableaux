import { Alert } from "@dataesr/dsfr-plus";
import { useMemo } from "react";

import ChartWrapper from "../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default.tsx";
import type { Entite, Selection } from "../../../../api";
import { useStartupsProfil } from "../../../../api/startups.ts";
import ChartBusy from "../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../components/sources.tsx";
import { useRenderTransition } from "../../../../hooks/use-render-transition";
import { formatPart, getRepartitionOptions, getSecteursDeeptechOptions, renderRepartitionTable } from "./utils.tsx";

type Props = { entites: Entite[]; selection: Selection };

export default function StartupsProfilCharts({ entites, selection }: Props) {
  const query = useStartupsProfil(selection);
  const nom = selection.entiteId === "FR"
    ? "la France"
    : entites.find(({ entite_id }) => entite_id === selection.entiteId)?.nom ?? selection.entiteId;
  const entiteNom = selection.avecComposantes ? `${nom} (avec ses établissements composantes)` : nom;
  const demande = useMemo(
    () => (query.data ? { data: query.data, entiteNom } : null),
    [query.data, entiteNom],
  );
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(
    () => {
      if (!applied) return null;
      return applied.data.secteur
        ? getSecteursDeeptechOptions(applied.data.secteurs_deeptech)
        : getRepartitionOptions(applied.data.secteurs);
    },
    [applied],
  );

  if (query.isError) {
    return <Alert title="Erreur de chargement" variant="error"
      description="Le profil des start-ups n’a pas pu être chargé. Vérifiez la publication des agrégats actualisés." />;
  }
  if (query.isLoading || !applied || !options) return <DefaultSkeleton />;
  if (!applied.data.periode) {
    return <p>Aucune donnée de profil pour cette sélection.</p>;
  }

  const { data } = applied;
  const periode = `${applied.data.periode[0]}–${applied.data.periode[1]}`;
  const qualification = `Créations de ${periode} · ${applied.entiteNom}${data.secteur ? ` · ${data.secteur.libelle}` : ""}`;
  const dates = data.dates_bpi.length ? data.dates_bpi.join(", ") : "non renseigné";
  const commun = "SIREN distincts créés pendant la période ; une start-up peut être comptée pour plusieurs établissements. Le recensement est incomplet.";
  const bpi = `Classification BPI à la date d’observation ${dates}, et non à la date de création. Les catégories économiques ne sont pas des disciplines ERC ni une preuve de transfert ou d’impact.`;
  const sourcesBpi = getChartSources(data.sources);
  const distribution = data.secteur ? data.secteurs_deeptech : data.secteurs;
  const lecture = distribution.length
    ? `${distribution[0].libelle} : ${formatPart(distribution[0].part)}.`
    : null;

  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      {distribution.length ? (
        <ChartWrapper config={{
          id: "suivi-recherche-startups-secteurs",
          title: {
            fr: data.secteur
              ? `Répartition des start-ups par secteur deeptech et statut · secteur ${data.secteur.libelle} · ${qualification}`
              : `Répartition des start-ups par secteur économique · ${qualification}`,
            look: "h5",
          },
          comment: {
            fr: data.secteur
              ? <>{commun} {bpi} L’anneau répartit les créations du secteur économique sélectionné entre secteurs deeptech, non-deeptech et classifications non renseignées. Les parts sont calculées sur l’ensemble des créations de ce secteur.</>
              : <>{commun} {bpi} L’anneau montre la part de chaque secteur économique dans le total affiché. Les absences et conflits BPI sont distingués des secteurs renseignés. Les catégories regroupent les start-ups deeptech et non-deeptech.</>,
          },
          ...(lecture && { readingKey: { fr: <>{lecture}</> } }),
          sources: sourcesBpi,
        }} options={options}
        renderData={() => renderRepartitionTable(distribution, qualification, Boolean(data.secteur))}
      />
      ) : (
        <p>
          {data.secteur
            ? `Aucune création de start-up recensée dans le secteur ${data.secteur.libelle} pour cette sélection.`
            : "Aucune création recensée pour la répartition sectorielle sur cette période."}
        </p>
      )}
    </ChartBusy>
  );
}
