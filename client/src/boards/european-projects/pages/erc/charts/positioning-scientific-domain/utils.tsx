import { useSearchParams } from "react-router-dom";
import { isEjoParam } from "../../../../utils/params";
import { getCountryNameWithArticle } from "../../../../utils/country-mapping";
import { rangeOfYearsToApiFormat } from "../../url-utils";
import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import type { PositioningByDomainData, CountryData } from "./query";
import i18n from "./i18n.json";

type MetricType = "pi" | "projects" | "funding";
type Lang = "fr" | "en";

// Pays du classement multi-panel (valeur cumulée sur les panels sélectionnés)
interface RankedCountry {
  code: string;
  names: { fr: string; en: string };
  value: number;
}

export interface ProcessedPositioningMultiPanelData {
  countries: {
    code: string;
    name: string;
    isSelected: boolean;
  }[];
  panels: {
    panelId: string;
    panelName: string;
    values: number[];
    // Total du panel, tous pays confondus
    total: number;
  }[];
  // Total sur les panels sélectionnés, tous pays confondus
  grandTotal: number;
  metric: MetricType;
  domainCode: string;
  // Libellé du domaine (domaine_name_scientifique, non traduit)
  domainLabel: string;
  // Rang réel du pays sélectionné sur le cumul des panels (1 = premier, 0 si absent)
  selectedRank: number;
  selectedValue: number;
  nbCountries: number;
  // Premier et deuxième sur le cumul des panels (pour la clé de lecture)
  leader: RankedCountry | null;
  runnerUp: RankedCountry | null;
}

const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

export function getChartColors(domainCode: string) {
  return {
    // Même violet que les autres graphs de positionnement ERC (--selected-country-color est vert)
    selectedCountry: getCssColor("selected-country"),
    otherCountries: css(`--erc-domain-${domainCode.toLowerCase()}-color`),
    avgTop10: css("--erc-avg-top10-color"),
    avgAll: css("--erc-avg-all-color"),
  };
}

export interface ProcessedPositioningByDomainData {
  countries: {
    code: string;
    name: string;
    value: number;
    isSelected: boolean;
  }[];
  selectedCountry: CountryData | null;
  metric: MetricType;
  domainCode: string;
  // Libellé du domaine (domaine_name_scientifique, non traduit)
  domainLabel: string;
  avgTop10: number;
  avgAll: number;
  // Rang réel du pays sélectionné (1 = premier, 0 si absent)
  selectedRank: number;
  // Total tous pays et nombre de pays (pour la part et le commentaire)
  total: number;
  nbCountries: number;
  // Premier et deuxième du classement (pour la clé de lecture)
  leader: CountryData | null;
  runnerUp: CountryData | null;
}

export function useGetParams() {
  const [searchParams] = useSearchParams();

  const params: string[] = [];

  const countryCode = searchParams.get("country_code") || "FRA";
  params.push(`country_code=${countryCode}`);

  const rangeOfYears = searchParams.get("range_of_years");
  const callYear = rangeOfYearsToApiFormat(rangeOfYears);
  if (callYear) {
    params.push(`call_year=${callYear}`);
  }

  const framework = searchParams.get("framework");
  if (framework) {
    params.push(`framework=${framework}`);
  }

  if (searchParams.has("isEjo")) {
    params.push(isEjoParam());
  }

  const currentLang = searchParams.get("language") || "fr";

  return { params: params.join("&"), currentLang, countryCode };
}

// Valeur d'un pays selon la métrique
export const getMetricValue = (c: CountryData, metric: MetricType) => (metric === "pi" ? c.total_pi : metric === "funding" ? c.total_funding_project : c.total_projects);

export function processData(data: PositioningByDomainData, countryCode: string, currentLang: string = "fr", metric: MetricType = "pi", domainCode: string = "", domainLabel: string = ""): ProcessedPositioningByDomainData {
  if (!data || !data.successful || !data.successful.countries) {
    return { countries: [], selectedCountry: null, metric, domainCode, domainLabel, avgTop10: 0, avgAll: 0, selectedRank: 0, total: 0, nbCountries: 0, leader: null, runnerUp: null };
  }

  const countries = data.successful.countries;
  const selectedCountry = countries.find((c) => c.country_code === countryCode) || null;

  const getValue = (c: CountryData) => getMetricValue(c, metric);

  const sortedCountries = [...countries].sort((a, b) => getValue(b) - getValue(a));

  const top10Countries = sortedCountries.slice(0, 10);
  const avgTop10 = top10Countries.length > 0 ? top10Countries.reduce((sum, c) => sum + getValue(c), 0) / top10Countries.length : 0;
  const total = countries.reduce((sum, c) => sum + getValue(c), 0);
  const avgAll = countries.length > 0 ? total / countries.length : 0;

  const selectedRank = sortedCountries.findIndex((c) => c.country_code === countryCode);

  let displayCountries = sortedCountries.slice(0, 10);
  if (selectedRank >= 10 && selectedCountry) {
    displayCountries = [...displayCountries.slice(0, 9), selectedCountry];
  }

  const formattedCountries = displayCountries.map((c) => ({
    code: c.country_code,
    name: currentLang === "fr" ? c.country_name_fr : c.country_name_en,
    value: getValue(c),
    isSelected: c.country_code === countryCode,
  }));

  formattedCountries.sort((a, b) => b.value - a.value);

  return {
    countries: formattedCountries,
    selectedCountry,
    metric,
    domainCode,
    domainLabel,
    avgTop10,
    avgAll,
    selectedRank: selectedRank + 1,
    total,
    nbCountries: countries.length,
    leader: sortedCountries[0] || null,
    runnerUp: sortedCountries[1] || null,
  };
}

// Rang ordinal : 1er / 2e (fr), 1st / 2nd / 3rd / 4th (en)
const getOrdinal = (rank: number, lang: Lang) => {
  if (lang === "fr") return `${rank}${rank === 1 ? "er" : "e"}`;
  const suffix = rank % 100 >= 11 && rank % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][rank % 10] || "th";
  return `${rank}${suffix}`;
};

// Nombres entiers pour les effectifs (moyennes arrondies), M€ pour les financements
const formatValue = (v: number, metric: MetricType, lang: Lang) => (metric === "funding" ? formatToMillionsLang(v, lang, 1) : formatNumberLang(Math.round(v), lang));

// Article en minuscule en milieu de phrase ("la France", "l'Allemagne", "the Netherlands")
const lowerArticle = (text: string) => text.replace(/^(La |Le |Les |L'|L’|The )/, (article) => article.toLowerCase());
const nameWithArticle = (code: string, name: string, lang: Lang) => lowerArticle(getCountryNameWithArticle(code, lang, name));

/**
 * Placeholders du mode cumul (domaine entier)
 * {country}, {countryName}, {domain}, {rank}, {nbCountries}, {value}, {share}, {avgTop10}, {avgAll}
 * {first}, {firstValue}, {second}, {secondValue}
 */
export function getTextVars(processedData: ProcessedPositioningByDomainData, countryCode: string, lang: Lang): Record<string, string> {
  const { selectedCountry, leader, runnerUp, selectedRank, total, nbCountries, metric, domainLabel, avgTop10, avgAll } = processedData;

  const format = (v: number) => formatValue(v, metric, lang);
  const name = (c: CountryData | null) => (c ? (lang === "fr" ? c.country_name_fr : c.country_name_en) : "");
  const value = selectedCountry ? getMetricValue(selectedCountry, metric) : 0;

  return {
    country: nameWithArticle(countryCode, name(selectedCountry), lang),
    countryName: name(selectedCountry),
    domain: domainLabel,
    rank: getOrdinal(selectedRank, lang),
    nbCountries: String(nbCountries),
    value: format(value),
    share: formatToPercentLang(total > 0 ? (value / total) * 100 : 0, lang),
    avgTop10: format(avgTop10),
    avgAll: format(avgAll),
    first: leader ? nameWithArticle(leader.country_code, name(leader), lang) : "",
    firstValue: format(leader ? getMetricValue(leader, metric) : 0),
    second: runnerUp ? nameWithArticle(runnerUp.country_code, name(runnerUp), lang) : "",
    secondValue: format(runnerUp ? getMetricValue(runnerUp, metric) : 0),
  };
}

/**
 * Placeholders du mode multi-panel (cumul sur les panels sélectionnés)
 * {country}, {countryName}, {domain}, {panels}, {rank}, {nbCountries}, {value}
 * {first}, {firstValue}, {second}, {secondValue}, {bestPanel}, {bestValue}
 */
export function getMultiPanelTextVars(multiPanelData: ProcessedPositioningMultiPanelData, countryCode: string, lang: Lang): Record<string, string> {
  const { countries, panels, metric, domainLabel, selectedRank, selectedValue, nbCountries, leader, runnerUp } = multiPanelData;

  const format = (v: number) => formatValue(v, metric, lang);

  // Panel où le pays sélectionné a la valeur la plus élevée
  const selectedIndex = countries.findIndex((c) => c.isSelected);
  const bestPanel = selectedIndex >= 0 ? [...panels].sort((a, b) => b.values[selectedIndex] - a.values[selectedIndex])[0] : null;
  const selectedName = selectedIndex >= 0 ? countries[selectedIndex].name : "";

  return {
    country: nameWithArticle(countryCode, selectedName, lang),
    countryName: selectedName,
    domain: domainLabel,
    panels: panels.map((p) => p.panelName || p.panelId).join(", "),
    rank: getOrdinal(selectedRank, lang),
    nbCountries: String(nbCountries),
    value: format(selectedValue),
    first: leader ? nameWithArticle(leader.code, leader.names[lang], lang) : "",
    firstValue: format(leader?.value ?? 0),
    second: runnerUp ? nameWithArticle(runnerUp.code, runnerUp.names[lang], lang) : "",
    secondValue: format(runnerUp?.value ?? 0),
    bestPanel: bestPanel ? bestPanel.panelName || bestPanel.panelId : "",
    bestValue: format(bestPanel && selectedIndex >= 0 ? bestPanel.values[selectedIndex] : 0),
  };
}

// Valeur du tableau : M€ pour les financements, effectif sinon
const formatCell = (v: number, metric: MetricType) => (metric === "funding" ? `${(v / 1_000_000).toFixed(1)} M€` : String(v));
// Part en % du total
const formatShare = (v: number, total: number, lang: string) => formatToPercentLang(total > 0 ? (v / total) * 100 : 0, lang as Lang);

export function renderDataTable(processedData: ProcessedPositioningByDomainData, currentLang: string = "fr"): React.JSX.Element {
  const { metric, total } = processedData;
  const headers = [getI18nLabel(i18n, "rank", currentLang), getI18nLabel(i18n, "country", currentLang), getI18nLabel(i18n, `y-axis-${metric}`, currentLang), getI18nLabel(i18n, "share", currentLang)];

  const rows = processedData.countries.map((c, i) => [
    String(c.isSelected ? processedData.selectedRank : i + 1),
    c.name,
    formatCell(c.value, metric),
    formatShare(c.value, total, currentLang),
  ]);

  const totalLabel = getI18nLabel(i18n, "all_countries", currentLang);

  return (
    <table className="fr-table">
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} style={processedData.countries[i]?.isSelected ? { fontWeight: "bold" } : {}}>
            {row.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr style={{ fontWeight: "bold" }}>
          <td />
          <td>{totalLabel}</td>
          <td>{formatCell(total, metric)}</td>
          <td>{formatShare(total, total, currentLang)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export function processDataMultiPanel(
  panelDataArray: Array<{ panelId: string; panelName: string; data: PositioningByDomainData }>,
  countryCode: string,
  currentLang: string = "fr",
  metric: MetricType = "pi",
  domainCode: string = "",
  domainLabel: string = "",
): ProcessedPositioningMultiPanelData {
  if (!panelDataArray.length) return { countries: [], panels: [], grandTotal: 0, metric, domainCode, domainLabel, selectedRank: 0, selectedValue: 0, nbCountries: 0, leader: null, runnerUp: null };

  const getValue = (c: CountryData) => getMetricValue(c, metric);

  // Collect all countries and cumulate values across panels to determine top 10
  const countryNamesMap = new Map<string, { fr: string; en: string }>();
  const countryTotals = new Map<string, number>();

  panelDataArray.forEach(({ data }) => {
    if (data.successful?.countries) {
      data.successful.countries.forEach((c) => {
        if (!countryNamesMap.has(c.country_code)) {
          countryNamesMap.set(c.country_code, { fr: c.country_name_fr, en: c.country_name_en });
        }
        countryTotals.set(c.country_code, (countryTotals.get(c.country_code) || 0) + getValue(c));
      });
    }
  });

  const sortedCodes = [...countryTotals.keys()].sort((a, b) => (countryTotals.get(b) || 0) - (countryTotals.get(a) || 0));
  let displayCodes = sortedCodes.slice(0, 10);

  // Ensure selected country is included
  if (!displayCodes.includes(countryCode) && countryNamesMap.has(countryCode)) {
    displayCodes = [...displayCodes.slice(0, 9), countryCode];
    displayCodes.sort((a, b) => (countryTotals.get(b) || 0) - (countryTotals.get(a) || 0));
  }

  const countries = displayCodes.map((code) => {
    const names = countryNamesMap.get(code) || { fr: code, en: code };
    return { code, name: currentLang === "fr" ? names.fr : names.en, isSelected: code === countryCode };
  });

  const panels = panelDataArray.map(({ panelId, panelName, data }) => {
    const countryMap = new Map<string, CountryData>();
    if (data.successful?.countries) {
      data.successful.countries.forEach((c) => countryMap.set(c.country_code, c));
    }
    const values = displayCodes.map((code) => {
      const c = countryMap.get(code);
      return c ? getValue(c) : 0;
    });
    const total = [...countryMap.values()].reduce((sum, c) => sum + getValue(c), 0);
    return { panelId, panelName, values, total };
  });

  const toRanked = (code?: string): RankedCountry | null =>
    code ? { code, names: countryNamesMap.get(code) || { fr: code, en: code }, value: countryTotals.get(code) || 0 } : null;

  return {
    countries,
    panels,
    grandTotal: panels.reduce((sum, p) => sum + p.total, 0),
    metric,
    domainCode,
    domainLabel,
    selectedRank: sortedCodes.indexOf(countryCode) + 1,
    selectedValue: countryTotals.get(countryCode) || 0,
    nbCountries: sortedCodes.length,
    leader: toRanked(sortedCodes[0]),
    runnerUp: toRanked(sortedCodes[1]),
  };
}

export function renderDataTableMultiPanel(multiPanelData: ProcessedPositioningMultiPanelData, currentLang: string = "fr"): React.JSX.Element {
  const { metric, panels, grandTotal } = multiPanelData;
  // Colonnes : pays, une par panel, cumul des panels sélectionnés, part du total
  const headers = [getI18nLabel(i18n, "country", currentLang), ...panels.map((p) => p.panelName || p.panelId), getI18nLabel(i18n, "all-panels", currentLang), getI18nLabel(i18n, "share", currentLang)];
  const totalLabel = getI18nLabel(i18n, "all_countries", currentLang);

  return (
    <table className="fr-table">
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {multiPanelData.countries.map((country, ci) => {
          const countryTotal = panels.reduce((sum, panel) => sum + panel.values[ci], 0);
          return (
            <tr key={country.code} style={country.isSelected ? { fontWeight: "bold" } : {}}>
              <td>{country.name}</td>
              {panels.map((panel) => (
                <td key={panel.panelId}>{formatCell(panel.values[ci], metric)}</td>
              ))}
              <td>{formatCell(countryTotal, metric)}</td>
              <td>{formatShare(countryTotal, grandTotal, currentLang)}</td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr style={{ fontWeight: "bold" }}>
          <td>{totalLabel}</td>
          {panels.map((panel) => (
            <td key={panel.panelId}>{formatCell(panel.total, metric)}</td>
          ))}
          <td>{formatCell(grandTotal, metric)}</td>
          <td>{formatShare(grandTotal, grandTotal, currentLang)}</td>
        </tr>
      </tfoot>
    </table>
  );
}