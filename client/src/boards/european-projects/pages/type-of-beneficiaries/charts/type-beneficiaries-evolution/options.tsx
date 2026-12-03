import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { getCssColor } from "../../../../../../utils/colors";
import { formatToMillionsLang } from "../../../../../../utils/format";
import { CreateChartOptions } from "../../../../components/chart-ep";
import i18n from "./i18n.json";

export default function getOptions(data, currentLang, selectedCountry?: string) {
  if (!data || !data.countries || !data.years) return null;

  function getI18nLabel(key) {
    return i18n[key][currentLang];
  }

  // Mise en évidence : pays sélectionné en bleu France (trait épais), les 9 autres en couleurs douces (trait fin)
  const selectedCountryColor = getCssColor("evolution-selected-country-color");
  const countryColors = Array.from({ length: 9 }, (_, i) => getCssColor(`evolution-country-${i + 1}-color`));
  const isSelected = (country) => !!selectedCountry && country.country_code === selectedCountry;

  // Couleur des autres pays : rang parmi les pays non sélectionnés
  const otherCountries = data.countries.filter((country) => !isSelected(country));
  const getCountryColor = (country) => (isSelected(country) ? selectedCountryColor : countryColors[otherCountries.indexOf(country) % countryColors.length]);

  const newOptions: HighchartsInstance.Options = {
    chart: {
      type: "line",
      height: 600,
    },
    xAxis: {
      categories: data.years,
      crosshair: true,
      accessibility: {
        description: getI18nLabel("years"),
      },
    },
    yAxis: {
      title: {
        text: getI18nLabel("fund_eur"),
      },
      labels: {
        formatter: function () {
          return formatToMillionsLang(this.value as number, currentLang);
        },
      },
      gridLineColor: "var(--background-default-grey-hover)",
      gridLineWidth: 0.5,
    },
    tooltip: {
      shared: true,
      formatter: function () {
        let tooltip = `<b>${this.key}</b><br/>`;
        if (this.points) {
          this.points.forEach((point) => {
            const value = point.y || 0;
            tooltip += `<span style="color:${point.color}">●</span> ${point.series.name}: <b>${formatToMillionsLang(value, currentLang)}</b><br/>`;
          });
        }
        return tooltip;
      },
    },
    legend: {
      enabled: true,
      layout: "horizontal",
      align: "center",
      verticalAlign: "bottom",
    },
    plotOptions: {
      line: {
        marker: {
          enabled: true,
          radius: 4,
        },
        lineWidth: 2,
        states: {
          hover: {
            lineWidth: 3,
          },
          // Au survol d'une ligne ou de la légende, les autres pays s'estompent
          inactive: {
            opacity: 0.2,
          },
        },
      },
    },
    series: data.countries.map((country) => ({
      name: country[`country_name_${currentLang}`] || country.country_code,
      data: country.evolution.map((item) => item.total_fund_eur),
      type: "line",
      color: getCountryColor(country),
      lineWidth: isSelected(country) ? 3 : 1.5,
      // Pays sélectionné dessiné au-dessus des autres
      zIndex: isSelected(country) ? 2 : 1,
      marker: {
        symbol: "circle",
        radius: isSelected(country) ? 5 : 3,
      },
    })),
  };

  return CreateChartOptions("line", newOptions);
}