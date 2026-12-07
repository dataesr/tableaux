import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { CreateChartOptions } from "../../../../components/chart-ep";
import type { MscaPanelChartItem } from "./query";
import i18n from "./i18n.json";

interface OptionsParams {
  data: MscaPanelChartItem[];
  currentLang?: string;
}

export default function OptionsFunding({ data, currentLang = "fr" }: OptionsParams) {
  if (!data || data.length === 0) return null;

  const sortedData = [...data].filter((d) => d.panel_id).sort((a, b) => (b?.successful?.total_funding_project ?? 0) - (a?.successful?.total_funding_project ?? 0));

  const categories = sortedData.map((d) => d.panel_name || d.panel_id);
  const evaluatedData = sortedData.map((d) => (d?.evaluated?.total_funding_project ?? 0) / 1_000_000);
  const successfulData = sortedData.map((d) => (d?.successful?.total_funding_project ?? 0) / 1_000_000);
  const successRates = sortedData.map((d) => {
    const evaluated = d?.evaluated?.total_funding_project ?? 0;
    const successful = d?.successful?.total_funding_project ?? 0;
    if (evaluated <= 0) return { label: 0, y: 0 };
    const rate = (successful / evaluated) * 100;
    if (rate > 100) return { label: rate, y: 100, marker: { symbol: "triangle" } };
    return { label: rate, y: rate };
  });

  const evaluatedColor = getCssColor("evaluated-project");
  const successfulColor = getCssColor("successful-project");
  const successRateColor = getCssColor("success-rate") || "#00A95F";

  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";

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
      labels: {
        formatter: function () {
          return String(this.value);
        },
      },
    },
    yAxis: [
      {
        title: {
          text: getI18nLabel(i18n, "funding-axis", lang),
        },
        min: 0,
        gridLineColor: "var(--background-default-grey-hover)",
        gridLineWidth: 0.5,
      },
      {
        title: {
          text: getI18nLabel(i18n, "success-rate-axis", lang),
        },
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
        const index = (this.points?.[0] as any)?.point?.index ?? 0;
        const item = sortedData[index];
        const name = item?.panel_name || item?.panel_id || "";
        let html = `<strong>${name}</strong><br/>`;
        const points = this.points || [];
        points.forEach((point) => {
          if (point.series.type === "scatter") return;
          const value = point.y || 0;
          html += `<span style="color:${point.color}">●</span> ${point.series.name}: <strong>${formatToMillionsLang(value * 1_000_000, lang)}</strong><br/>`;
        });
        const rate = successRates[index]?.label;
        if (rate != null) {
          html += `<span style="color:${successRateColor}">●</span> ${getI18nLabel(i18n, "success-rate", lang)}: <strong>${formatToPercentLang(rate, lang)}</strong><br/>`;
        }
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
        color: evaluatedColor,
        data: evaluatedData,
        yAxis: 0,
      },
      {
        type: "column",
        name: getI18nLabel(i18n, "obtained-funding", lang),
        color: successfulColor,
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