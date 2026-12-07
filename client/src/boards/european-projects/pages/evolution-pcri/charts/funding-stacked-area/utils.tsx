import { getI18nLabel } from "../../../../../../utils";
import { formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";
import type { EvolutionDataItem } from "./types";

import i18n from "./i18n.json";

export function useGetParams() {
  const params: string[] = [];

  // Utiliser les totaux globaux (country_code=ALL) pour éviter de charger 1000+ lignes
  params.push("country_code=ALL");
  params.push("stage=successful");

  return params.join("&");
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

export function comment(data: EvolutionDataItem[]) {
  const years = data.map((item) => parseInt(item.call_year)).filter((y) => !isNaN(y));
  if (years.length === 0) return null;

  // Placeholders des textes du JSON
  const vars = {
    firstYear: String(Math.min(...years)),
    lastYear: String(Math.max(...years)),
  };

  return {
    fr: renderBold(fillPlaceholders(getI18nLabel(i18n, "comment", "fr"), vars)),
    en: renderBold(fillPlaceholders(getI18nLabel(i18n, "comment", "en"), vars)),
  };
}

export function readingKey(data: EvolutionDataItem[]) {
  if (!data || data.length === 0) return null;

  interface YearData {
    year: string;
    total: number;
    frameworks: Record<string, number>;
  }

  // Grouper les données par année
  const dataByYear: Record<string, YearData> = data.reduce((acc, item) => {
    if (!acc[item.call_year]) {
      acc[item.call_year] = {
        year: item.call_year,
        total: 0,
        frameworks: {},
      };
    }
    acc[item.call_year].total += item.funding || 0;
    if (!acc[item.call_year].frameworks[item.framework]) {
      acc[item.call_year].frameworks[item.framework] = 0;
    }
    acc[item.call_year].frameworks[item.framework] += item.funding || 0;
    return acc;
  }, {} as Record<string, YearData>);

  const years = Object.values(dataByYear).sort((a, b) => parseInt(a.year) - parseInt(b.year));

  if (years.length === 0) return null;

  // Comparer les frameworks complets : FP7 vs Horizon 2020
  const fp7Years = years.filter((y) => Object.keys(y.frameworks).includes("FP7"));
  const h2020Years = years.filter((y) => Object.keys(y.frameworks).includes("Horizon 2020"));

  if (fp7Years.length === 0 || h2020Years.length === 0) return null;

  // Calculer les totaux par framework
  const fp7Total = fp7Years.reduce((sum, year) => sum + (year.frameworks["FP7"] || 0), 0);
  const h2020Total = h2020Years.reduce((sum, year) => sum + (year.frameworks["Horizon 2020"] || 0), 0);
  if (fp7Total === 0) return null;
  const growth = ((h2020Total - fp7Total) / fp7Total) * 100;

  // Placeholders des textes du JSON
  const getVars = (lang: "fr" | "en") => ({
    fp7Total: formatToMillionsLang(fp7Total, lang),
    h2020Total: formatToMillionsLang(h2020Total, lang),
    // signe + explicite pour une hausse
    growth: `${growth > 0 ? "+" : ""}${formatToPercentLang(growth, lang)}`,
  });

  // Remplace les {placeholders} et met en gras les **xxx**
  const text = (lang: "fr" | "en") => renderBold(fillPlaceholders(getI18nLabel(i18n, "reading-key", lang), getVars(lang)));

  return {
    fr: text("fr"),
    en: text("en"),
  };
}

/**
 * Génère un composant de tableau accessible avec les données de financement par framework et par année
 * @param data - Les données brutes de l'évolution du financement
 * @param currentLang - La langue actuelle ('fr' ou 'en')
 * @returns Un composant JSX de tableau accessible ou un message si aucune donnée n'est disponible
 */
export function renderDataTable(data: EvolutionDataItem[], currentLang: string = "fr") {
  if (!data || data.length === 0) {
    return <div className="fr-text--center fr-py-3w">{getI18nLabel(i18n, "no-data", currentLang)}</div>;
  }

  interface YearFrameworkData {
    year: string;
    frameworks: Record<string, number>;
    total: number;
  }

  // Grouper les données par année et framework
  const dataByYear: Record<string, YearFrameworkData> = data.reduce((acc, item) => {
    if (!acc[item.call_year]) {
      acc[item.call_year] = {
        year: item.call_year,
        frameworks: {},
        total: 0,
      };
    }
    if (!acc[item.call_year].frameworks[item.framework]) {
      acc[item.call_year].frameworks[item.framework] = 0;
    }
    acc[item.call_year].frameworks[item.framework] += item.funding || 0;
    acc[item.call_year].total += item.funding || 0;
    return acc;
  }, {} as Record<string, YearFrameworkData>);

  // Trier par année
  const sortedYears = Object.values(dataByYear).sort((a, b) => parseInt(a.year) - parseInt(b.year));

  // Liste des frameworks dans l'ordre chronologique
  const frameworkOrder = ["FP6", "FP7", "Horizon 2020", "Horizon Europe"];

  // Obtenir uniquement les frameworks qui ont des données
  const availableFrameworks = frameworkOrder.filter((framework) =>
    sortedYears.some((yearData) => yearData.frameworks[framework] && yearData.frameworks[framework] > 0)
  );

  // formatToMillionsLang attend "fr" | "en"
  const lang = currentLang === "en" ? "en" : "fr";

  const labels = {
    year: getI18nLabel(i18n, "table-year", currentLang),
    total: getI18nLabel(i18n, "table-total", currentLang),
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
              {availableFrameworks.map((framework) => (
                <th scope="col" key={framework}>
                  {framework}
                </th>
              ))}
              <th scope="col">{labels.total}</th>
            </tr>
          </thead>
          <tbody>
            {sortedYears.map((yearData, index) => (
              <tr key={index}>
                <th scope="row">{yearData.year}</th>
                {availableFrameworks.map((framework) => (
                  <td key={framework}>{yearData.frameworks[framework] ? formatToMillionsLang(yearData.frameworks[framework], lang) : "-"}</td>
                ))}
                <td>
                  <strong>{formatToMillionsLang(yearData.total, lang)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}