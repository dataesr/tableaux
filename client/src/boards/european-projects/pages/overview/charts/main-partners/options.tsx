import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { CreateChartOptions } from "../../../../components/chart-ep";
import { formatToMillionsLang } from "../../../../../../utils/format";
import i18n from "./i18n.json";

export default function getOptions(data, currentLang) {
  if (!data) return null;

  const newOptions: HighchartsInstance.Options = {
    chart: {
      height: data.list.length * 30 + 150,
    },
    xAxis: {
      type: "category",
    },
    yAxis: {
      min: 0,
      title: {
        text: undefined,
      },
      gridLineColor: "var(--background-default-grey-hover)",
      gridLineWidth: 0.5,
    },
    tooltip: {
      pointFormat: getI18nLabel(i18n, "totalFunding", currentLang) + ": <b>{point.label}</b>",
    },
    series: [
      {
        type: "bar",
        name: getI18nLabel(i18n, "series-name", currentLang),
        color: getCssColor("successful-project"),
        groupPadding: 0,
        data: data.list.map((item) => ({
          label: formatToMillionsLang(item.total_fund_eur, currentLang),
          name: item.acronym || item.name,
          y: item.total_fund_eur,
        })),
      },
    ],
    plotOptions: {
      series: {
        animation: false,
        borderWidth: 0,
        dataLabels: {
          enabled: true,
          formatter: function () {
            return formatToMillionsLang(this.y ?? 0, currentLang);
          },
        },
      },
      bar: {
        pointWidth: 25,
        borderWidth: 0,
        borderRadius: 0,
      },
    },
  };

  return CreateChartOptions("bar", newOptions);
}