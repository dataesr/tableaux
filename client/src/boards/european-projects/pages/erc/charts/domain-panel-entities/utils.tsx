import { useSearchParams } from "react-router-dom";
import { getI18nLabel } from "../../../../../../utils";
import { formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { fillPlaceholders } from "../../../../utils/levelsGet";
import { isEjoParam } from "../../../../utils/params";
import { rangeOfYearsToApiFormat } from "../../url-utils";
import type { ErcDomainPanelEntitiesData, ErcEntityData } from "./query";
import i18n from "./i18n.json";

export type MetricType = "pi" | "projects" | "funding";

export function useGetParams() {
  const [searchParams] = useSearchParams();
  const params: string[] = [];

  const countryCode = searchParams.get("country_code") || "FRA";
  params.push(`country_code=${countryCode}`);

  const rangeOfYears = searchParams.get("range_of_years");
  const callYear = rangeOfYearsToApiFormat(rangeOfYears);
  if (callYear) params.push(`call_year=${callYear}`);

  const currentLang = (searchParams.get("language") || "fr") as "fr" | "en";

  if (searchParams.has("isEjo")) {
    params.push(isEjoParam());
  }

  return { params: params.join("&"), currentLang, countryCode };
}

// Valeur d'un établissement et total de tous les établissements pour la métrique choisie
export const getMetricValue = (item: ErcEntityData, metric: MetricType) => (metric === "pi" ? item.total_pi : metric === "projects" ? item.total_projects : item.total_fund_eur) ?? 0;
export const getMetricTotal = (data: ErcDomainPanelEntitiesData, metric: MetricType) => (metric === "pi" ? data.total_pi : metric === "projects" ? data.total_projects : data.total_fund_eur) ?? 0;
// M€ pour les financements, effectif sinon
export const formatCell = (v: number, metric: MetricType, lang: "fr" | "en") => (metric === "funding" ? formatToMillionsLang(v, lang) : String(Math.round(v)));
// Part en % du total
export const formatShare = (v: number, total: number, lang: "fr" | "en") => formatToPercentLang(total > 0 ? (v / total) * 100 : 0, lang);

export function renderDataTable(data: ErcDomainPanelEntitiesData, total: number, totalCount: number, metric: MetricType, currentLang: "fr" | "en") {
  if (!data?.list?.length) return null;
  const headers = [getI18nLabel(i18n, "rank", currentLang), getI18nLabel(i18n, "institution", currentLang), getI18nLabel(i18n, metric, currentLang), getI18nLabel(i18n, "share", currentLang)];

  const rows = data.list.map((item, i) => [String(i + 1), item.acronym || item.name, formatCell(getMetricValue(item, metric), metric, currentLang), formatShare(getMetricValue(item, metric), total, currentLang)]);

  return (
    <table className="fr-table fr-table--sm">
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h} scope="col">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr style={{ fontWeight: "bold" }}>
          <td />
          <td>{fillPlaceholders(getI18nLabel(i18n, "all-institutions", currentLang), { count: totalCount })}</td>
          <td>{formatCell(total, metric, currentLang)}</td>
          <td>{formatShare(total, total, currentLang)}</td>
        </tr>
      </tfoot>
    </table>
  );
}