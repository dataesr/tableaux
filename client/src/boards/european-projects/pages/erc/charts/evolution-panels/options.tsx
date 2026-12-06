import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { CreateChartOptions } from "../../../../components/chart-ep";
import type { ProcessedEvolutionPanelData } from "./utils";
import type { EvolutionMetric } from "../evolution-global/query";
import { formatRatio } from "../evolution-global/utils";
import { formatToPercentLang } from "../../../../../../utils/format";

interface OptionsParams {
  processedData: ProcessedEvolutionPanelData;
  chartType: "weight" | "successRate";
  metric: EvolutionMetric;
  currentLang: string;
}

export default function Options({ processedData, chartType, metric, currentLang }: OptionsParams): HighchartsInstance.Options | null {
  if (!processedData || processedData.years.length === 0) return null;

  const series = chartType === "weight" ? processedData.weightSeries : processedData.successRateSeries;
  const lang = currentLang === "en" ? "en" : "fr";

  const highchartsSeries: HighchartsInstance.SeriesOptionsType[] = series.map((s) => ({
    type: "line" as const,
    name: s.name,
    color: s.color,
    data: s.data.map((point) => point ? { y: point.value, custom: { ratio: formatRatio(point, metric, lang) } } : null),
    marker: {
      enabled: true,
      radius: 4,
    },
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
    connectNulls: false,
  }));

  const newOptions: HighchartsInstance.Options = {
    xAxis: {
      categories: processedData.years,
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
      pointFormat: '<span style="color:{series.color}">●</span> {series.name}: <b>{point.custom.ratio}</b><br/>',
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
        states: {
          hover: {
            lineWidth: 3,
          },
        },
      },
    },
    series: highchartsSeries,
  };

  return CreateChartOptions("line", newOptions);
}