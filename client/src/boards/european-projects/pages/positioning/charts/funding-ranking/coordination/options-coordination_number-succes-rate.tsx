import type Highcharts from "highcharts/es-modules/masters/highcharts.src.js";

import { getResponsiveChartHeight } from "../../../../../../../utils";
import { getCssColor } from "../../../../../../../utils/colors";
import { formatToPercentLang } from "../../../../../../../utils/format";
import { CreateChartOptions } from "../../../../../components/chart-ep";
import { getI18nLabel } from "../../../../../../../utils";
import i18n from "./i18n.json";

interface DataItem {
  name: string;
  ratio_coordination_number: number;
}

export default function optionCoordinationNumberSuccessRate(data: DataItem[], currentLang): Highcharts.Options | null {
  if (!data) return null;

  // average ratio
  const total = data.reduce((acc, el) => acc + el.ratio_coordination_number, 0);
  const average = total / data.length;

  const label = (key: string) => getI18nLabel(i18n, key, currentLang);

  const newOptions: Highcharts.Options = {
    chart: {
      height: getResponsiveChartHeight(data.length),
    },
    xAxis: {
      visible: false,
    },
    yAxis: {
      plotLines: [
        {
          color: getCssColor("cumulative-success-rate-color"),
          width: 4,
          value: average,
          zIndex: 4,
          dashStyle: "Dot",
        },
      ],
      min: 0,
      title: {
        text: undefined,
      },
    },
    tooltip: {
      formatter: function (this: any) {
        return `<b>${this.point.name}</b><br/>${label("configChart2b-title")} : <b>${formatToPercentLang(this.point.y, currentLang)}</b><br/><br/>${label("average-success-rate")} : <b>${formatToPercentLang(average, currentLang)}</b>`;
      },
    },
    plotOptions: {
      series: { dataLabels: { enabled: true } },
      bar: {
        groupPadding: 0.2,
        pointPadding: 0.1,
        borderWidth: 0,
        shadow: false,
        borderRadius: 0,
      },
    },
    series: [
      {
        type: "bar",
        name: `${label("configChart2b-title")} (%)`,
        color: getCssColor("success-rate"),
        data: data.map((item) => ({
          name: item[`name_${currentLang}`],
          y: item.ratio_coordination_number,
        })),
        dataLabels: [
          {
            align: "right",
            format: "{point.name}",
          },
        ],
      } as Highcharts.SeriesBarOptions,
    ],
  };
  return CreateChartOptions("bar", newOptions);
}