import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { createChartOptions as createChartOptionsCommun } from "../../../components/chart-wrapper/default-options.ts";

// Surcharge, pour suivi-recherche, de createChartOptions (components/chart-wrapper/default-options.ts).
// Quand les axes sont passés en tableau (graphique à deux axes des ordonnées), la version commune applique le thème à
// chacun, puis son deepMerge final concatène ce tableau avec celui des options : chaque axe est déclaré deux fois et
// son titre s'affiche deux fois. Le thème commun est gardé ; seules les copies, ajoutées en fin de tableau, sont retirées.
export function createChartOptions(
  type: NonNullable<HighchartsInstance.Options["chart"]>["type"],
  options: NonNullable<HighchartsInstance.Options>,
): HighchartsInstance.Options {
  const chartOptions = createChartOptionsCommun(type, options);
  return {
    ...chartOptions,
    xAxis: sansCopies(chartOptions.xAxis, options.xAxis),
    yAxis: sansCopies(chartOptions.yAxis, options.yAxis),
  };
}

// Les axes avec le thème d'abord, puis leurs copies : on en garde autant que les options en déclarent
function sansCopies<Axe>(axes: Axe | Axe[] | undefined, declares: Axe | Axe[] | undefined) {
  return Array.isArray(axes) && Array.isArray(declares) ? axes.slice(0, declares.length) : axes;
}
