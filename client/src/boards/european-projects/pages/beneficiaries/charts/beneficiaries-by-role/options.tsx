import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { getCssColor } from "../../../../../../utils/colors";
import { formatToMillionsLang } from "../../../../../../utils/format";
import { CreateChartOptions } from "../../../../components/chart-ep";
import i18n from "./i18n.json";
import { getParticipantName, sortByTotal } from "./utils";

// Couleur de texte (blanc ou quasi-noir) qui contraste le plus avec la couleur du segment
function getTextColorOn(hex: string) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt((hex || "#000000").trim().slice(i, i + 2), 16)));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.058 ? "#FFFFFF" : "#161616";
}

export default function getOptions(data, currentLang) {
  if (!data || !Array.isArray(data.data)) return null;

  function getI18nLabel(key) {
    return i18n[key][currentLang];
  }

  interface DataItem {
    acronym?: string;
    entity_name?: string;
    total_fund_eur_coordination: number;
    total_fund_eur_partner: number;
  }

  interface ChartSeriesData {
    type: "bar";
    name: string;
    data: object[];
    color: string;
    dataLabels?: object;
  }

  // Participants par financement total décroissant
  const sortedData: DataItem[] = sortByTotal(data.data);

  const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

  const coordinatorColor = getCssColor("coordinator-color");
  const partnerColor = getCssColor("partner-color");

  const newOptions: HighchartsInstance.Options = {
    chart: {
      height: sortedData.length * 30 + 150,
    },
    xAxis: {
      categories: sortedData.map((item) => getParticipantName(item)),
    },
    yAxis: {
      min: 0,
      title: {
        text: getI18nLabel("yAxis-title"),
      },
      // Empilement dans l'ordre des séries (coordinateur puis partenaire), comme la légende
      reversedStacks: false,
      gridLineColor: "var(--background-default-grey-hover)",
      gridLineWidth: 0.5,
    },
    // Ordre alphabétique : coordinateur, partenaire (idem en anglais)
    series: [
      {
        type: "bar",
        name: getI18nLabel("coordinator"),
        data: sortedData.map((item) => ({ label: formatToMillionsLang(item.total_fund_eur_coordination || 0, currentLang), y: item.total_fund_eur_coordination || 0 })),
        color: coordinatorColor,
        dataLabels: { style: { color: getTextColorOn(coordinatorColor) } },
      },
      {
        type: "bar",
        name: getI18nLabel("partner"),
        data: sortedData.map((item) => ({ label: formatToMillionsLang(item.total_fund_eur_partner || 0, currentLang), y: item.total_fund_eur_partner || 0 })),
        color: partnerColor,
        dataLabels: { style: { color: getTextColorOn(partnerColor) } },
      },
    ] as ChartSeriesData[],
    tooltip: {
      pointFormat: getI18nLabel("tooltip"),
    },
    plotOptions: {
      series: {
        stacking: "normal",
        // Liseré couleur de fond entre les deux segments
        borderWidth: 1,
        borderColor: "var(--background-default-grey)",
        dataLabels: {
          enabled: true,
          style: { textOutline: "none", fontWeight: "normal" },
          formatter: function () {
            if (!this.y) return null;
            return formatToMillionsLang(this.y ?? 0, currentLang);
          },
        },
      },
      bar: {
        pointWidth: 25,
        borderRadius: 0,
      },
    },
    legend: {
      enabled: true,
      labelFormatter: function () {
        return capitalize(this.name);
      },
    },
  };

  return CreateChartOptions("bar", newOptions);
}