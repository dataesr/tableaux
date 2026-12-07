import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";

import { getData, MscaDestinationChartItem } from "./query";
import OptionsProjects from "./options";
import OptionsFunding from "./options-funding";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getI18nLabel } from "../../../../../../utils";
import { formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { EPChartsSources } from "../../../../config.js";
import i18n from "./i18n.json";

interface DestinationChartProps {
  countryCode?: string;
  callYear?: string;
  currentLang?: string;
}

function buildParams(countryCode?: string, callYear?: string): string {
  const parts: string[] = [];
  if (countryCode) parts.push(`country_code=${countryCode}`);
  if (callYear) parts.push(`call_year=${callYear}`);
  return parts.join("&");
}

// Trier les données selon destination_sort
function sortByDestination(data: MscaDestinationChartItem[]) {
  return [...data].sort((a, b) => String(a.destination_sort).localeCompare(String(b.destination_sort), undefined, { numeric: true }));
}

// Remplace les placeholders {xxx} et met en gras les **xxx**
function renderReadingKey(template: string, values: Record<string, string>) {
  const text = template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "").replace(/\s+/g, " ");
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}</>;
}

// Adjectif du pays : m ou f, au pluriel seulement en français ("participants français", "propositions françaises")
function getAdjPlural(countryCode: string | undefined, lang: "fr" | "en", gender: "m" | "f") {
  if (!countryCode) return "";
  const adj = getCountryAdjectives(countryCode, lang)[gender];
  return lang === "fr" && !adj.endsWith("s") ? `${adj}s` : adj;
}

// Clé de lecture décrite à partir du premier type de financement (ordre destination_sort)
function readingKeyProjects(data: MscaDestinationChartItem[], countryCode?: string) {
  const item = sortByDestination(data).find((d) => (d.evaluated?.total_projects || 0) > 0);
  if (!item) return { fr: <></>, en: <></> };

  const evaluated = item.evaluated?.total_projects || 0;
  const successful = item.successful?.total_projects || 0;
  const rate = (successful / evaluated) * 100;

  const build = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-projects"][lang], {
      name: item.destination_name_en,
      adj: getAdjPlural(countryCode, lang, "f"),
      evaluated: formatNumberLang(evaluated, lang),
      successful: formatNumberLang(successful, lang),
      rate: formatToPercentLang(rate, lang),
    });

  return { fr: build("fr"), en: build("en") };
}

function readingKeyFunding(data: MscaDestinationChartItem[], countryCode?: string) {
  const item = sortByDestination(data).find((d) => (d.evaluated?.total_funding_project || 0) > 0);
  if (!item) return { fr: <></>, en: <></> };

  const requested = item.evaluated?.total_funding_project || 0;
  const secured = item.successful?.total_funding_project || 0;
  const rate = (secured / requested) * 100;

  const build = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-funding"][lang], {
      name: item.destination_name_en,
      adj: getAdjPlural(countryCode, lang, "m"),
      requested: formatToMillionsLang(requested, lang),
      secured: formatToMillionsLang(secured, lang),
      rate: formatToPercentLang(rate, lang),
    });

  return { fr: build("fr"), en: build("en") };
}

function renderDataTableProjects(data: MscaDestinationChartItem[], currentLang: string) {
  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";
  const sortedData = sortByDestination(data);
  return (
    <table className="fr-table">
      <caption>{getI18nLabel(i18n, "caption-projects", lang)}</caption>
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "funding-type", lang)}</th>
          <th>{getI18nLabel(i18n, "evaluated-projects", lang)}</th>
          <th>{getI18nLabel(i18n, "successful-projects", lang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", lang)}</th>
        </tr>
      </thead>
      <tbody>
        {sortedData.map((item) => {
          const evaluated = item.evaluated?.total_projects || 0;
          const successful = item.successful?.total_projects || 0;
          const successRate = evaluated > 0 ? (successful / evaluated) * 100 : 0;
          return (
            <tr key={item.destination_code}>
              <td>{item.destination_name_en}</td>
              <td>{formatNumberLang(evaluated, lang)}</td>
              <td>{formatNumberLang(successful, lang)}</td>
              <td>{formatToPercentLang(successRate, lang)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function renderDataTableFunding(data: MscaDestinationChartItem[], currentLang: string) {
  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";
  const sortedData = sortByDestination(data);
  return (
    <table className="fr-table">
      <caption>{getI18nLabel(i18n, "caption-funding", lang)}</caption>
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "funding-type", lang)}</th>
          <th>{getI18nLabel(i18n, "requested-funding", lang)}</th>
          <th>{getI18nLabel(i18n, "obtained-funding", lang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", lang)}</th>
        </tr>
      </thead>
      <tbody>
        {sortedData.map((item) => {
          const evaluated = item.evaluated?.total_funding_project || 0;
          const successful = item.successful?.total_funding_project || 0;
          const successRate = evaluated > 0 ? (successful / evaluated) * 100 : 0;
          return (
            <tr key={item.destination_code}>
              <td>{item.destination_name_en}</td>
              <td>{formatToMillionsLang(evaluated, lang)}</td>
              <td>{formatToMillionsLang(successful, lang)}</td>
              <td>{formatToPercentLang(successRate, lang)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function DestinationChartProjects({ countryCode, callYear, currentLang = "fr" }: DestinationChartProps) {
  const params = buildParams(countryCode, callYear);

  const { data, isLoading } = useQuery({
    queryKey: ["mscaDestinationChart", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const options = OptionsProjects({ data, currentLang });
  if (!options) return null;

  const configProjects = {
    id: "mscaDestinationChartProjects",
    // idQuery: "mscaDestinationChart",
    comment: {
      fr: <>{i18n["comment-projects"].fr}</>,
      en: <>{i18n["comment-projects"].en}</>,
    },
    readingKey: readingKeyProjects(data, countryCode),
    sources: EPChartsSources,
    title: i18n["title-projects"],
    integrationURL: "/european-projects/components/pages/msca/charts/destination-chart",
  };

  return (
    <div className="fr-my-3w chart-container chart-container--default">
      <ChartWrapper config={configProjects} options={options} renderData={() => renderDataTableProjects(data, currentLang)} />
    </div>
  );
}

function DestinationChartFunding({ countryCode, callYear, currentLang = "fr" }: DestinationChartProps) {
  const params = buildParams(countryCode, callYear);

  const { data, isLoading } = useQuery({
    queryKey: ["mscaDestinationChart", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const options = OptionsFunding({ data, currentLang });
  if (!options) return null;

  const configFunding = {
    id: "mscaDestinationChartFunding",
    // idQuery: "mscaDestinationChart",
    comment: {
      fr: <>{i18n["comment-funding"].fr}</>,
      en: <>{i18n["comment-funding"].en}</>,
    },
    readingKey: readingKeyFunding(data, countryCode),
    sources: EPChartsSources,
    title: i18n["title-funding"],
    integrationURL: "/european-projects/components/pages/msca/charts/destination-chart-funding",
  };

  return (
    <div className="fr-my-3w chart-container chart-container--default">
      <ChartWrapper config={configFunding} options={options} renderData={() => renderDataTableFunding(data, currentLang)} />
    </div>
  );
}

type ViewMode = "projects" | "funding";

export default function DestinationChart({ countryCode, callYear, currentLang: propLang }: DestinationChartProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("projects");
  const [searchParams] = useSearchParams();
  const currentLang = propLang || searchParams.get("language") || "fr";

  return (
    <div className="fr-my-3w">
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "1rem" }}>
        <SegmentedControl className="fr-segmented--sm" name="msca-destination-chart-view-mode">
          <SegmentedElement checked={viewMode === "projects"} label={getI18nLabel(i18n, "view-projects", currentLang)} onClick={() => setViewMode("projects")} value="projects" />
          <SegmentedElement checked={viewMode === "funding"} label={getI18nLabel(i18n, "view-funding", currentLang)} onClick={() => setViewMode("funding")} value="funding" />
        </SegmentedControl>
      </div>
      {viewMode === "projects" ? <DestinationChartProjects countryCode={countryCode} callYear={callYear} currentLang={currentLang} /> : <DestinationChartFunding countryCode={countryCode} callYear={callYear} currentLang={currentLang} />}
    </div>
  );
}