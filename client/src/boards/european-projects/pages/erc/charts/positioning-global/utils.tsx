import { useSearchParams } from "react-router-dom";
import { isEjoParam } from "../../../../utils/params";
import { getCountryNameWithArticle } from "../../../../utils/country-mapping";
import { rangeOfYearsToApiFormat } from "../../url-utils";
import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import type { PositioningData, CountryData } from "./query";
import i18n from "./i18n.json";

type MetricType = "pi" | "projects" | "funding";
type Lang = "fr" | "en";

export function useGetParams() {
  const [searchParams] = useSearchParams();

  const params: string[] = [];

  // Récupérer le paramètre country_code s'il existe
  const countryCode = searchParams.get("country_code") || "FRA";
  params.push(`country_code=${countryCode}`);

  // Filtres additionnels
  // Convertir range_of_years (format URL: pipe-separated) en call_year (format API: comma-separated)
  const rangeOfYears = searchParams.get("range_of_years");
  const callYear = rangeOfYearsToApiFormat(rangeOfYears);
  if (callYear) {
    params.push(`call_year=${callYear}`);
  }

  const destinationCode = searchParams.get("destination_code");
  if (destinationCode) {
    params.push(`destination_code=${destinationCode}`);
  }

  const framework = searchParams.get("framework");
  if (framework) {
    params.push(`framework=${framework}`);
  }

  const currentLang = searchParams.get("language") || "fr";

  if (searchParams.has("isEjo")) {
    params.push(isEjoParam());
  }

  return { params: params.join("&"), currentLang, countryCode };
}

const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

export function getChartColors() {
  return {
    selectedCountry: getCssColor("selected-country"),
    otherCountries: getCssColor("successful-project"),
    avgTop10: css("--erc-avg-top10-color"),
    avgAll: css("--erc-avg-all-color"),
  };
}

export interface ProcessedPositioningData {
  countries: {
    code: string;
    name: string;
    value: number;
    isSelected: boolean;
  }[];
  selectedCountry: CountryData | null;
  metric: MetricType;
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

// Valeur d'un pays selon la métrique
export const getMetricValue = (c: CountryData, metric: MetricType) => (metric === "projects" ? c.total_projects : metric === "pi" ? c.total_pi : c.total_funding_project);

/**
 * Traite les données pour créer le classement des pays
 */
export function processPositioningData(data: PositioningData, countryCode: string, currentLang: string = "fr", metric: MetricType = "projects"): ProcessedPositioningData {
  if (!data || !data.successful || !data.successful.countries) {
    return { countries: [], selectedCountry: null, metric, avgTop10: 0, avgAll: 0, selectedRank: 0, total: 0, nbCountries: 0, leader: null, runnerUp: null };
  }

  const countries = data.successful.countries;

  const selectedCountry = countries.find((c) => c.country_code === countryCode) || null;

  const getValue = (c: CountryData) => getMetricValue(c, metric);

  const sortedCountries = [...countries].sort((a, b) => getValue(b) - getValue(a));

  const top10 = sortedCountries.slice(0, 10);
  const avgTop10 = top10.length > 0 ? top10.reduce((sum, c) => sum + getValue(c), 0) / top10.length : 0;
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

/**
 * Valeurs des placeholders des commentaires et clés de lecture
 * {country} : nom avec article ("la France" / "France"), {countryName} : nom simple
 * {rank}, {nbCountries}, {value}, {share}, {ratioAll}, {avgTop10}, {avgAll}
 * {first}, {firstValue}, {second}, {secondValue}, {gap}
 */
export function getTextVars(processedData: ProcessedPositioningData, countryCode: string, lang: Lang): Record<string, string> {
  const { selectedCountry, leader, runnerUp, selectedRank, total, nbCountries, metric, avgTop10, avgAll } = processedData;

  // Nombres entiers pour les effectifs (moyennes arrondies)
  const format = (v: number) => (metric === "funding" ? formatToMillionsLang(v, lang, 1) : formatNumberLang(Math.round(v), lang));
  const name = (c: CountryData | null) => (c ? (lang === "fr" ? c.country_name_fr : c.country_name_en) : "");
  // Article en minuscule en milieu de phrase ("la France", "l'Allemagne", "the Netherlands")
  const lowerArticle = (text: string) => text.replace(/^(La |Le |Les |L'|L’|The )/, (article) => article.toLowerCase());
  const nameWithArticle = (c: CountryData | null) => (c ? lowerArticle(getCountryNameWithArticle(c.country_code, lang, name(c))) : "");

  const value = selectedCountry ? getMetricValue(selectedCountry, metric) : 0;
  const firstValue = leader ? getMetricValue(leader, metric) : 0;
  const secondValue = runnerUp ? getMetricValue(runnerUp, metric) : 0;
  const gap = selectedRank === 1 ? value - secondValue : firstValue - value;

  return {
    country: lowerArticle(getCountryNameWithArticle(countryCode, lang, name(selectedCountry))),
    countryName: name(selectedCountry),
    rank: getOrdinal(selectedRank, lang),
    nbCountries: String(nbCountries),
    value: format(value),
    share: formatToPercentLang(total > 0 ? (value / total) * 100 : 0, lang),
    ratioAll: (avgAll > 0 ? value / avgAll : 0).toLocaleString(lang === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: 1 }),
    avgTop10: format(avgTop10),
    avgAll: format(avgAll),
    first: nameWithArticle(leader),
    firstValue: format(firstValue),
    second: nameWithArticle(runnerUp),
    secondValue: format(secondValue),
    gap: format(gap),
  };
}

// Valeur du tableau : M€ pour les financements, effectif sinon
const formatCell = (v: number, metric: MetricType) => (metric === "funding" ? `${(v / 1_000_000).toFixed(1)} M€` : String(v));
// Part en % du total
const formatShare = (v: number, total: number, lang: string) => formatToPercentLang(total > 0 ? (v / total) * 100 : 0, lang as Lang);

/**
 * Génère le tableau de données pour l'accessibilité
 */
export function renderDataTable(processedData: ProcessedPositioningData, currentLang: string = "fr"): React.JSX.Element {
  const { metric, total } = processedData;
  const headers = [getI18nLabel(i18n, "rank", currentLang), getI18nLabel(i18n, "country", currentLang), getI18nLabel(i18n, `y-axis-${metric}`, currentLang), getI18nLabel(i18n, "share", currentLang)];

  return (
    <table className="fr-table">
      <thead>
        <tr>
          {headers.map((header, i) => (
            <th key={i} scope="col">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {processedData.countries.map((country, index) => (
          <tr key={country.code} style={country.isSelected ? { fontWeight: "bold" } : {}}>
            <td>{country.isSelected ? processedData.selectedRank : index + 1}</td>
            <td>{country.name}</td>
            <td>{formatCell(country.value, metric)}</td>
            <td>{formatShare(country.value, total, currentLang)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr style={{ fontWeight: "bold" }}>
          <td />
          <td>{getI18nLabel(i18n, "all_countries", currentLang)}</td>
          <td>{formatCell(total, metric)}</td>
          <td>{formatShare(total, total, currentLang)}</td>
        </tr>
      </tfoot>
    </table>
  );
}