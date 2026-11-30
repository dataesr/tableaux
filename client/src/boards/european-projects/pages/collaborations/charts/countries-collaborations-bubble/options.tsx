import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { CreateChartOptions } from "../../../../components/chart-ep";
import i18n from "./i18n.json";
import { getCssColor } from "../../../../../../utils/colors";

export default function Options(data, currentLang, nbToShow = 10) {
  if (!data) return null;

  function getI18nLabel(key) {
    return i18n[key][currentLang];
  }

  const newOptions: HighchartsInstance.Options = {
    chart: {
      borderWidth: 1,
      borderColor: "var(--border-default-grey)",
    },
    tooltip: {
      headerFormat: "",
      pointFormat: `<b>{point.name}</b><br/>{point.value} ${getI18nLabel("tooltip-common-projects")}`,
    },
    plotOptions: {
      packedbubble: {
        minSize: "30%",
        maxSize: "150%",
        marker: {
          fillOpacity: 1, // couleur pleine (0.5 par défaut)
        },
        layoutAlgorithm: {
          splitSeries: false,
          gravitationalConstant: 0.02,
        },
        dataLabels: {
          enabled: true,
          formatter: function () {
            const point = this as any; // le point lui-même (Highcharts ≥ 11)
            const radius = point.marker?.radius ?? 20;
            // ~ un tiers du rayon, entre 9 et 18 px
            const size = Math.max(9, Math.min(18, Math.round(radius / 5)));
            return `<span style="font-size: ${size}px">${point.name}</span>`;
          },
          style: {
            color: "var(--text-inverted-grey)",
            textOutline: "none",
            fontWeight: "normal",
          },
          filter: {
            property: "radius",
            operator: ">",
            value: 15, // pas de nom sous 15 px de rayon
          },
        },
      },
    },
    series: [
      {
        color: getCssColor("collaboration-color"),
        data: data.slice(0, nbToShow).map((item) => ({
          name: item[`country_name_${currentLang}`],
          value: item?.total_collaborations ?? 0,
        })),
        name: getI18nLabel("number-of-common-projects"),
        type: "packedbubble",
      },
    ],
  };

  return CreateChartOptions("packedbubble", newOptions);
}
