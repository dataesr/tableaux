import { useSearchParams } from "react-router-dom";
import { isEjoParam } from "../../../../utils/params";
import { getCountryNameWithArticle } from "../../../../utils/country-mapping";
import { rangeOfYearsToApiFormat } from "../../url-utils";
import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import type { PositioningByFundingTypeData, CountryData } from "./query";
import i18n from "./i18n.json";

type MetricType = "pi" | "projects" | "funding";
type Lang = "fr" | "en";

const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

// Mêmes couleurs que le graph de positionnement global
export function getChartColors() {
  return {
    selectedCountry: getCssColor("selected-country"),
    otherCountries: getCssColor("successful-project"),
    avgTop10: css("--erc-avg-top10-color"),
    avgAll: css("--erc-avg-all-color"),
  };
}

export interface ProcessedPositioningByFundingTypeData {
  countries: {
    code: string;
    name: string;
    value: number;
    isSelected: boolean;
  }[];
  selectedCountry: CountryData | null;
  metric: MetricType;
  fundingType: string;
  // Libellé du type de financement (destination_name_en, non traduit)
  fundingTypeLabel: string;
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

  const currentLang = searchParams.get("language") || "fr";

  if (searchParams.has("isEjo")) {
    params.push(isEjoParam());
  }

  return { params: params.join("&"), currentLang, countryCode };
}

// Valeur d'un pays selon la métrique
export const getMetricValue = (c: CountryData, metric: MetricType) => (metric === "projects" ? c.total_projects : metric === "pi" ? c.total_pi : c.total_funding_project);

export function processData(data: PositioningByFundingTypeData, countryCode: string, currentLang: string = "fr", metric: MetricType = "projects", fundingType: string = "", fundingTypeLabel: string = ""): ProcessedPositioningByFundingTypeData {
  if (!data || !data.successful || !data.successful.countries) {
    return { countries: [], selectedCountry: null, metric, fundingType, fundingTypeLabel, avgTop10: 0, avgAll: 0, selectedRank: 0, total: 0, nbCountries: 0, leader: null, runnerUp: null };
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
    fundingType,
    fundingTypeLabel,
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
 * {country} : nom avec article ("la France" / "France"), {countryName} : nom simple, {fundingType} : libellé du type de financement
 * {rank}, {nbCountries}, {value}, {share}, {avgTop10}, {avgAll}
 * {first}, {firstValue}, {second}, {secondValue}
 */
export function getTextVars(processedData: ProcessedPositioningByFundingTypeData, countryCode: string, lang: Lang): Record<string, string> {
  const { selectedCountry, leader, runnerUp, selectedRank, total, nbCountries, metric, fundingTypeLabel, avgTop10, avgAll } = processedData;

  // Nombres entiers pour les effectifs (moyennes arrondies)
  const format = (v: number) => (metric === "funding" ? formatToMillionsLang(v, lang, 1) : formatNumberLang(Math.round(v), lang));
  const name = (c: CountryData | null) => (c ? (lang === "fr" ? c.country_name_fr : c.country_name_en) : "");
  // Article en minuscule en milieu de phrase ("la France", "l'Allemagne", "the Netherlands")
  const lowerArticle = (text: string) => text.replace(/^(La |Le |Les |L'|L’|The )/, (article) => article.toLowerCase());
  const nameWithArticle = (c: CountryData | null) => (c ? lowerArticle(getCountryNameWithArticle(c.country_code, lang, name(c))) : "");

  const value = selectedCountry ? getMetricValue(selectedCountry, metric) : 0;

  return {
    country: lowerArticle(getCountryNameWithArticle(countryCode, lang, name(selectedCountry))),
    countryName: name(selectedCountry),
    fundingType: fundingTypeLabel,
    rank: getOrdinal(selectedRank, lang),
    nbCountries: String(nbCountries),
    value: format(value),
    share: formatToPercentLang(total > 0 ? (value / total) * 100 : 0, lang),
    avgTop10: format(avgTop10),
    avgAll: format(avgAll),
    first: nameWithArticle(leader),
    firstValue: format(leader ? getMetricValue(leader, metric) : 0),
    second: nameWithArticle(runnerUp),
    secondValue: format(runnerUp ? getMetricValue(runnerUp, metric) : 0),
  };
}

// Valeur du tableau : M€ pour les financements, effectif sinon
const formatCell = (v: number, metric: MetricType) => (metric === "funding" ? `${(v / 1_000_000).toFixed(1)} M€` : String(v));
// Part en % du total
const formatShare = (v: number, total: number, lang: string) => formatToPercentLang(total > 0 ? (v / total) * 100 : 0, lang as Lang);

export function renderDataTable(processedData: ProcessedPositioningByFundingTypeData, currentLang: string = "fr"): React.JSX.Element {
  const { metric, total } = processedData;
  const headers = [getI18nLabel(i18n, "rank", currentLang), getI18nLabel(i18n, "country", currentLang), getI18nLabel(i18n, `y-axis-${metric}`, currentLang), getI18nLabel(i18n, "share", currentLang)];

  const rows = processedData.countries.map((c, i) => [
    String(c.isSelected ? processedData.selectedRank : i + 1),
    c.name,
    formatCell(c.value, metric),
    formatShare(c.value, total, currentLang),
  ]);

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
          <td>{getI18nLabel(i18n, "all_countries", currentLang)}</td>
          <td>{formatCell(total, metric)}</td>
          <td>{formatShare(total, total, currentLang)}</td>
        </tr>
      </tfoot>
    </table>
  );
}