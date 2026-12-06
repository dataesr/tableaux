import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { CreateChartOptions } from "../../../../components/chart-ep";
import type { EvolutionPanelDetailData, EvolutionPanelDetailItem } from "./query";
import type { EvolutionMetric, EvolutionRatio } from "../evolution-global/query";
import { formatRatio } from "../evolution-global/utils";
import { calculateRatio, metricFields } from "../evolution-indicator";
import { formatToPercentLang } from "../../../../../../utils/format";

// Fonction de tri naturel pour les panel_id (ex: PE1, PE2, PE10 au lieu de PE1, PE10, PE2)
function naturalSortPanelId(a: string, b: string): number {
  const regex = /^([A-Z]+)(\d+)$/;
  const matchA = a.match(regex);
  const matchB = b.match(regex);

  if (matchA && matchB) {
    const prefixCompare = matchA[1].localeCompare(matchB[1]);
    if (prefixCompare !== 0) return prefixCompare;
    return parseInt(matchA[2], 10) - parseInt(matchB[2], 10);
  }
  return a.localeCompare(b);
}

export function processPanelDetailData(data: EvolutionPanelDetailData, domain: string, metric: EvolutionMetric) {

  // Filtrer par domaine sélectionné
  const countrySuccessful = data.country.successful.filter((item) => item.domaine_scientifique === domain);
  const countryEvaluated = data.country.evaluated.filter((item) => item.domaine_scientifique === domain);
  const totalSuccessful = data.total.successful.filter((item) => item.domaine_scientifique === domain);

  // Récupérer toutes les années uniques triées
  const yearsSet = new Set<string>();
  [...countrySuccessful, ...countryEvaluated, ...totalSuccessful].forEach((item) => {
    yearsSet.add(item.call_year);
  });
  const years = Array.from(yearsSet).sort();

  // Récupérer tous les panels uniques triés
  const panelsSet = new Set<string>();
  [...countrySuccessful, ...countryEvaluated].forEach((item) => {
    panelsSet.add(item.panel_id);
  });
  const panels = Array.from(panelsSet).sort(naturalSortPanelId);

  // Créer une map panel_id -> panel_name
  const panelNamesMap = new Map<string, string>();
  [...countrySuccessful, ...countryEvaluated].forEach((item) => {
    if (!panelNamesMap.has(item.panel_id) && item.panel_name) {
      panelNamesMap.set(item.panel_id, item.panel_name);
    }
  });

  // Créer des maps pour accès rapide
  const createDataMap = (items: EvolutionPanelDetailItem[]) => {
    const map = new Map<string, EvolutionPanelDetailItem>();
    items.forEach((item) => {
      map.set(`${item.call_year}-${item.panel_id}`, item);
    });
    return map;
  };

  const countrySuccessfulMap = createDataMap(countrySuccessful);
  const countryEvaluatedMap = createDataMap(countryEvaluated);
  const totalSuccessfulMap = createDataMap(totalSuccessful);

  // Créer les séries
  const mapSeries = (chartType: "weight" | "successRate") => panels.map((panelId) => {
    const seriesData = years.map((year) => {
      const key = `${year}-${panelId}`;
      const numerator = countrySuccessfulMap.get(key);
      const denominator = chartType === "weight" ? totalSuccessfulMap.get(key) : countryEvaluatedMap.get(key);
      return calculateRatio(numerator?.[metricFields[metric]], denominator?.[metricFields[metric]]);
    });
    return {
      name: panelNamesMap.get(panelId) || panelId,
      data: seriesData,
    };
  })
    // Retirer les panels sans aucune valeur pour le pays
    .filter((serie) => serie.data.some((point) => point));
  return { years, weightSeries: mapSeries("weight"), successRateSeries: mapSeries("successRate") };
}

interface OptionsEvolutionProps {
  years: string[];
  series: { name: string; data: (EvolutionRatio | null)[] }[];
  metric: EvolutionMetric;
  currentLang: string;
}

export default function OptionsEvolution({ years, series, metric, currentLang }: OptionsEvolutionProps): HighchartsInstance.Options | null {
  if (years.length === 0 || series.length === 0) return null;
  const lang = currentLang === "en" ? "en" : "fr";

  const newOptions: HighchartsInstance.Options = {
    xAxis: {
      categories: years,
      title: {
        text: "",
      },
      labels: {
        style: {
          fontSize: "12px",
        },
      },
    },
    yAxis: {
      title: {
        text: "",
      },
      labels: {
        formatter: function () {
          return formatToPercentLang(Number(this.value), lang);
        },
        style: {
          fontSize: "12px",
        },
      },
      min: 0,
      gridLineWidth: 0.5,
      gridLineColor: "#e0e0e0",
    },
    tooltip: {
      shared: true,
      useHTML: true,
      headerFormat: "<b>{point.key}</b><br/>",
      pointFormat: '<span style="color:{series.color}">\u25CF</span> {series.name}: <b>{point.custom.ratio}</b><br/>',
    },
    legend: {
      enabled: true,
      layout: "horizontal",
      align: "center",
      verticalAlign: "bottom",
      itemStyle: {
        fontSize: "11px",
      },
    },
    plotOptions: {
      line: {
        lineWidth: 2,
        dataLabels: {
          enabled: true,
          formatter: function () {
            return formatToPercentLang(this.y ?? 0, lang);
          },
          style: {
            fontSize: "10px",
            fontWeight: "normal",
          },
          y: -8,
        },
        marker: {
          enabled: true,
          radius: 3,
        },
        states: {
          hover: {
            lineWidth: 3,
          },
        },
      },
    },
    series: series.map((s) => ({
      type: "line" as const,
      name: s.name,
      data: s.data.map((point) => point ? { y: point.value, custom: { ratio: formatRatio(point, metric, lang) } } : null),
      connectNulls: false,
    })),
  };

  return CreateChartOptions("line", newOptions);
}