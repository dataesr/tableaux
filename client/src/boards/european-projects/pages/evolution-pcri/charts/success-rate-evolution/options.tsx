import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { CreateChartOptions } from "../../../../components/chart-ep";
import { formatToPercentLang } from "../../../../../../utils/format";
import { getI18nLabel } from "../../../../../../utils";
import { getColorByMetric, groupSuccessRate, formatMetricValue, METRIC_FIELDS, type SuccessRateMetric, type YearFrameworkData } from "./utils";
import type { EvolutionDataItem } from "./types";
import i18n from "./i18n.json";

// Style de trait et marqueur de chaque indicateur, en plus de la couleur
const METRIC_STYLES: Record<SuccessRateMetric, { dashStyle: HighchartsInstance.DashStyleValue; symbol: string }> = {
  projects: { dashStyle: "Solid", symbol: "circle" },
  funding: { dashStyle: "Dash", symbol: "square" },
  participants: { dashStyle: "Dot", symbol: "triangle" },
  coordinations: { dashStyle: "DashDot", symbol: "diamond" },
};

export default function Options(data: EvolutionDataItem[], currentLang: string = "fr") {
  if (!data || data.length === 0) return null;

  // formatMetricValue / formatToPercentLang attendent "fr" | "en"
  const lang = currentLang === "en" ? "en" : "fr";

  const metrics = Object.keys(METRIC_FIELDS) as SuccessRateMetric[];

  // Taux par indicateur et par année (sans FP6, pas de données evaluated)
  const dataByMetric = Object.fromEntries(metrics.map((m) => [m, groupSuccessRate(data, m)])) as Record<SuccessRateMetric, YearFrameworkData[]>;

  // Extraire les années uniques
  const years = [...new Set(dataByMetric.projects.map((d) => d.year))].sort();

  // Créer une série par indicateur
  const series = metrics
    .map((metric) => {
      const metricData = years.map((year) => {
        const item = dataByMetric[metric].find((d) => d.year === year);
        return item && item.evaluated > 0 ? item.successRate : null;
      });

      return {
        name: getI18nLabel(i18n, `metric-${metric}`, currentLang),
        type: "line" as const,
        data: metricData,
        color: getColorByMetric(metric),
        dashStyle: METRIC_STYLES[metric].dashStyle,
        marker: {
          enabled: true,
          radius: 4,
          symbol: METRIC_STYLES[metric].symbol,
        },
        custom: { metric },
      };
    })
    // Retirer les courbes sans aucune donnée
    .filter((serie) => serie.data.some((value) => value !== null));

  const newOptions: HighchartsInstance.Options = {
    chart: {
      type: "line",
      height: 500,
    },
    title: {
      text: undefined,
    },
    xAxis: {
      categories: years,
      title: {
        text: getI18nLabel(i18n, "x-axis-title", currentLang),
      },
    },
    yAxis: {
      min: 0,
      title: {
        text: getI18nLabel(i18n, "y-axis-title", currentLang),
      },
      labels: {
        formatter: function () {
          return formatToPercentLang(Number(this.value), lang);
        },
      },
    },
    legend: {
      enabled: true,
      align: "center",
      verticalAlign: "bottom",
    },
    tooltip: {
      shared: true,
      formatter: function () {
        let s = `<b>${getI18nLabel(i18n, "tooltip-year", currentLang)} ${this.key}</b><br/>`;

        this.points?.forEach((point) => {
          // Ne pas afficher les indicateurs sans taux cette année-là
          if (point.y === null || point.y === undefined) return;
          const year = years[point.index];
          const metric = point.series.userOptions.custom?.metric as SuccessRateMetric;
          const yearFrameworkData = dataByMetric[metric].find((d) => d.year === year);

          s += `<span style="color:${point.color}">●</span> ${point.series.name}: <b>${formatToPercentLang(point.y, lang)}</b><br/>`;
          if (yearFrameworkData) {
            s += `&nbsp;&nbsp;&nbsp;&nbsp;${getI18nLabel(i18n, "tooltip-successful", currentLang)}: ${formatMetricValue(yearFrameworkData.successful, metric, lang)} / ${getI18nLabel(
              i18n,
              "tooltip-evaluated",
              currentLang,
            )}: ${formatMetricValue(yearFrameworkData.evaluated, metric, lang)}<br/>`;
          }
        });

        return s;
      },
    },
    plotOptions: {
      line: {
        lineWidth: 2,
      },
    },
    series: series,
  };

  return CreateChartOptions("line", newOptions);
}