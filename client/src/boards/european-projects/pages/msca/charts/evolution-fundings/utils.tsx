import { useSearchParams } from "react-router-dom";
import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { formatNumberLang, formatToMillionsLang } from "../../../../../../utils/format";
import { isEjoParam } from "../../../../utils/params";
import type { EvolutionData, EvolutionItem, EvolutionMetric, EvolutionRatio } from "./query";
import i18n from "./i18n.json";

export function useGetParams() {
  const [searchParams] = useSearchParams();

  const params: string[] = [];

  // Récupérer le paramètre country_code s'il existe
  const countryCode = searchParams.get("country_code") || "FRA";
  params.push(`country_code=${countryCode}`);

  const currentLang = searchParams.get("language") || "fr";

  if (searchParams.has("isEjo")) {
    params.push(isEjoParam());
  }

  return { params: params.join("&"), currentLang, countryCode };
}

// M€ pour les financements, effectif sinon
export function formatMetricValue(value: number, metric: EvolutionMetric, lang: "fr" | "en") {
  return metric === "funding" ? formatToMillionsLang(value, lang) : formatNumberLang(value, lang);
}

export interface ProcessedEvolutionData {
  years: string[];
  weightSeries: { name: string; color: string; data: (number | null)[]; ratios: (EvolutionRatio | null)[] }[];
  successRateSeries: { name: string; color: string; data: (number | null)[]; ratios: (EvolutionRatio | null)[] }[];
}

/**
 * Calcule le poids des projets et le taux de succès
 */
export function processEvolutionData(data: EvolutionData, metric: EvolutionMetric = "funding"): ProcessedEvolutionData {
  if (!data || !data.country || !data.total) {
    return { years: [], weightSeries: [], successRateSeries: [] };
  }

  // Valeur selon l'indicateur
  const getValue = (item: EvolutionItem) => (metric === "funding" ? item.total_funding_project : item.total_involved);

  // Récupérer toutes les années uniques triées
  const allYears = new Set<string>();
  [...data.country.successful, ...data.total.successful].forEach((item) => {
    allYears.add(item.call_year);
  });
  const years = Array.from(allYears).sort();

  // Libellé (destination_name_en, non traduit) et tri (premier destination_sort renseigné) de chaque type de financement
  const destinationMap = new Map<string, { name: string; sort: string | number | null | undefined }>();
  [...data.country.successful, ...data.total.successful].forEach((item) => {
    const existing = destinationMap.get(item.destination_code);
    if (!existing) destinationMap.set(item.destination_code, { name: item.destination_name_en || item.destination_code, sort: item.destination_sort });
    else if (existing.sort == null && item.destination_sort != null) existing.sort = item.destination_sort;
  });
  // Les types sans tri passent à la fin
  const destinations = Array.from(destinationMap.keys()).sort((a, b) =>
    String(destinationMap.get(a)?.sort ?? "~").localeCompare(String(destinationMap.get(b)?.sort ?? "~"), undefined, { numeric: true }),
  );

  // Créer des maps pour accès rapide
  const createDataMap = (items: EvolutionItem[]) => {
    const map = new Map<string, EvolutionItem>();
    items.forEach((item) => {
      map.set(`${item.call_year}-${item.destination_code}`, item);
    });
    return map;
  };

  const countrySuccessfulMap = createDataMap(data.country.successful);
  const countryEvaluatedMap = createDataMap(data.country.evaluated);
  const totalSuccessfulMap = createDataMap(data.total.successful);

  // Rapport numérateur / dénominateur en %, arrondi à 1 décimale
  const getRatio = (numeratorItem?: EvolutionItem, denominatorItem?: EvolutionItem): EvolutionRatio | null => {
    if (!numeratorItem || !denominatorItem || getValue(denominatorItem) === 0) return null;
    const numerator = getValue(numeratorItem);
    const denominator = getValue(denominatorItem);
    return { value: Math.round((numerator / denominator) * 1000) / 10, numerator, denominator };
  };

  const buildSeries = (getItems: (year: string, destCode: string) => [EvolutionItem | undefined, EvolutionItem | undefined]) =>
    destinations
      .map((destCode) => {
        const ratios = years.map((year) => getRatio(...getItems(year, destCode)));

        return {
          name: destinationMap.get(destCode)?.name || destCode,
          color: getCssColor(`msca-destination-${destCode.toLowerCase()}-color`),
          data: ratios.map((ratio) => (ratio ? ratio.value : null)),
          ratios,
        };
      })
      // Retirer les types de financement sans aucune valeur pour le pays
      .filter((serie) => serie.data.some((point) => point !== null));

  // Poids = pays lauréat / total européen lauréat
  const weightSeries = buildSeries((year, destCode) => [countrySuccessfulMap.get(`${year}-${destCode}`), totalSuccessfulMap.get(`${year}-${destCode}`)]);

  // Taux de succès = pays lauréat / pays évalué
  const successRateSeries = buildSeries((year, destCode) => [countrySuccessfulMap.get(`${year}-${destCode}`), countryEvaluatedMap.get(`${year}-${destCode}`)]);

  return { years, weightSeries, successRateSeries };
}

/**
 * Render le tableau de données pour l'export
 */
export function renderDataTable(processedData: ProcessedEvolutionData, chartType: "weight" | "successRate", currentLang: string) {
  if (!processedData || processedData.years.length === 0) return null;

  const series = chartType === "weight" ? processedData.weightSeries : processedData.successRateSeries;

  return (
    <table className="fr-table">
      <caption>{getI18nLabel(i18n, `caption-${chartType}`, currentLang)}</caption>
      <thead>
        <tr>
          <th scope="col">{getI18nLabel(i18n, "year", currentLang)}</th>
          {series.map((s) => (
            <th key={s.name} scope="col">
              {s.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {processedData.years.map((year, yearIndex) => (
          <tr key={year}>
            <td>{year}</td>
            {series.map((s) => (
              <td key={`${year}-${s.name}`}>{s.data[yearIndex] !== null ? `${s.data[yearIndex]}%` : "-"}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}