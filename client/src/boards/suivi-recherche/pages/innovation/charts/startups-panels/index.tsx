import { Alert } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useMemo } from "react";

import { createChartOptions } from "../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../utils/colors";
import type { StartupsPanels } from "../../../../api/startups.ts";
import { useStartupsPanels } from "../../../../api/startups.ts";
import ChartBusy from "../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../components/sources.tsx";
import TableauDonnees from "../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../hooks/use-render-transition";
import { formatNombre } from "../../../../utils";
import { useInnovation } from "../../context.ts";

type Panel = StartupsPanels["panels"][number];

function getOptions(panels: Panel[]): HighchartsInstance.Options {
  return createChartOptions("bar", {
    chart: { height: Math.max(380, panels.length * 28) },
    xAxis: { categories: panels.map(({ panel }) => panel), title: { text: "Panel ERC candidat" } },
    yAxis: { min: 0, title: { text: "Start-ups recensées" }, allowDecimals: false },
    tooltip: {
      formatter: function () {
        const row = panels.find(({ panel }) => panel === String(this.key));
        return row ? `<b>${row.panel}</b><br/>${formatNombre(row.nombre)} start-ups${row.provisoire ? " (provisoire)" : ""}` : false;
      },
    },
    series: [{
      type: "bar",
      name: "Start-ups recensées",
      color: getCssColor("sr-brevets-science"),
      data: panels.map(({ nombre }) => nombre),
    }],
  });
}

export default function StartupsPanelsChart() {
  const { entiteNom, selection } = useInnovation();
  const query = useStartupsPanels(selection);
  const demande = useMemo(() => query.data ? { data: query.data, entiteNom } : null, [query.data, entiteNom]);
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(() => applied ? getOptions(applied.data.panels) : null, [applied]);

  if (query.isError) {
    return <Alert title="Données indisponibles" variant="error"
      description="La ventilation des start-ups par panel candidat n’a pas pu être chargée. Vérifiez la publication et l’activation des agrégats." />;
  }
  if (query.isLoading || !applied || !options) return <DefaultSkeleton label="Chargement des panels candidats" />;
  const { data } = applied;
  const titre = `Start-ups par panel ERC candidat · ${applied.entiteNom}${data.periode ? ` · ${data.periode[0]}–${data.periode[1]}` : ""}`;
  const premier = data.panels[0];
  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      {!premier ? <p role="status">Aucune start-up associée à un panel candidat pour cette sélection.</p> : (
        <ChartWrapper config={{
          id: "suivi-recherche-startups-panels",
          title: { fr: titre, size: "h3", look: "h5" },
          comment: { fr: <>Les panels sont déduits des classifications BPI observées à la date du millésime : ce rapprochement exploratoire ne prouve pas une discipline de recherche. Une start-up peut figurer dans plusieurs panels et plusieurs établissements : ces effectifs ne sont pas additifs. Le recensement est incomplet ; les résultats provisoires sont signalés.</> },
          readingKey: { fr: <>{premier.panel} est associé à {formatNombre(premier.nombre)} start-ups recensées{premier.provisoire ? " (résultat provisoire)" : ""}.</> },
          sources: getChartSources(data.sources),
        }} options={options} renderData={() => (
          <TableauDonnees caption={titre}>
            <thead><tr><th scope="col">Panel candidat</th><th scope="col">Start-ups recensées</th><th scope="col">État</th></tr></thead>
            <tbody>{data.panels.map((row) => (
              <tr key={row.panel}><th scope="row">{row.panel}</th><td>{formatNombre(row.nombre)}</td><td>{row.provisoire ? "Provisoire" : "Disponible"}</td></tr>
            ))}</tbody>
          </TableauDonnees>
        )} />
      )}
    </ChartBusy>
  );
}
