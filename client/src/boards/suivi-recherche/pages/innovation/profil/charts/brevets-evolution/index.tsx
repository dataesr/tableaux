import { Alert } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useMemo } from "react";

import { createChartOptions } from "../../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../../utils/colors";
import type { BrevetsEvolution } from "../../../../../api/brevets.ts";
import { useBrevetsEvolution } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../../components/sources.tsx";
import TableauDonnees from "../../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre, formatPart } from "../../../../../utils";
import { useInnovation } from "../../../context.ts";

type Annee = BrevetsEvolution["annees"][number];

function formatYear({ annee, provisoire }: Annee) {
  return provisoire ? `${annee} (provisoire)` : String(annee);
}

function getOptions(data: Annee[]) {
  const options: HighchartsInstance.Options = {
    chart: { height: 380 },
    xAxis: { categories: data.map(formatYear), title: { text: "Année de dépôt" } },
    yAxis: {
      min: 0,
      title: { text: "Familles de brevets" },
    },
    tooltip: {
      formatter: function () {
        const row = data.find((item) => formatYear(item) === String(this.key));
        if (!row) return false;
        return `<b>${formatYear(row)}</b><br/>${this.series.name} : <b>${formatNombre(Number(this.y ?? 0))}</b><br/>Taux de lien scientifique : ${row.taux_science ? formatPart(row.taux_science.valeur) : "—"} (${formatNombre(row.taux_science?.numerateur ?? 0)} familles avec lien / ${formatNombre(row.taux_science?.denominateur ?? 0)} familles)`;
      },
    },
    series: [
      {
        type: "line",
        name: "Familles de brevets",
        color: getCssColor("sr-brevets-sans-science"),
        data: data.map(({ nb_familles }) => nb_familles),
      },
      {
        type: "line",
        name: "Familles avec lien scientifique",
        color: getCssColor("sr-brevets-science"),
        data: data.map(({ nb_familles_avec_science }) => nb_familles_avec_science),
      },
    ],
  };
  return createChartOptions("line", options);
}

function renderTable(data: Annee[], caption: string) {
  return (
    <TableauDonnees caption={caption}>
      <thead>
        <tr>
          <th scope="col">Année de dépôt</th>
          <th scope="col">Familles de brevets</th>
          <th scope="col">Familles avec lien scientifique</th>
          <th scope="col">Taux de lien scientifique</th>
        </tr>
      </thead>
      <tbody>
        {data.map((row) => (
          <tr key={row.annee}>
            <th scope="row">{formatYear(row)}</th>
            <td>{row.nb_familles === null ? "—" : formatNombre(row.nb_familles)}</td>
            <td>{row.nb_familles_avec_science === null ? "—" : formatNombre(row.nb_familles_avec_science)}</td>
            <td>
              {row.taux_science
                ? `${formatPart(row.taux_science.valeur)} (${formatNombre(row.taux_science.numerateur)} / ${formatNombre(row.taux_science.denominateur)})`
                : "—"}
            </td>
          </tr>
        ))}
      </tbody>
    </TableauDonnees>
  );
}

export default function BrevetsEvolutionChart() {
  const { entiteNom, selection } = useInnovation();
  const query = useBrevetsEvolution(selection);
  const demande = useMemo(
    () => (query.data ? { data: query.data, entiteNom } : null),
    [entiteNom, query.data],
  );
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(
    () => (applied?.data.annees.length ? getOptions(applied.data.annees) : null),
    [applied],
  );

  if (query.isError) {
    return <Alert description="L’évolution annuelle des indicateurs de brevets n’a pas pu être chargée." title="Erreur de chargement" variant="error" />;
  }
  if (query.isLoading || !applied) return <DefaultSkeleton label="Chargement de l’évolution des brevets" />;
  if (!options || !applied.data.annees.length) return <p>Aucune donnée d’évolution pour cette sélection.</p>;
  if (applied.data.annees.every(({ nb_familles }) => nb_familles === null)) {
    return (
      <ChartBusy busy={query.isPlaceholderData || busy}>
        <p role="status">Aucune donnée d’évolution des brevets pour cette sélection.</p>
      </ChartBusy>
    );
  }

  const titre = `Familles de brevets et liens scientifiques · ${applied.entiteNom}`;
  const lecture = [...applied.data.annees.filter(({ nb_familles }) => nb_familles !== null)].pop();
  const readingKey = lecture
    ? `En ${lecture.annee}, ${applied.entiteNom} compte ${formatNombre(lecture.nb_familles ?? 0)} familles, dont ${formatNombre(lecture.nb_familles_avec_science ?? 0)} avec un lien scientifique.`
    : null;

  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      <ChartWrapper
        config={{
          id: "suivi-recherche-innovation-brevets-evolution",
          title: { fr: titre, look: "h5" },
          comment: {
            fr: <>Les familles sont comptées selon l’année minimale de dépôt observée ; les familles avec lien ont au moins un DOI associé dans l’export scanR. Les familles et les établissements ne sont pas additifs. Les années provisoires sont signalées dans l’axe.</>,
          },
          ...(readingKey && { readingKey: { fr: <>{readingKey}</> } }),
          sources: getChartSources(applied.data.sources),
        }}
        options={options}
        renderData={() => renderTable(applied.data.annees, titre)}
      />
    </ChartBusy>
  );
}
