import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { CreateChartOptions } from "../../../../../components/chart-ep";
import { getI18nLabel } from "../../../../../../../utils";
import { getCssColor } from "../../../../../../../utils/colors";
import { formatToPercentLang } from "../../../../../../../utils/format";
import type { Lang } from "../../../../../utils/levelsGet";
import { getDisplayType, getLabel, getRankLabel, INDICATORS } from "./utils";
import i18nLocal from "./i18n.json";

export default function Options(data, currentLang: Lang, displayType: string = "total_fund_eur") {
  if (!data) return null;

  const { evaluated, successful, rankEvaluated, rankSuccessful } = INDICATORS[getDisplayType(displayType)];
  const colon = currentLang === "fr" ? " : " : ": ";
  const shareEvaluated = getLabel(displayType, "share-evaluated", currentLang);
  const shareSuccessful = getLabel(displayType, "share-successful", currentLang);

  const newOptions: HighchartsInstance.Options = {
    legend: {
      enabled: true,
      layout: "horizontal",
    },
    xAxis: {
      type: "category",
    },
    yAxis: [
      {
        min: 0,
        title: {
          text: getI18nLabel(i18nLocal, "yAxis", currentLang),
        },
      },
    ],
    plotOptions: {
      series: { dataLabels: { enabled: true } },
      column: {
        groupPadding: 0.2,
        pointPadding: 0.1,
        borderWidth: 0,
        shadow: false,
        borderRadius: 0,
      },
    },
    series: [
      {
        name: getLabel(displayType, "serie-evaluated", currentLang),
        type: "column",
        color: getCssColor("evaluated-project"),
        data: data.map((item) => ({
          name: item[`name_${currentLang}`],
          y: Number(item[`${evaluated}_ratio`] ?? 0),
          rankLabel: getRankLabel(item[rankEvaluated], currentLang),
        })),
        dataLabels: [
          {
            align: "right",
            format: "{point.rankLabel}",
          },
        ],
        tooltip: {
          pointFormatter: function () {
            return `${shareEvaluated}${colon}<b>${formatToPercentLang(this.y ?? 0, currentLang)}</b>`;
          },
        },
      },
      {
        name: getLabel(displayType, "serie-successful", currentLang),
        type: "column",
        color: getCssColor("successful-project"),
        data: data.map((item) => ({
          name: item[`name_${currentLang}`],
          y: Number(item[`${successful}_ratio`] ?? 0),
          rankLabel: getRankLabel(item[rankSuccessful], currentLang),
        })),
        dataLabels: [
          {
            align: "right",
            format: "{point.rankLabel}",
          },
        ],
        tooltip: {
          pointFormatter: function () {
            return `${shareSuccessful}${colon}<b>${formatToPercentLang(this.y ?? 0, currentLang)}</b>`;
          },
        },
      },
    ],
  };

  return CreateChartOptions("column", newOptions);
}
