import { getI18nLabel } from "../../../../../../utils";
import { formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";
import type { EvolutionDataItem } from "./types";

import i18n from "./i18n.json";

export function useGetParams() {
  const params: string[] = [];

  // Utiliser les totaux globaux (country_code=ALL) pour éviter de charger 1000+ lignes
  params.push("country_code=ALL");
  params.push("stages=evaluated|successful");

  return params.join("&");
}

// Indicateurs affichés (une courbe par indicateur) et champ correspondant dans les données
export type SuccessRateMetric = "projects" | "funding" | "participants" | "coordinations";
export const METRIC_FIELDS: Record<SuccessRateMetric, keyof EvolutionDataItem> = {
  projects: "project_number",
  funding: "funding",
  participants: "number_involved",
  coordinations: "coordination_number",
};

// M€ pour les financements, effectif sinon
export function formatMetricValue(value: number, metric: SuccessRateMetric, lang: "fr" | "en") {
  return metric === "funding" ? formatToMillionsLang(value, lang) : formatNumberLang(value, lang);
}

export interface YearFrameworkData {
  year: string;
  framework: string;
  evaluated: number;
  successful: number;
  successRate: number;
}

// Couleur de chaque indicateur
export function getColorByMetric(metric: SuccessRateMetric): string {
  const rootStyles = getComputedStyle(document.documentElement);

  const metricColors: Record<SuccessRateMetric, string> = {
    projects: rootStyles.getPropertyValue("--success-rate-projects-color").trim() || "#000091",
    funding: rootStyles.getPropertyValue("--success-rate-funding-color").trim() || "#1f8d49",
    participants: rootStyles.getPropertyValue("--success-rate-participants-color").trim() || "#b34000",
    coordinations: rootStyles.getPropertyValue("--success-rate-coordinations-color").trim() || "#6a6af4",
  };

  return metricColors[metric];
}

// Grouper les données par année et calculer le taux de succès pour un indicateur
// FP6 est exclu (pas de données evaluated)
export function groupSuccessRate(data: EvolutionDataItem[], metric: SuccessRateMetric): YearFrameworkData[] {
  const field = METRIC_FIELDS[metric];

  const dataByYearFramework: Record<string, YearFrameworkData> = data
    .filter((item) => item.country_code === "ALL" && item.framework !== "FP6") // Uniquement les totaux
    .reduce((acc, item) => {
      const key = item.call_year;
      if (!acc[key]) {
        acc[key] = {
          year: item.call_year,
          framework: "",
          evaluated: 0,
          successful: 0,
          successRate: 0,
        };
      }
      if (item.stage === "evaluated") {
        acc[key].evaluated += Number(item[field]) || 0;
      } else if (item.stage === "successful") {
        acc[key].successful += Number(item[field]) || 0;
      }
      return acc;
    }, {} as Record<string, YearFrameworkData>);

  // Calculer le taux de succès
  Object.values(dataByYearFramework).forEach((item) => {
    if (item.evaluated > 0) {
      item.successRate = (item.successful / item.evaluated) * 100;
    }
  });

  // Trier par année
  return Object.values(dataByYearFramework).sort((a, b) => parseInt(a.year) - parseInt(b.year));
}

export function getColorByFramework(framework: string): string {
  const rootStyles = getComputedStyle(document.documentElement);

  const frameworkColors: Record<string, string> = {
    FP6: rootStyles.getPropertyValue("--framework-fp6-color").trim() || "#28a745",
    FP7: rootStyles.getPropertyValue("--framework-fp7-color").trim() || "#5cb85c",
    "Horizon 2020": rootStyles.getPropertyValue("--framework-horizon2020-color").trim() || "#dc3545",
    "Horizon Europe": rootStyles.getPropertyValue("--framework-horizoneurope-color").trim() || "#ffc107",
  };

  return frameworkColors[framework] || "#6c757d";
}

// Clé de lecture : évolution du taux de succès en nombre de projets
export function readingKey(data: EvolutionDataItem[]) {
  if (!data || data.length === 0) return null;

  // Taux par année, comme sur la courbe « Projets »
  const rates = groupSuccessRate(data, "projects").filter((d) => d.evaluated > 0);
  if (rates.length < 2) return null;

  const first = rates[0];
  const last = rates[rates.length - 1];
  const max = rates.reduce((best, d) => (d.successRate > best.successRate ? d : best), rates[0]);

  // Placeholders des textes du JSON
  const getVars = (lang: "fr" | "en") => ({
    firstYear: first.year,
    firstRate: formatToPercentLang(first.successRate, lang),
    lastYear: last.year,
    lastRate: formatToPercentLang(last.successRate, lang),
    maxYear: max.year,
    maxRate: formatToPercentLang(max.successRate, lang),
  });

  // Remplace les {placeholders} et met en gras les **xxx**
  const text = (lang: "fr" | "en") => renderBold(fillPlaceholders(getI18nLabel(i18n, "reading-key", lang), getVars(lang)));

  return {
    fr: text("fr"),
    en: text("en"),
  };
}

/**
 * Génère un composant de tableau accessible avec les taux de succès par année et par indicateur
 * @param data - Les données brutes de l'évolution du taux de succès
 * @param currentLang - La langue actuelle ('fr' ou 'en')
 * @returns Un composant JSX de tableau accessible ou un message si aucune donnée n'est disponible
 */
export function renderDataTable(data: EvolutionDataItem[], currentLang: string = "fr") {
  if (!data || data.length === 0) {
    return <div className="fr-text--center fr-py-3w">{getI18nLabel(i18n, "no-data", currentLang)}</div>;
  }

  // formatToPercentLang attend "fr" | "en"
  const lang = currentLang === "en" ? "en" : "fr";

  const metrics = Object.keys(METRIC_FIELDS) as SuccessRateMetric[];

  // Taux par indicateur et par année
  const dataByMetric = Object.fromEntries(metrics.map((m) => [m, groupSuccessRate(data, m)])) as Record<SuccessRateMetric, YearFrameworkData[]>;

  // Extraire les années uniques
  const years = [...new Set(dataByMetric.projects.map((d) => d.year))].sort();

  const labels = {
    year: getI18nLabel(i18n, "table-year", currentLang),
    caption: getI18nLabel(i18n, "table-caption", currentLang),
  };

  return (
    <div style={{ width: "100%" }}>
      <div className="fr-table-responsive">
        <table className="fr-table fr-table--bordered fr-table--sm" style={{ width: "100%" }}>
          <caption className="fr-sr-only">{labels.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{labels.year}</th>
              {metrics.map((m) => (
                <th scope="col" key={m}>
                  {getI18nLabel(i18n, `metric-${m}`, currentLang)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <tr key={year}>
                <th scope="row">{year}</th>
                {metrics.map((m) => {
                  const item = dataByMetric[m].find((d) => d.year === year);
                  return <td key={m}>{item && item.evaluated > 0 ? formatToPercentLang(item.successRate, lang) : "-"}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}