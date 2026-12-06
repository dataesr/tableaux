import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { getAllData } from "./query";
import type { ErcMainEntitiesData, ErcEntityData } from "./query";
import Options from "./options";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { useChartColor } from "../../../../../../hooks/useChartColor";
import { getI18nLabel } from "../../../../../../utils";
import { formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { EPChartsSources } from "../../../../config";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";
import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";
import { rangeOfYearsToApiFormat } from "../../url-utils";
import i18n from "./i18n.json";

// Libellés dans i18n.json (clés destination-XXX)
const ERC_DESTINATIONS = ["ALL", "STG", "COG", "ADG", "POC", "SyG"];

type MetricType = "pi" | "projects" | "funding";

function useGetParams() {
  const [searchParams] = useSearchParams();
  const params: string[] = [];
  const countryCode = searchParams.get("country_code") || "FRA";
  params.push(`country_code=${countryCode}`);
  const rangeOfYears = searchParams.get("range_of_years");
  const callYear = rangeOfYearsToApiFormat(rangeOfYears);
  if (callYear) params.push(`call_year=${callYear}`);
  const currentLang = (searchParams.get("language") || "fr") as "fr" | "en";
  return { params: params.join("&"), currentLang, countryCode };
}

// Valeur d'un établissement et total de tous les établissements pour la métrique choisie
const getMetricValue = (item: ErcEntityData, metric: MetricType) => (metric === "pi" ? item.total_pi : metric === "projects" ? item.total_projects : item.total_fund_eur) ?? 0;
const getMetricTotal = (data: ErcMainEntitiesData, metric: MetricType) => (metric === "pi" ? data.total_pi : metric === "projects" ? data.total_projects : data.total_fund_eur) ?? 0;
// M€ pour les financements, effectif sinon
const formatCell = (v: number, metric: MetricType, lang: "fr" | "en") => (metric === "funding" ? formatToMillionsLang(v, lang) : String(Math.round(v)));
// Part en % du total
const formatShare = (v: number, total: number, lang: "fr" | "en") => formatToPercentLang(total > 0 ? (v / total) * 100 : 0, lang);

function renderDataTable(data: ErcMainEntitiesData, total: number, totalCount: number, metric: MetricType, currentLang: "fr" | "en") {
  const headers = [getI18nLabel(i18n, "rank", currentLang), getI18nLabel(i18n, "institution", currentLang), getI18nLabel(i18n, metric, currentLang), getI18nLabel(i18n, "share", currentLang)];

  const rows = data.list.map((item, i) => [String(i + 1), item.acronym || item.name, formatCell(getMetricValue(item, metric), metric, currentLang), formatShare(getMetricValue(item, metric), total, currentLang)]);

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

export default function ErcMainEntities() {
  const { params: urlParams, currentLang, countryCode } = useGetParams();
  const [selectedDestination, setSelectedDestination] = useState("ALL");
  const [displayLimit, setDisplayLimit] = useState(10);
  const [metric, setMetric] = useState<MetricType>("pi");
  const color = useChartColor();

  const queryParams = selectedDestination === "ALL" ? urlParams : `${urlParams}&destination_code=${selectedDestination}`;

  const { data: allData, isLoading } = useQuery({
    queryKey: ["ercMainEntities", queryParams],
    queryFn: () => getAllData(queryParams),
    enabled: !!queryParams,
  });

  const totalCount = allData?.list?.length ?? 0;
  const displayedList = allData?.list?.slice(0, displayLimit) ?? [];
  const data = allData ? { ...allData, list: displayedList } : undefined;
  const total = allData ? getMetricTotal(allData, metric) : 0;
  const first = displayedList[0];

  const isShowingAll = displayLimit >= totalCount;

  // Placeholders des textes du JSON
  const getVars = (lang: "fr" | "en") => {
    const adjM = getCountryAdjectives(countryCode, lang).m;
    return {
      limit: Math.min(displayLimit, totalCount),
      // pluriel en français (« établissements d'accueil français »), invariable en anglais
      adj: lang === "fr" && !adjM.endsWith("s") ? `${adjM}s` : adjM,
      adjSing: adjM,
      destination: selectedDestination !== "ALL" ? ` ${getI18nLabel(i18n, `destination-${selectedDestination}`, lang)}` : "",
      name: first ? first.acronym || first.name : "",
      value: first ? formatCell(getMetricValue(first, metric), metric, lang) : "",
      share: first ? formatShare(getMetricValue(first, metric), total, lang) : "",
    };
  };

  // Remplace les {placeholders} et met en gras les **xxx**
  const text = (key: string, lang: "fr" | "en") => renderBold(fillPlaceholders(getI18nLabel(i18n, key, lang), getVars(lang)));

  // Titre selon la métrique sélectionnée
  const titleKey = `${isShowingAll ? "title-all" : "title-top"}-${metric}`;
  const titleConfig = {
    fr: fillPlaceholders(getI18nLabel(i18n, titleKey, "fr"), getVars("fr")),
    en: fillPlaceholders(getI18nLabel(i18n, titleKey, "en"), getVars("en")),
    className: "fr-mt-2w fr-ml-1w",
  };

  const config = {
    id: "ercMainEntities",
    comment: {
      fr: text(`comment-${metric}`, "fr"),
      en: text(`comment-${metric}`, "en"),
    },
    readingKey: first
      ? {
          fr: text(`readingKey-${metric}`, "fr"),
          en: text(`readingKey-${metric}`, "en"),
        }
      : undefined,
    sources: EPChartsSources,
    integrationURL: "/european-projects/components/pages/erc/charts/main-entities",
  };

  return (
    <div className={`fr-mt-5w chart-container chart-container--${color}`}>
      {isLoading || !data ? (
        <DefaultSkeleton />
      ) : !data?.list?.length ? (
        <p className="fr-text--sm fr-hint-text">{getI18nLabel(i18n, "no-data", currentLang)}</p>
      ) : (
        <>
          <ChartWrapper.Title config={{ title: titleConfig, id: config.id }} currentLang={currentLang} />
          <div style={{ display: "flex", alignItems: "flex-end", gap: "1rem", flexWrap: "wrap" }} className="fr-m-1w">
            <div className="fr-select-group" style={{ flex: "1 1 auto", marginBottom: 0 }}>
              <label className="fr-label" htmlFor="erc-destination-select">
                {getI18nLabel(i18n, "funding-type", currentLang)}
              </label>
              <select
                className="fr-select"
                id="erc-destination-select"
                value={selectedDestination}
                onChange={(e) => {
                  setSelectedDestination(e.target.value);
                  setDisplayLimit(10);
                }}
              >
                {ERC_DESTINATIONS.map((code) => (
                  <option key={code} value={code}>
                    {getI18nLabel(i18n, `destination-${code}`, currentLang)}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ marginLeft: "auto", display: "flex", gap: "1rem", alignItems: "flex-end", flexWrap: "wrap" }}>
              <SegmentedControl className="fr-segmented--sm" name="erc-entities-limit">
                <SegmentedElement checked={displayLimit === 10 && !isShowingAll} label={getI18nLabel(i18n, "top-10", currentLang)} onClick={() => setDisplayLimit(10)} value="10" />
                <SegmentedElement checked={displayLimit > 10 && !isShowingAll} label={getI18nLabel(i18n, "plus-5", currentLang)} onClick={() => setDisplayLimit((prev) => Math.min(prev + 5, totalCount))} value="add5" />
                <SegmentedElement checked={isShowingAll} label={fillPlaceholders(getI18nLabel(i18n, "show-all", currentLang), { count: totalCount })} onClick={() => setDisplayLimit(totalCount)} value="all" />
              </SegmentedControl>
              <SegmentedControl className="fr-segmented--sm" name="erc-entities-metric">
                <SegmentedElement checked={metric === "pi"} label={getI18nLabel(i18n, "pi", currentLang)} onClick={() => setMetric("pi")} value="pi" />
                <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "funding", currentLang)} onClick={() => setMetric("funding")} value="funding" />
                {/* Projets désactivé */}
                {/* <SegmentedElement checked={metric === "projects"} label={getI18nLabel(i18n, "projects", currentLang)} onClick={() => setMetric("projects")} value="projects" /> */}
              </SegmentedControl>
            </div>
          </div>
          <ChartWrapper config={config} options={Options(data, currentLang, metric)} renderData={() => renderDataTable(data, total, totalCount, metric, currentLang)} />
        </>
      )}
    </div>
  );
}