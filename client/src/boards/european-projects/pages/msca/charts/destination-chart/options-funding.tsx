import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { CreateChartOptions } from "../../../../components/chart-ep";
import type { MscaDestinationChartItem } from "./query";
import i18n from "./i18n.json";

interface OptionsParams {
  data: MscaDestinationChartItem[];
  currentLang?: string;
}

export default function OptionsFunding({ data, currentLang = "fr" }: OptionsParams) {
  if (!data || data.length === 0) return null;

  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";

  // Trier les données selon destination_sort
  const sortedData = [...data].sort((a, b) => String(a.destination_sort).localeCompare(String(b.destination_sort), undefined, { numeric: true }));

  // Préparer les catégories (libellés des destinations)
  const categories = sortedData.map((d) => d.destination_name_en);

  // Préparer les données pour les barres (en millions d'euros)
  const evaluatedData = sortedData.map((d) => (d.evaluated?.total_funding_project || 0) / 1000000);
  const successfulData = sortedData.map((d) => (d.successful?.total_funding_project || 0) / 1000000);

  // Calculer les taux de succès (basé sur les financements)
  const successRates = evaluatedData.map((evaluated, i) => {
    if (evaluated <= 0) return { label: 0, y: 0 };
    const rate = (successfulData[i] / evaluated) * 100;
    if (rate > 100) return { label: rate, y: 100, marker: { symbol: "triangle" } };
    return { label: rate, y: rate };
  });

  const successRateColor = getCssColor("success-rate") || "#00A95F";

  const newOptions: HighchartsInstance.Options = {
    chart: {
      events: {
        render(this: any) {
          (this._stems || []).forEach((el: any) => el.destroy());
          this._stems = [];
          const scatter = this.series.find((s: any) => s.type === "scatter");
          if (!scatter) return;
          const y0 = (this.yAxis[1] as any).toPixels(0);
          scatter.points.forEach((pt: any) => {
            if (pt.plotX == null || pt.plotY == null) return;
            this._stems.push(
              this.renderer
                .path(["M", this.plotLeft + pt.plotX, y0, "L", this.plotLeft + pt.plotX, this.plotTop + pt.plotY])
                .attr({ stroke: successRateColor, "stroke-width": 2, dashstyle: "Dot", zIndex: 3 })
                .add(),
            );
          });
        },
      },
    },
    xAxis: { categories, crosshair: true },
    yAxis: [
      {
        title: { text: getI18nLabel(i18n, "funding-axis", lang) },
        min: 0,
        gridLineColor: "var(--background-default-grey-hover)",
        gridLineWidth: 0.5,
      },
      {
        title: { text: getI18nLabel(i18n, "success-rate-axis", lang) },
        opposite: true,
        min: 0,
        max: 100,
        labels: { format: "{value}%" },
      },
    ],
    legend: { enabled: true, align: "center", verticalAlign: "bottom", layout: "horizontal" },
    tooltip: {
      shared: true,
      useHTML: true,
      formatter: function () {
        let html = `<strong>${this.category}</strong><br/>`;
        (this.points || []).forEach((point) => {
          const value = point.series.type === "scatter" ? (point as any).point?.label ?? point.y ?? 0 : point.y || 0;
          const formatted = point.series.type === "scatter" ? formatToPercentLang(value, lang) : formatToMillionsLang(value * 1000000, lang);
          html += `<span style="color:${point.color}">●</span> ${point.series.name}: <strong>${formatted}</strong><br/>`;
        });
        return html;
      },
    },
    plotOptions: {
      column: {
        borderWidth: 0,
        grouping: true,
        maxPointWidth: 90,
        groupPadding: 0.25, // espace entre les catégories (par défaut 0.2)
        pointPadding: 0.1,
      },
    },
    series: [
      {
        type: "column",
        name: getI18nLabel(i18n, "requested-funding", lang),
        color: getCssColor("evaluated-project"),
        data: evaluatedData,
        yAxis: 0,
      },
      {
        type: "column",
        name: getI18nLabel(i18n, "obtained-funding", lang),
        color: getCssColor("successful-project"),
        data: successfulData,
        yAxis: 0,
      },
      {
        type: "scatter",
        name: getI18nLabel(i18n, "success-rate", lang),
        color: successRateColor,
        data: successRates,
        yAxis: 1,
        marker: { symbol: "circle", radius: 6 },
        dataLabels: {
          enabled: true,
          useHTML: true,
          // HTML pour que la couleur neutre suive le thème DSFR (clair / sombre)
          formatter: function () {
            return `<span style="color: var(--text-default-grey)">${formatToPercentLang((this as any).label || 0, lang)}</span>`;
          },
          y: -10,
          style: { fontSize: "11px", fontWeight: "600", textOutline: "none" },
        },
        zIndex: 5,
      } as any,
    ],
  };

  return CreateChartOptions("column", newOptions);
}