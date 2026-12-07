import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { CreateChartOptions } from "../../../../components/chart-ep";
import i18n from "./i18n.json";

const TYPE_CODES = ["REC", "HES", "PUB", "PRC", "OTH"];

// En dessous de cette part du total, la barre est trop courte : l'étiquette passe à l'extérieur
const MIN_SHARE_INSIDE = 8;

// Couleur de texte (blanc ou quasi-noir) qui contraste le plus avec la couleur de la barre
function getTextColorOn(hex) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.trim().slice(i, i + 2), 16)));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const contrastWhite = 1.05 / (luminance + 0.05);
  const contrastDark = (luminance + 0.05) / (0.0080 + 0.05); // #161616
  return contrastWhite >= contrastDark ? "#FFFFFF" : "#161616";
}

export default function Options(data, currentLang) {
  if (!data || !data.data || !Array.isArray(data.data) || !data.data[0]) return null;

  // Lu à chaque rendu (et non au chargement du module) pour suivre le thème clair/sombre
  const rootStyles = getComputedStyle(document.documentElement);

  function getI18nLabel(key) {
    return i18n[key][currentLang];
  }

  // La route ne renvoie qu'un pays : celui du filtre country_code
  const country = data.data[0];
  const countryTotal = country.total_fund_eur || 0;

  // Une barre par type, triée par montant décroissant (types sans financement exclus)
  const types = TYPE_CODES.map((code) => {
    const item = country.types.find((type) => type.cordis_type_entity_code === code);
    return { code, amount: item?.total_fund_eur ?? 0 };
  })
    .filter((type) => type.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const newOptions: HighchartsInstance.Options = {
    chart: {
      type: "bar",
    },
    xAxis: {
      categories: types.map((type) => getI18nLabel(type.code)),
      accessibility: {
        description: getI18nLabel("xAxis-description"),
      },
    },
    yAxis: [
      {
        title: {
          text: getI18nLabel("xAxis-label"),
        },
        gridLineColor: "var(--background-default-grey-hover)",
        gridLineWidth: 0.5,
      },
    ],
    // Les types sont nommés sur l'axe : la légende ferait doublon
    legend: {
      enabled: false,
    },
    plotOptions: {
      series: {
        animation: false,
        borderWidth: 0,
        dataLabels: {
          enabled: true,
          // Couleur du texte réglée par point (dans ou hors de la barre)
          style: { textOutline: "none", fontWeight: "normal" },
          format: "{point.label}",
        },
      },
      bar: {
        borderWidth: 0,
        borderRadius: 0,
        pointPadding: 0.1,
        groupPadding: 0.05,
      },
    },
    series: [
      {
        name: getI18nLabel("series-name"),
        type: "bar",
        data: types.map((type) => {
          const color = rootStyles.getPropertyValue(`--beneficiarie-type-${type.code}-color`).trim();
          const share = countryTotal ? (type.amount / countryTotal) * 100 : 0;
          const inside = share >= MIN_SHARE_INSIDE;
          return {
            y: type.amount,
            color,
            label: formatToMillionsLang(type.amount, currentLang),
            share: formatToPercentLang(share, currentLang),
            // Étiquette dans la barre (alignée à droite), sauf pour les barres trop courtes
            dataLabels: {
              inside,
              align: inside ? "right" : "left",
              style: { color: inside ? getTextColorOn(color) : "var(--text-default-grey)" },
            },
          };
        }),
      },
    ],
    tooltip: {
      format: '<span style="font-size: 0.8em">{key}</span><br/>' +
        '<span style="color:{point.color}">●</span> ' +
        '<b>{point.label}</b> ({point.share})<br/>',
    },
  };

  return CreateChartOptions("empty", newOptions);
}