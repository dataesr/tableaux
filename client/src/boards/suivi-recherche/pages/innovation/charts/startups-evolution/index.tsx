import { Alert } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useMemo } from "react";

import { createChartOptions } from "../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../utils/colors";
import type { Entite, Selection } from "../../../../api";
import { useStartupsEvolution } from "../../../../api/startups.ts";
import type { StartupsEvolution, StartupsMeta } from "../../../../api/startups.ts";
import ChartBusy from "../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../components/sources.tsx";
import TableauDonnees from "../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../hooks/use-render-transition";
import { formatNombre } from "../../../../utils";

type Props = {
  entites: Entite[];
  meta: StartupsMeta;
  selection: Selection;
};

type Annee = StartupsEvolution["annees"][number];

function libelleAnnee(annee: Pick<Annee, "annee" | "provisoire">) {
  return annee.provisoire ? `${annee.annee} (provisoire)` : String(annee.annee);
}

function getOptions(annees: Annee[]) {
  const options: HighchartsInstance.Options = {
    chart: { height: 400 },
    xAxis: {
      categories: annees.map(libelleAnnee),
      title: { text: "Année de création" },
    },
    yAxis: {
      min: 0,
      allowDecimals: false,
      title: { text: "Start-ups créées (SIREN distincts)" },
    },
    plotOptions: { column: { stacking: "normal" } },
    tooltip: {
      formatter: function () {
        return `<b>${this.key}</b><br/>${this.series.name} : <b>${formatNombre(Number(this.y ?? 0))}</b><br/>Total : <b>${formatNombre(Number(this.total ?? 0))}</b>`;
      },
    },
    series: [
      {
        type: "column",
        name: "Deeptech",
        color: getCssColor("sr-startups-deeptech"),
        data: annees.map(({ nb_startups_deeptech }) => nb_startups_deeptech),
      },
      {
        type: "column",
        name: "Non deeptech",
        color: getCssColor("sr-startups-non-deeptech"),
        data: annees.map(({ nb_startups_non_deeptech }) => nb_startups_non_deeptech),
      },
      {
        type: "column",
        name: "Classification deeptech non renseignée",
        color: getCssColor("sr-startups-deeptech-inconnue"),
        data: annees.map(({ nb_startups_deeptech_inconnue }) => nb_startups_deeptech_inconnue),
      },
    ],
  };
  return createChartOptions("column", options);
}

function getLecture(annees: Annee[], entiteNom: string) {
  const completes = annees.filter(({ provisoire, nb_startups }) => !provisoire && nb_startups !== null);
  const annee = completes[completes.length - 1] ?? annees[annees.length - 1];
  if (!annee || annee.nb_startups === null) return null;
  return `En ${annee.annee}, ${entiteNom} compte ${formatNombre(annee.nb_startups)} start-up(s) créées, dont ${formatNombre(annee.nb_startups_deeptech ?? 0)} deeptech, ${formatNombre(annee.nb_startups_non_deeptech ?? 0)} non-deeptech et ${formatNombre(annee.nb_startups_deeptech_inconnue ?? 0)} au statut deeptech non renseigné.`;
}

function renderTable(annees: Annee[], caption: string) {
  return (
    <TableauDonnees caption={caption}>
      <thead>
        <tr>
          <th scope="col">Année de création</th>
          <th scope="col">Total (SIREN distincts)</th>
          <th scope="col">Deeptech</th>
          <th scope="col">Non deeptech</th>
          <th scope="col">Classification deeptech non renseignée</th>
        </tr>
      </thead>
      <tbody>
        {annees.map(({
          annee, nb_startups, nb_startups_deeptech, nb_startups_non_deeptech,
          nb_startups_deeptech_inconnue, provisoire,
        }) => (
          <tr key={annee}>
            <th scope="row">{libelleAnnee({ annee, provisoire })}</th>
            <td>{nb_startups === null ? "—" : formatNombre(nb_startups)}</td>
            <td>{nb_startups_deeptech === null ? "—" : formatNombre(nb_startups_deeptech)}</td>
            <td>{nb_startups_non_deeptech === null ? "—" : formatNombre(nb_startups_non_deeptech)}</td>
            <td>{nb_startups_deeptech_inconnue === null ? "—" : formatNombre(nb_startups_deeptech_inconnue)}</td>
          </tr>
        ))}
      </tbody>
    </TableauDonnees>
  );
}

export default function StartupsEvolutionChart({ entites, meta, selection }: Props) {
  const query = useStartupsEvolution(selection);
  const nom = selection.entiteId === "FR"
    ? "la France"
    : entites.find(({ entite_id: id }) => id === selection.entiteId)?.nom ?? selection.entiteId;
  const entiteNom = selection.avecComposantes ? `${nom} (avec ses établissements composantes)` : nom;
  const panel = selection.disciplineCode ? `panel candidat ${selection.disciplineCode}`
    : selection.domaineCode ? `domaine ${selection.domaineCode}` : null;
  const demande = useMemo(
    () => (query.data ? { data: query.data, entiteNom, meta, panel } : null),
    [entiteNom, meta, panel, query.data],
  );
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(
    () => (applied?.data.annees.length ? getOptions(applied.data.annees) : null),
    [applied],
  );

  if (query.isError) {
    return (
      <Alert
        description="L’évolution annuelle des créations de start-ups n’a pas pu être chargée."
        title="Erreur de chargement"
        variant="error"
      />
    );
  }
  if (query.isLoading || !applied) return <DefaultSkeleton />;
  if (!applied.data.annees.length || !options) {
    return (
      <ChartBusy busy={query.isPlaceholderData || busy}>
        <p className="fr-text--sm" role="status">Aucune donnée de création pour cette sélection.</p>
      </ChartBusy>
    );
  }
  if (applied.data.annees.every(({ nb_startups }) => nb_startups === null)) {
    return (
      <ChartBusy busy={query.isPlaceholderData || busy}>
        <p role="status">Aucune donnée de création de start-ups pour cette sélection.</p>
      </ChartBusy>
    );
  }

  const titre = `Créations de start-ups par année · ${applied.entiteNom}${applied.panel ? ` · ${applied.panel}` : ""}`;
  const lecture = getLecture(applied.data.annees, applied.entiteNom);
  const controles = applied.meta.controles;
  const anneesProvisoires = applied.data.annees.filter(({ provisoire }) => provisoire).map(({ annee }) => annee);
  const datesBpi = applied.data.sources.find(({ libelle }) => libelle.startsWith("Bpifrance"))?.date;

  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      <ChartWrapper
        config={{
          id: "suivi-recherche-innovation-startups-evolution",
          title: { fr: titre, look: "h5" as const },
          comment: {
            fr: (
              <>
                {"Nombre de SIREN distincts par année de création, ventilé selon la classification deeptech de Bpifrance. Les statuts non renseignés restent séparés des non-deeptech. Cette classification est observée à la date "}
                {datesBpi ?? "non renseignée"}
                {", et non à la date de création. France : chaque SIREN valide compte une fois, même sans structure liée exploitable. Pour un établissement, un SIREN est compté une fois si au moins un SIRET lié se résout vers un ROR unique ; une start-up peut être comptée pour plusieurs établissements. "}
                {"Les panels ERC candidats sont déduits des classifications BPI : ce rapprochement exploratoire ne prouve pas une discipline de recherche et les panels se recoupent. "}
                {controles.nb_sirets_ambigus}{" "}
                {" SIRET sont ambigus et "}
                {controles.nb_sirets_non_resolus}{" "}
                {" ne sont pas résolus parmi "}
                {controles.nb_sirets_distincts}{" "}
                {" SIRET distincts. Le recensement est incomplet : un zéro observé n’établit pas l’absence de création. "}
                {applied.meta.date_observation && `État de la source au ${applied.meta.date_observation}. `}
                {anneesProvisoires.length > 0 && `${anneesProvisoires.join(", ")} : année provisoire.`}
              </>
            ),
          },
          ...(lecture && { readingKey: { fr: <>{lecture}</> } }),
          sources: getChartSources(applied.data.sources),
        }}
        options={options}
        renderData={() => renderTable(applied.data.annees, titre)}
      />
    </ChartBusy>
  );
}
