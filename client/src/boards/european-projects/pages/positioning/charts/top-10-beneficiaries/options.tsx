import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { CreateChartOptions } from "../../../../components/chart-ep";
import i18n from "./i18n.json";

export default function getOptions(data, country_code, currentLang) {
  if (!data) return null;

  const label = (key: string) => getI18nLabel(i18n, key, currentLang);

  const newOptions: HighchartsInstance.Options = {
    xAxis: {
      type: "category",
    },
    yAxis: [
      {
        title: {
          text: label("total-funding-eur-axis"),
        },
      },
      {
        title: {
          text: label("cumulative-weight-axis"),
        },
        opposite: true,
      },
    ],
    plotOptions: {
      column: {
        groupPadding: 0.2,
        pointPadding: 0.1,
        borderWidth: 0,
        shadow: false,
      },
    },
    series: [
      {
        name: label("total-funding-eur"),
        type: "column",
        color: getCssColor("successful-project"),
        data: data.map((item) => ({
          name: item[`name_${currentLang}`],
          y: item.total_fund_eur,
          color: item.id == country_code ? getCssColor("selected-country") : getCssColor("successful-project"),
        })),
        tooltip: {
          pointFormatter: function (this: HighchartsInstance.Point) {
            return `${label("total-funding")} : <b>${formatToMillionsLang(this.y ?? 0, currentLang, 1)}</b>`;
          },
        },
      },
      {
        name: label("weight-of-funding"),
        type: "spline",
        color: getCssColor("cumulative-weight"),
        data: data.map((item) => [item[`name_${currentLang}`], item.influence]),
        tooltip: {
          pointFormatter: function (this: HighchartsInstance.Point) {
            return `${label("weight-of-funding")} : <b>${formatToPercentLang(this.y ?? 0, currentLang)}</b>`;
          },
        },
        yAxis: 1,
        lineWidth: 0,
        states: {
          hover: {
            lineWidthPlus: 0,
          },
        },
      },
    ],
  };

  return CreateChartOptions("empty", newOptions);
}
