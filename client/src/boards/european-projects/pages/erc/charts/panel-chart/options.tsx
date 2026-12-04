import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { formatNumberLang, formatToPercentLang } from "../../../../../../utils/format";
import { CreateChartOptions } from "../../../../components/chart-ep";
import type { PanelChartItem } from "./query";
import i18n from "./i18n.json";

// Ordre de tri des domaines
const DOMAIN_ORDER = ["LS", "PE", "SH"];

interface OptionsParams {
  data: PanelChartItem[];
  currentLang?: string;
  viewMode?: "projects" | "pi";
}

export default function OptionsProjects({ data, currentLang = "fr", viewMode = "projects" }: OptionsParams) {
  if (!data || data.length === 0) return null;
  const isPIs = viewMode === "pi";

  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";

  // Filtrer les données avec domaine_scientifique valide (LS, PE, SH)
  const validDomains = ["LS", "PE", "SH"];
  const filteredData = data.filter((item) => validDomains.includes(item.domaine_scientifique));

  if (filteredData.length === 0) return null;

  // Agréger par domaine scientifique
  const domainAggregates = new Map<
    string,
    {
      domain: string;
      domainName: string;
      evaluatedCount: number;
      successfulCount: number;
      evaluatedPIs: number;
      successfulPIs: number;
    }
  >();

  filteredData.forEach((item) => {
    const domain = item.domaine_scientifique;
    if (!domainAggregates.has(domain)) {
      domainAggregates.set(domain, {
        domain,
        domainName: item.domaine_name_scientifique,
        evaluatedCount: 0,
        successfulCount: 0,
        evaluatedPIs: 0,
        successfulPIs: 0,
      });
    }

    const agg = domainAggregates.get(domain)!;
    agg.evaluatedCount += item.evaluated?.total_projects || 0;
    agg.successfulCount += item.successful?.total_projects || 0;
    agg.evaluatedPIs += item.evaluated?.total_pi || 0;
    agg.successfulPIs += item.successful?.total_pi || 0;
  });

  // Trier selon l'ordre défini
  const sortedDomains = Array.from(domainAggregates.values()).sort((a, b) => {
    const indexA = DOMAIN_ORDER.indexOf(a.domain);
    const indexB = DOMAIN_ORDER.indexOf(b.domain);
    return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
  });

  // Préparer les catégories (libellés des domaines)
  const categories = sortedDomains.map((d) => d.domainName);

  // Préparer les données pour les barres
  const evaluatedData = sortedDomains.map((d) => (isPIs ? d.evaluatedPIs : d.evaluatedCount));
  const successfulData = sortedDomains.map((d) => (isPIs ? d.successfulPIs : d.successfulCount));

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
    xAxis: { categories, crosshair: true },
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
        let html = `<strong>${this.category}</strong><br/>`;
        (this.points || []).forEach((point) => {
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