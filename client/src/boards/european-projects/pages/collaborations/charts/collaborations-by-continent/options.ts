import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { CreateChartOptions } from "../../../../components/chart-ep";
import { CONTINENT_COLORS } from "../../../../../../utils/continents";
import { formatToPercentLang } from "../../../../../../utils/format";

type ContinentData = {
  name: string;
  y: number;
  continentKey: string;
};

export function getDonutOptions(
  data: ContinentData[],
  title: string,
  currentLang: "fr" | "en",
) {
  const newOptions: HighchartsInstance.Options = {
    chart: {
      height: 300,
    },
    tooltip: {
      enabled: false,
      formatter: function () {
        const point = this as any;
        return `<b>${point.y}</b> (${formatToPercentLang(point.percentage, currentLang)})`;
      },
    },
    accessibility: {
      point: {
        valueSuffix: "%",
      },
    },
    plotOptions: {
      pie: {
        innerSize: "60%",
        allowPointSelect: true,
        cursor: "pointer",
        dataLabels: {
          enabled: true,
          formatter: function () {
            const point = this as any;
            return `<b>${point.name}</b> : ${formatToPercentLang(point.percentage, currentLang)}`;
          },
          style: {
            fontSize: "11px",
          },
        },
        showInLegend: false,
      },
    },
    series: [
      {
        type: "pie",
        name: title,
        data: data.map((item) => ({
          name: item.name,
          y: item.y,
          color:
            CONTINENT_COLORS[item.continentKey] || CONTINENT_COLORS["Autre"],
        })),
      },
    ],
  };

  return CreateChartOptions("pie", newOptions);
}
