import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { formatNumberLang, formatToPercentLang } from "../../../../../../utils/format";
import { CreateChartOptions } from "../../../../components/chart-ep";
import { PanelDetailItem } from "./query";
import i18n from "./i18n.json";

// Fonction de tri naturel pour les panel_id (ex: PE1, PE2, PE10 au lieu de PE1, PE10, PE2)
function naturalSortPanelId(a: string, b: string): number {
  const regex = /^([A-Z]+)(\d+)$/;
  const matchA = a.match(regex);
  const matchB = b.match(regex);

  if (matchA && matchB) {
    const prefixCompare = matchA[1].localeCompare(matchB[1]);
    if (prefixCompare !== 0) return prefixCompare;
    return parseInt(matchA[2], 10) - parseInt(matchB[2], 10);
  }
  return a.localeCompare(b);
}

interface OptionsProjectsProps {
  data: PanelDetailItem[];
  domain: string;
  currentLang: string;
  viewMode?: "projects" | "pi";
}

export default function OptionsProjects({ data, domain, currentLang, viewMode = "projects" }: OptionsProjectsProps) {
  const filteredData = data.filter((item) => item.domaine_scientifique === domain);

  if (filteredData.length === 0) return null;
  const isPIs = viewMode === "pi";

  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";

  const sortedData = [...filteredData].sort((a, b) => naturalSortPanelId(a.panel_id, b.panel_id));

  const categories = sortedData.map((item) => item.panel_id);
  const evaluatedData = sortedData.map((item) => (isPIs ? item.evaluated?.total_pi : item.evaluated?.total_projects) || 0);
  const successfulData = sortedData.map((item) => (isPIs ? item.successful?.total_pi : item.successful?.total_projects) || 0);

  // Calculer les taux de succès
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
    xAxis: {
      categories,
      crosshair: true,
      title: { text: getI18nLabel(i18n, "panel", lang) },
    },
    yAxis: [
      {
        title: { text: getI18nLabel(i18n, isPIs ? "pis-axis" : "projects-axis", lang) },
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
        const points = this.points || [];
        const panelData = points.length > 0 ? sortedData[points[0].index] : undefined;
        const header = panelData ? `${panelData.panel_id} - ${panelData.panel_name}` : String(this.category);

        let html = `<strong>${header}</strong><br/>`;
        points.forEach((point) => {
          const value = point.y || 0;
          const formatted = point.series.type === "scatter" ? formatToPercentLang(value, lang) : formatNumberLang(value, lang);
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
        name: getI18nLabel(i18n, isPIs ? "evaluated-pis" : "evaluated-projects", lang),
        color: getCssColor("evaluated-project"),
        data: evaluatedData,
        yAxis: 0,
      },
      {
        type: "column",
        name: getI18nLabel(i18n, isPIs ? "successful-pis" : "successful-projects", lang),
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
          formatter: function () {
            return formatToPercentLang((this as any).label || 0, lang);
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