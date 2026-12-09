import { Alert } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useMemo } from "react";

import { createChartOptions } from "../../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../../utils/colors";
import type { BrevetsTechnologies } from "../../../../../api/brevets.ts";
import { useBrevetsTechnologies } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../../components/sources.tsx";
import TableauDonnees from "../../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre, formatPart } from "../../../../../utils";
import { useInnovation } from "../../../context.ts";

type Point = BrevetsTechnologies["points"][number];
const formatNumber = (value: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(value);

function indiceDetail(point: Point) {
  const { indice } = point;
  return `${formatNumber(indice.valeur)} : ${formatPart(indice.part.valeur)} (${formatNombre(indice.part.numerateur)} / ${formatNombre(indice.part.denominateur)} familles de l’entité) / ${formatPart(indice.reference.valeur)} (${formatNombre(indice.reference.numerateur)} / ${formatNombre(indice.reference.denominateur)} familles de l’export scanR)`;
}

function croissanceDetail(point: Point) {
  return `${formatNumber(point.croissance.valeur)} % (${formatNombre(point.croissance.arrivee)} / ${formatNombre(point.croissance.depart)} familles, moins 1)`;
}

function getOptions(points: Point[]): HighchartsInstance.Options {
  return createChartOptions("scatter", {
    chart: { height: 430 },
    xAxis: { min: 0, title: { text: "Spécialisation relative à l’export scanR" } },
    yAxis: { title: { text: "Évolution à cinq ans de l’export scanR (%)" } },
    tooltip: {
      formatter: function () {
        const row = points.find(({ cpc }) => cpc === this.name);
        return row ? `<b>${row.cpc}</b><br/>Spécialisation : ${indiceDetail(row)}<br/>Évolution : ${croissanceDetail(row)}<br/>${formatNombre(row.nombre)} familles de l’entité${row.fiable ? "" : "<br/>Peu fiable"}` : false;
      },
    },
    series: [{
      type: "scatter",
      name: "Sous-classes CPC",
      color: getCssColor("sr-brevets-science"),
      data: points.map((point) => ({ name: point.cpc, x: point.indice.valeur, y: point.croissance.valeur })),
      dataLabels: { enabled: true, format: "{point.name}" },
    }],
  });
}

export default function BrevetsTechnologiesChart() {
  const { entiteNom, selection } = useInnovation();
  const query = useBrevetsTechnologies(selection);
  const demande = useMemo(() => query.data ? { data: query.data, entiteNom } : null, [query.data, entiteNom]);
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(() => applied ? getOptions(applied.data.points) : null, [applied]);
  if (query.isError) {
    return <Alert title="Données indisponibles" variant="error"
      description="Les spécialisations technologiques n’ont pas pu être chargées. Vérifiez la publication et l’activation des agrégats." />;
  }
  if (query.isLoading || !applied || !options) return <DefaultSkeleton label="Chargement des technologies" />;
  const { data } = applied;
  const titre = `Spécialisation et dynamique technologiques · ${applied.entiteNom} · ${data.annee}`;
  const premier = data.points[0];
  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      {!premier ? <p role="status">Aucune sous-classe CPC ne dispose des effectifs nécessaires pour cette année et cinq ans auparavant.</p> : (
        <ChartWrapper config={{
          id: "suivi-recherche-brevets-technologies",
          title: { fr: titre, size: "h3", look: "h5" },
          comment: { fr: <>Les 20 sous-classes CPC les plus présentes dans l’entité sont affichées si les effectifs de référence existent aux deux dates. La spécialisation rapporte la part de la CPC dans le portefeuille de l’entité à sa part dans l’export scanR. L’évolution compare les familles de cette CPC dans le même export à cinq ans d’intervalle. Cet export n’est pas un portefeuille mondial ; croissance et spécialisation ne démontrent ni impact ni émergence. Les résultats sont provisoires.</> },
          readingKey: { fr: <>{premier.cpc} : spécialisation {indiceDetail(premier)} ; évolution {croissanceDetail(premier)}{premier.fiable ? "" : " — peu fiable"}.</> },
          sources: getChartSources(data.sources),
        }} options={options} renderData={() => (
          <TableauDonnees caption={titre}>
            <thead><tr><th scope="col">Sous-classe CPC</th><th scope="col">Spécialisation et effectifs</th><th scope="col">Évolution à cinq ans</th><th scope="col">Familles de l’entité</th><th scope="col">Fiabilité</th></tr></thead>
            <tbody>{data.points.map((point) => (
              <tr key={point.cpc}><th scope="row">{point.cpc}</th><td>{indiceDetail(point)}</td><td>{croissanceDetail(point)}</td><td>{formatNombre(point.nombre)}</td><td>{point.fiable ? "Fiable" : "Peu fiable"}</td></tr>
            ))}</tbody>
          </TableauDonnees>
        )} />
      )}
    </ChartBusy>
  );
}
