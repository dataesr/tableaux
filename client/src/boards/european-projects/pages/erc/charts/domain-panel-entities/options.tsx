import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { CreateChartOptions } from "../../../../components/chart-ep";
import { formatCurrencyLang, formatToMillionsLang } from "../../../../../../utils/format";
import { getCssColor } from "../../../../../../utils/colors";
import { getI18nLabel } from "../../../../../../utils";
import type { ErcDomainPanelEntitiesData } from "./query";
import i18n from "./i18n.json";

export default function Options(data: ErcDomainPanelEntitiesData, currentLang: string, metric: string): HighchartsInstance.Options | null {
  if (!data?.list?.length) return null;

  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";

  const getMetricValue = (item: any) => {
    switch (metric) {
      case "pi":
        return item.total_pi ?? 0;
      case "projects":
        return item.total_projects ?? 0;
      case "funding":
      default:
        return item.total_fund_eur ?? 0;
    }
  };

  const formatValue = (value: number) => {
    switch (metric) {
      case "pi":
      case "projects":
        return String(Math.round(value));
      case "funding":
      default:
        return formatToMillionsLang(value, lang);
    }
  };

  const newOptions: HighchartsInstance.Options = {
    chart: {
      height: data.list.length * 30 + 150,
    },
    legend: { enabled: true },
    xAxis: {
      type: "category",
      labels: {
        // HTML pour que la couleur suive le thème DSFR (clair / sombre)
        useHTML: true,
        formatter: function () {
          return `<span style="color: var(--text-default-grey)">${this.value}</span>`;
        },
      },
    },
    yAxis: {
      min: 0,
      title: {
        text: undefined,
      },
      labels: {
        useHTML: true,
        formatter: function () {
          const value =
            metric === "funding"
              ? `${(Number(this.value) / 1_000_000).toLocaleString(lang === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: 1 })} M`
              : this.value;
          return `<span style="color: var(--text-default-grey)">${value}</span>`;
        },
      },
      gridLineColor: "var(--background-default-grey-hover)",
      gridLineWidth: 0.5,
    },
    // tooltip: {
    //   pointFormat: (currentLang === "fr" ? "Financement obtenu : " : "Total funding: ") + "<b>{point.y:,.0f}</b> €",
    // },
    tooltip: {
      formatter: function () {
        const ctx = this as unknown as { point: { name: string }; y: number };
        const label = getI18nLabel(i18n, `tooltip-${metric}`, currentLang);
        const value = metric === "funding" ? formatCurrencyLang(this.y ?? 0, lang) : String(Math.round(this.y ?? 0));
        return `<b>${ctx.point.name}</b><br/>${label} : <b>${value}</b>`;
      },
    },
    series: [
      {
        type: "bar",
        name: getI18nLabel(i18n, `series-${metric}`, currentLang),
        // Financements : couleur des lauréats ; porteurs : bleu voisin
        color: metric === "funding" ? getCssColor("successful-project") : getCssColor("erc-pi-color"),
        groupPadding: 0,
        data: data.list.map((item) => [item.acronym || item.name, getMetricValue(item)]),
      },
    ],
    plotOptions: {
      series: {
        animation: false,
        borderWidth: 0,
        dataLabels: {
          enabled: true,
          formatter: function () {
            return formatValue(this.y ?? 0);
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