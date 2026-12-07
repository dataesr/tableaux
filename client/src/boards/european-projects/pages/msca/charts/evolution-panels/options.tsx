import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { CreateChartOptions } from "../../../../components/chart-ep";
import { formatToPercentLang } from "../../../../../../utils/format";
import type { ProcessedEvolutionPanelData } from "./utils";

interface OptionsParams {
  processedData: ProcessedEvolutionPanelData;
  chartType: "weight" | "successRate";
  currentLang?: string;
}

export default function Options({ chartType, processedData, currentLang = "fr" }: OptionsParams): HighchartsInstance.Options | null {
  if (!processedData || processedData.years.length === 0) return null;

  const series = chartType === "weight" ? processedData.weightSeries : processedData.successRateSeries;
  const lang = currentLang === "en" ? "en" : "fr";

  const highchartsSeries: HighchartsInstance.SeriesOptionsType[] = series.map((s) => ({
    type: "line" as const,
    name: s.name,
    color: s.color,
    data: s.data,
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
    chart: {
      height: 400,
    },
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
      pointFormatter: function (): string {
        return `<span style="color:${this.series.color}">●</span> ${this.series.name} : <b>${formatToPercentLang(this.y ?? 0, lang)}</b><br/>`;
      },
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