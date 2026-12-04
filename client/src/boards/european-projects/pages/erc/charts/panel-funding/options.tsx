import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { getI18nLabel } from "../../../../../../utils";
import { formatNumberLang, formatToMillionsLang } from "../../../../../../utils/format";
import { CreateChartOptions } from "../../../../components/chart-ep";
import type { PanelFundingItem } from "./query";
import i18n from "./i18n.json";

// Variables CSS pour les couleurs par domaine scientifique
const DOMAIN_CSS_VARS: Record<string, string> = {
  LS: "--erc-domain-ls-color",
  PE: "--erc-domain-pe-color",
  SH: "--erc-domain-sh-color",
};

// Récupère la couleur CSS pour un domaine
function getDomainColor(domain: string): string {
  const cssVar = DOMAIN_CSS_VARS[domain];
  if (!cssVar) return "#666666";
  return getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim() || "#666666";
}

// Formes par type de financement
const DESTINATION_MARKERS: Record<string, HighchartsInstance.SymbolKeyValue> = {
  ADG: "triangle", // Advanced grants
  COG: "square", // Consolidator grants
  STG: "circle", // Starting grants
  SYG: "diamond", // Synergy grants
  POC: "triangle-down", // Proof of Concept
};

// Domaines valides (ordre d'affichage)
const VALID_DOMAINS = ["LS", "PE", "SH"];

/**
 * Cumule les données par domaine et type de financement (pas par panel individuel)
 */
export function aggregateByDomainDestination(data: PanelFundingItem[]) {
  const filteredData = (data || []).filter((item) => VALID_DOMAINS.includes(item.domaine_scientifique));

  const aggregatedMap = new Map<
    string,
    {
      domain: string;
      destination: string;
      domainName: string;
      destinationName: string;
      destinationSort: string;
      totalFunding: number;
      totalPi: number;
    }
  >();

  filteredData.forEach((item) => {
    const key = `${item.domaine_scientifique}-${item.destination_code}`;
    if (!aggregatedMap.has(key)) {
      aggregatedMap.set(key, {
        domain: item.domaine_scientifique,
        destination: item.destination_code,
        domainName: item.domaine_name_scientifique,
        destinationName: item.destination_name_en,
        destinationSort: item.destination_sort,
        totalFunding: 0,
        totalPi: 0,
      });
    }

    const agg = aggregatedMap.get(key)!;
    // Garder un destination_sort renseigné (il est null sur certaines années)
    if (!agg.destinationSort && item.destination_sort) agg.destinationSort = item.destination_sort;
    agg.totalFunding += item.total_funding_project || 0;
    agg.totalPi += item.total_pi || 0;
  });

  // Trier par domaine puis selon destination_sort
  return Array.from(aggregatedMap.values()).sort(
    (a, b) =>
      VALID_DOMAINS.indexOf(a.domain) - VALID_DOMAINS.indexOf(b.domain) ||
      String(a.destinationSort).localeCompare(String(b.destinationSort), undefined, { numeric: true }),
  );
}

interface OptionsParams {
  data: PanelFundingItem[];
  currentLang?: string;
}

export default function Options({ data, currentLang = "fr" }: OptionsParams) {
  if (!data || data.length === 0) return null;

  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";

  const aggregatedValues = aggregateByDomainDestination(data);

  if (aggregatedValues.length === 0) return null;

  // Créer les séries Highcharts (une série par domaine pour la couleur)
  const domainSeries = new Map<string, { name: string; points: any[] }>();

  aggregatedValues.forEach((agg) => {
    if (!domainSeries.has(agg.domain)) {
      domainSeries.set(agg.domain, { name: agg.domainName || agg.domain, points: [] });
    }

    domainSeries.get(agg.domain)!.points.push({
      x: agg.totalPi,
      y: agg.totalFunding / 1000000, // Convertir en millions
      name: `${agg.domainName || agg.domain} - ${agg.destinationName || agg.destination}`,
      domainName: agg.domainName,
      destinationName: agg.destinationName,
      destination: agg.destination,
      marker: {
        symbol: DESTINATION_MARKERS[agg.destination] || "circle",
        radius: 10,
        lineWidth: 1,
        lineColor: "#ffffff",
      },
    });
  });

  // Créer les séries finales
  const series: HighchartsInstance.SeriesOptionsType[] = Array.from(domainSeries.entries()).map(([domain, { name, points }]) => ({
    type: "scatter" as const,
    name,
    color: getDomainColor(domain),
    data: points,
  }));

  // Calculer les valeurs max et moyennes basées sur les données agrégées
  const maxX = Math.max(...aggregatedValues.map((d) => d.totalPi)) * 1.1;
  const maxY = Math.max(...aggregatedValues.map((d) => d.totalFunding / 1000000)) * 1.1;

  // Moyennes basées sur les points agrégés (domaine x destination)
  const avgX = aggregatedValues.reduce((sum, d) => sum + d.totalPi, 0) / aggregatedValues.length;
  const avgY = aggregatedValues.reduce((sum, d) => sum + d.totalFunding, 0) / aggregatedValues.length / 1000000;

  const newOptions: HighchartsInstance.Options = {
    chart: {
      height: 500,
    },
    xAxis: {
      title: { text: getI18nLabel(i18n, "pis-axis", lang), margin: 20},
      min: 0,
      max: maxX,
      gridLineWidth: 0,
      plotLines: [
        {
          color: "#999999",
          dashStyle: "Dot",
          width: 1,
          value: avgX,
          label: {
            text: getI18nLabel(i18n, "average", lang),
            rotation: 0,
            verticalAlign: "top",
            align: "left",
            x: 5,
            y: 15,
            style: {
              fontSize: "11px",
              color: "#666666",
            },
          },
          zIndex: 3,
        },
      ],
    },
    yAxis: {
      title: { text: getI18nLabel(i18n, "funding-axis", lang), margin: 20 },
      min: 0,
      max: maxY,
      gridLineColor: "#e0e0e0",
      gridLineWidth: 0.5,
      plotLines: [
        {
          color: "#999999",
          dashStyle: "Dot",
          width: 1,
          value: avgY,
          label: {
            text: getI18nLabel(i18n, "average", lang),
            align: "right",
            x: -5,
            y: -5,
            style: {
              fontSize: "11px",
              color: "#666666",
            },
          },
          zIndex: 3,
        },
      ],
    },
    tooltip: {
      useHTML: true,
      headerFormat: "",
      pointFormatter: function (this: any) {
        return `
          <b>${this.name}</b><br/>
          ${getI18nLabel(i18n, "scientific-domain", lang)}: ${this.domainName}<br/>
          ${getI18nLabel(i18n, "funding-type", lang)}: ${this.destinationName}<br/>
          ${getI18nLabel(i18n, "funding", lang)}: <b>${formatToMillionsLang(this.y * 1000000, lang)}</b><br/>
          ${getI18nLabel(i18n, "pis", lang)}: <b>${formatNumberLang(this.x, lang)}</b>
        `;
      },
    },
    legend: {
      enabled: false, // Légende personnalisée affichée en dehors du graphique
    },
    plotOptions: {
      scatter: {
        marker: {
          states: {
            hover: {
              enabled: true,
              lineColor: "#000000",
              lineWidth: 2,
            },
          },
        },
      },
    },
    series,
  };

  return CreateChartOptions("scatter", newOptions);
}

/**
 * Génère les items de légende personnalisés pour les domaines et types de financement
 * à partir des données (libellés de la source)
 */
export function getLegendItems(data: PanelFundingItem[]) {
  const aggregatedValues = aggregateByDomainDestination(data);

  const domainItems = VALID_DOMAINS.map((key) => aggregatedValues.find((d) => d.domain === key))
    .filter((d) => d !== undefined)
    .map((d) => ({
      type: "domain" as const,
      key: d!.domain,
      label: d!.domainName || d!.domain,
      color: getDomainColor(d!.domain),
    }));

  const destinationMap = new Map<string, { name: string; sort: string }>();
  aggregatedValues.forEach((d) => {
    const existing = destinationMap.get(d.destination);
    if (!existing) destinationMap.set(d.destination, { name: d.destinationName, sort: d.destinationSort });
    else if (!existing.sort && d.destinationSort) existing.sort = d.destinationSort;
  });

  const destinationItems = Array.from(destinationMap.entries())
    .sort(([, a], [, b]) => String(a.sort ?? "~").localeCompare(String(b.sort ?? "~"), undefined, { numeric: true }))
    .map(([key, { name }]) => ({
      type: "destination" as const,
      key,
      label: `${name || key} (${key})`,
      marker: DESTINATION_MARKERS[key] || "circle",
    }));

  return { domainItems, destinationItems };
}