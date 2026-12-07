import { useSearchParams } from "react-router-dom";
import { getI18nLabel } from "../../../../../../utils";
import { getCssColor } from "../../../../../../utils/colors";
import { isEjoParam } from "../../../../utils/params";
import type { EvolutionMetric, EvolutionRatio } from "../evolution-fundings/query";
import type { EvolutionPanelData, EvolutionPanelItem } from "./query";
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

export interface ProcessedEvolutionPanelData {
  years: string[];
  weightSeries: { name: string; color: string; data: (number | null)[]; ratios: (EvolutionRatio | null)[] }[];
  successRateSeries: { name: string; color: string; data: (number | null)[]; ratios: (EvolutionRatio | null)[] }[];
}

/**
 * Calcule le poids des projets et le taux de succès par domaine scientifique
 */
export function processEvolutionPanelData(data: EvolutionPanelData, metric: EvolutionMetric = "funding"): ProcessedEvolutionPanelData {
  if (!data || !data.country || !data.total) {
    return { years: [], weightSeries: [], successRateSeries: [] };
  }

  // Valeur selon l'indicateur
  const getValue = (item: EvolutionPanelItem) => (metric === "funding" ? item.total_funding : item.total_involved);

  // Récupérer toutes les années uniques triées
  const allYears = new Set<string>();
  [...data.country.successful, ...data.total.successful].forEach((item) => {
    allYears.add(item.call_year);
  });
  const years = Array.from(allYears).sort();

  // Libellé de chaque panel tiré de la source (panel_name, non traduit), tri par panel_id
  const panelMap = new Map<string, string>();
  [...data.country.successful, ...data.total.successful].forEach((item) => {
    if (!panelMap.has(item.panel_id)) panelMap.set(item.panel_id, item.panel_name || item.panel_id);
  });
  const panels = Array.from(panelMap.keys()).sort();

  // Créer des maps pour accès rapide
  const createDataMap = (items: EvolutionPanelItem[]) => {
    const map = new Map<string, EvolutionPanelItem>();
    items.forEach((item) => {
      map.set(`${item.call_year}-${item.panel_id}`, item);
    });
    return map;
  };

  const countrySuccessfulMap = createDataMap(data.country.successful);
  const countryEvaluatedMap = createDataMap(data.country.evaluated);
  const totalSuccessfulMap = createDataMap(data.total.successful);

  // Rapport numérateur / dénominateur en %, arrondi à 1 décimale
  const getRatio = (numeratorItem?: EvolutionPanelItem, denominatorItem?: EvolutionPanelItem): EvolutionRatio | null => {
    if (!numeratorItem || !denominatorItem || getValue(denominatorItem) === 0) return null;
    const numerator = getValue(numeratorItem);
    const denominator = getValue(denominatorItem);
    return { value: Math.round((numerator / denominator) * 1000) / 10, numerator, denominator };
  };

  const buildSeries = (getItems: (year: string, panelCode: string) => [EvolutionPanelItem | undefined, EvolutionPanelItem | undefined]) =>
    panels
      .map((panelCode) => {
        const ratios = years.map((year) => getRatio(...getItems(year, panelCode)));

        return {
          name: panelMap.get(panelCode) || panelCode,
          color: getCssColor(`msca-panel-${panelCode.toLowerCase()}-color`),
          data: ratios.map((ratio) => (ratio ? ratio.value : null)),
          ratios,
        };
      })
      // Retirer les panels sans aucune valeur pour le pays
      .filter((serie) => serie.data.some((point) => point !== null));

  // Poids = pays lauréat / total européen lauréat
  const weightSeries = buildSeries((year, panelCode) => [countrySuccessfulMap.get(`${year}-${panelCode}`), totalSuccessfulMap.get(`${year}-${panelCode}`)]);

  // Taux de succès = pays lauréat / pays évalué
  const successRateSeries = buildSeries((year, panelCode) => [countrySuccessfulMap.get(`${year}-${panelCode}`), countryEvaluatedMap.get(`${year}-${panelCode}`)]);

  return { years, weightSeries, successRateSeries };
}

/**
 * Render le tableau de données pour l'export
 */
export function renderDataTable(processedData: ProcessedEvolutionPanelData, chartType: "weight" | "successRate", currentLang: string) {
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