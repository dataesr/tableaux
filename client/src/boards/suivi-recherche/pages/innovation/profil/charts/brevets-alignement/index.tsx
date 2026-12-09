import { Alert } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useMemo } from "react";

import { createChartOptions } from "../../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../../utils/colors";
import type { BrevetsAlignement } from "../../../../../api/brevets.ts";
import { useBrevetsAlignement } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../../components/sources.tsx";
import TableauDonnees from "../../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre, formatPart } from "../../../../../utils";
import { useInnovation } from "../../../context.ts";

type Point = BrevetsAlignement["points"][number];
const formatIndice = (value: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value);

function detail(indice: Point["scientifique"], unite: string) {
  return `${formatIndice(indice.valeur)} : ${formatPart(indice.part.valeur)} (${formatNombre(indice.part.numerateur)} / ${formatNombre(indice.part.denominateur)} ${unite}) / ${formatPart(indice.reference.valeur)} en France (${formatNombre(indice.reference.numerateur)} / ${formatNombre(indice.reference.denominateur)} ${unite})`;
}

function getOptions(points: Point[]): HighchartsInstance.Options {
  return createChartOptions("scatter", {
    chart: { height: 430 },
    xAxis: { min: 0, title: { text: "Spécialisation scientifique relative à la France" }, plotLines: [{ value: 1, color: getCssColor("sr-brevets-science"), width: 1 }] },
    yAxis: { min: 0, title: { text: "Spécialisation technologique relative à la France" }, plotLines: [{ value: 1, color: getCssColor("sr-brevets-science"), width: 1 }] },
    tooltip: {
      formatter: function () {
        const point = points.find(({ panel }) => panel === this.name);
        if (!point) return false;
        return `<b>${point.panel}</b><br/>Science : ${detail(point.scientifique, "publications")}<br/>Technologie : ${detail(point.technologique, "familles classées")}${point.fiable ? "" : "<br/>Peu fiable"}`;
      },
    },
    series: [{
      type: "scatter",
      name: "Panels ERC candidats",
      color: getCssColor("sr-brevets-science"),
      data: points.map((point) => ({
        name: point.panel,
        x: point.scientifique.valeur,
        y: point.technologique.valeur,
      })),
      dataLabels: { enabled: true, format: "{point.name}" },
    }],
  });
}

export default function BrevetsAlignementChart() {
  const { entiteNom, selection } = useInnovation();
  const query = useBrevetsAlignement(selection);
  const demande = useMemo(() => query.data ? { data: query.data, entiteNom } : null, [query.data, entiteNom]);
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(() => applied ? getOptions(applied.data.points) : null, [applied]);

  if (query.isError) {
    return <Alert title="Données indisponibles" variant="error"
      description="Le chargement des spécialisations a échoué. Vérifiez la publication des agrégats d’alignement et des références technologiques." />;
  }
  if (query.isLoading || !applied || !options) return <DefaultSkeleton label="Chargement des spécialisations" />;
  const { data } = applied;
  const titre = `Spécialisations scientifiques et technologiques · ${applied.entiteNom} · ${data.annee}${data.provisoire ? " (provisoire)" : ""}`;
  const premier = data.points[0];
  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      {!premier ? <p role="status">Aucune spécialisation comparable pour la dernière année de la période sélectionnée.</p> : (
        <ChartWrapper config={{
          id: "suivi-recherche-brevets-alignement",
          title: { fr: titre, size: "h3", look: "h5" },
          comment: { fr: <>Chaque indice rapporte la part du panel dans l’entité à sa part en France. Le seuil 1 indique une part identique à la référence française, non mondiale. Les panels technologiques sont des rapprochements candidats non additifs ; les publications et les familles ont des périmètres différents. Les écarts ne démontrent pas un transfert. La dernière année sélectionnée est utilisée. Les points sont peu fiables lorsque le portefeuille de l’entité compte moins de 20 publications ou familles classées.</> },
          readingKey: { fr: <>{premier.panel} : indice scientifique {detail(premier.scientifique, "publications")} ; indice technologique {detail(premier.technologique, "familles classées")}{premier.fiable ? "" : " — peu fiable"}.</> },
          sources: getChartSources(data.sources),
        }} options={options} renderData={() => (
          <TableauDonnees caption={titre}>
            <thead><tr><th scope="col">Panel candidat</th><th scope="col">Indice scientifique et effectifs</th><th scope="col">Indice technologique et effectifs</th><th scope="col">Fiabilité</th></tr></thead>
            <tbody>{data.points.map((point) => (
              <tr key={point.panel}>
                <th scope="row">{point.panel}</th>
                <td>{detail(point.scientifique, "publications")}</td>
                <td>{detail(point.technologique, "familles classées")}</td>
                <td>{point.fiable ? "Fiable" : "Peu fiable"}</td>
              </tr>
            ))}</tbody>
          </TableauDonnees>
        )} />
      )}
    </ChartBusy>
  );
}
