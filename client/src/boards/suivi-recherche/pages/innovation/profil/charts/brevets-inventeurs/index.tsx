import { Alert } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import "highcharts/es-modules/masters/modules/heatmap.src.js";
import { useMemo } from "react";

import { createChartOptions } from "../../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../../utils/colors";
import type { BrevetsInventeurs } from "../../../../../api/brevets.ts";
import { useBrevetsInventeurs } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../../components/sources.tsx";
import TableauDonnees from "../../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre } from "../../../../../utils";
import { useInnovation } from "../../../context.ts";

function getOptions(data: BrevetsInventeurs): HighchartsInstance.Options {
  return createChartOptions("heatmap", {
    chart: { height: Math.max(380, data.deposants.length * 38) },
    xAxis: { categories: data.inventeurs, title: { text: "Pays des inventeurs" } },
    yAxis: { categories: data.deposants, title: { text: "Pays des déposants" } },
    colorAxis: { min: 0, minColor: "var(--background-contrast-grey)", maxColor: getCssColor("sr-brevets-science") },
    tooltip: {
      formatter: function () {
        const row = data.points.find((point) => point.x === this.x && point.y === this.y);
        return row ? `<b>Inventeur : ${row.inventeur} ; déposant : ${row.deposant}</b><br/>${formatNombre(row.nombre)} familles` : false;
      },
    },
    series: [{
      type: "heatmap",
      name: "Familles de brevets",
      data: data.points.map(({ x, y, nombre }) => [x, y, nombre]),
    }],
  });
}

export default function BrevetsInventeursChart() {
  const { entiteNom, selection } = useInnovation();
  const query = useBrevetsInventeurs(selection);
  const demande = useMemo(() => query.data ? { data: query.data, entiteNom } : null, [query.data, entiteNom]);
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(() => applied ? getOptions(applied.data) : null, [applied]);

  if (query.isError) {
    return <Alert title="Données indisponibles" variant="error"
      description="Les pays des inventeurs et déposants n’ont pas pu être chargés. Vérifiez la publication et l’activation des agrégats." />;
  }
  if (query.isLoading || !applied || !options) return <DefaultSkeleton label="Chargement des pays des inventeurs et déposants" />;
  const { data } = applied;
  const titre = `Pays des inventeurs et des déposants · ${applied.entiteNom}${data.periode ? ` · ${data.periode[0]}–${data.periode[1]}` : ""}`;
  const premier = data.points[0];
  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      {!premier ? <p role="status">Aucune paire de pays disponible pour cette sélection.</p> : (
        <ChartWrapper config={{
          id: "suivi-recherche-brevets-inventeurs",
          title: { fr: titre, size: "h3", look: "h5" },
          comment: { fr: <>Les 20 paires inventeur–déposant les plus fréquentes sont affichées ; une case absente ne signifie pas zéro. Une famille peut figurer dans plusieurs paires et panels : les nombres ne sont pas additifs. Il s’agit du pays déclaré du déposant, non d’une preuve de propriété ou de captation économique. Le corpus scanR est centré sur les familles françaises.</> },
          readingKey: { fr: <>{formatNombre(premier.nombre)} familles associent un inventeur de {premier.inventeur} et un déposant de {premier.deposant}.</> },
          sources: getChartSources(data.sources),
        }} options={options} renderData={() => (
          <TableauDonnees caption={titre}>
            <thead><tr><th scope="col">Pays inventeur</th><th scope="col">Pays déposant</th><th scope="col">Familles de brevets</th></tr></thead>
            <tbody>{data.points.map((row) => (
              <tr key={`${row.inventeur}-${row.deposant}`}><th scope="row">{row.inventeur}</th><td>{row.deposant}</td><td>{formatNombre(row.nombre)}</td></tr>
            ))}</tbody>
          </TableauDonnees>
        )} />
      )}
    </ChartBusy>
  );
}
