import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { getCssColor } from "../../../../../../utils/colors";
import { formatNumberLang } from "../../../../../../utils/format";
import { getCountryNameWithArticle } from "../../../../utils/country-mapping";
import { fillPlaceholders } from "../../../../utils/levelsGet";
import topology from "../../../../../../assets/europe.topo.json";
import i18n from "./i18n.json";

type MapDataItem = {
  "iso-a3": string;
  value: number;
  name: string;
};

// Article en minuscule en milieu de phrase ("La France" → "la France", "The Netherlands" → "the Netherlands")
const articleMidSentence = (name: string) =>
  name.replace(/^(L'|La |Le |Les |The )/, (article) => article.toLowerCase());

export function getMapOptions(
  mapData: MapDataItem[],
  currentLang: "fr" | "en",
  countryCode: string,
): HighchartsInstance.Options {
  // Nom du pays sélectionné, en milieu de phrase ("la France")
  const countryName = articleMidSentence(
    getCountryNameWithArticle(countryCode, currentLang),
  );

  return {
    chart: {
      map: topology,
      height: "100%",
      borderWidth: 0,
      plotBorderWidth: 0,
    },
    xAxis: {
      visible: false,
    },
    yAxis: {
      visible: false,
    },
    mapView: {
      padding: 0,
    },
    colorAxis: {
      min: 0,
      minColor: "#e6f2ff",
      maxColor: getCssColor("collaboration-color"),
      labels: {
        style: {
          color: "var(--text-title-grey)",
        },
      },
    },
    legend: {
      enabled: true,
      layout: "horizontal",
      align: "center",
      verticalAlign: "bottom",
    },
    mapNavigation: {
      enabled: false,
    },
    accessibility: {
      point: {
        valueDescriptionFormat: "{xDescription}.",
      },
    },
    tooltip: {
      formatter: function () {
        const point = this as any;
        const value = point.value ?? 0;
        // Nom du pays partenaire, en milieu de phrase ("l'Allemagne") ; nom de la carte en secours
        const partnerName = articleMidSentence(
          getCountryNameWithArticle(point["iso-a3"], currentLang, point.name),
        );
        return fillPlaceholders(
          i18n[value > 1 ? "tooltip" : "tooltip-one"][currentLang],
          {
            value: `<b>${formatNumberLang(value, currentLang)}</b>`,
            country: countryName,
            partner: partnerName,
          },
        );
      },
    },
    series: [
      {
        type: "map",
        name: i18n["series-name"][currentLang],
        data: mapData,
        joinBy: "iso-a3",
        states: {
          hover: {
            color: "#000091",
          },
        },
        dataLabels: {
          enabled: false,
        },
      },
    ],
  };
}
