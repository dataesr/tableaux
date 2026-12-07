import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getI18nLabel } from "../../../../../../utils";
import { formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import OptionsProjects from "./options";
import OptionsFunding from "./options-funding";
import { getData, MscaPanelChartItem } from "./query";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { EPChartsSources } from "../../../../config.js";
import i18n from "./i18n.json";

interface PanelChartProps {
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

function renderDataTableProjects(data: MscaPanelChartItem[], currentLang: string) {
  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";
  const sortedData = [...data].filter((d) => d.panel_id).sort((a, b) => a.panel_id.localeCompare(b.panel_id));
  return (
    <table className="fr-table">
      <caption>{getI18nLabel(i18n, "caption-projects", lang)}</caption>
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "scientific-panel", lang)}</th>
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
            <tr key={item.panel_id}>
              <td>{item.panel_name || item.panel_id}</td>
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

function renderDataTableFunding(data: MscaPanelChartItem[], currentLang: string) {
  const lang: "fr" | "en" = currentLang === "en" ? "en" : "fr";
  const sortedData = [...data].filter((d) => d.panel_id).sort((a, b) => a.panel_id.localeCompare(b.panel_id));
  return (
    <table className="fr-table">
      <caption>{getI18nLabel(i18n, "caption-funding", lang)}</caption>
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "scientific-panel", lang)}</th>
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
            <tr key={item.panel_id}>
              <td>{item.panel_name || item.panel_id}</td>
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

function PanelChartProjects({ countryCode, callYear, currentLang = "fr" }: PanelChartProps) {
  const params = buildParams(countryCode, callYear);

  const { data, isLoading } = useQuery({
    queryKey: ["mscaPanelChart", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const options = OptionsProjects({ data, currentLang });
  if (!options) return null;

  // Clé de lecture sur le premier panel du graph (tri par projets lauréats)
  const readingChoice = [...data].filter((d) => d.panel_id).sort((a, b) => (b?.successful?.total_projects ?? 0) - (a?.successful?.total_projects ?? 0))[0];
  const countryEval = readingChoice?.evaluated?.total_projects ?? 0;
  const countrySucc = readingChoice?.successful?.total_projects ?? 0;
  const successRate = countryEval > 0 ? (countrySucc / countryEval) * 100 : 0;

  const readingKey = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-projects"][lang], {
      name: readingChoice?.panel_name || readingChoice?.panel_id || "",
      adj: getAdjPlural(countryCode, lang, "f"),
      evaluated: formatNumberLang(countryEval, lang),
      successful: formatNumberLang(countrySucc, lang),
      rate: formatToPercentLang(successRate, lang),
    });

  const configProjects = {
    id: "mscaPanelChartProjects",
    // idQuery: "mscaPanelChart",
    comment: {
      fr: <>{i18n["comment-projects"].fr}</>,
      en: <>{i18n["comment-projects"].en}</>,
    },
    readingKey: {
      fr: readingKey("fr"),
      en: readingKey("en"),
    },
    sources: EPChartsSources,
    integrationURL: "/european-projects/components/pages/msca/charts/panel-chart",
    title: i18n["title-projects"],
  };

  return (
    <div className="fr-my-3w chart-container chart-container--default">
      <ChartWrapper config={configProjects} options={options} renderData={() => renderDataTableProjects(data, currentLang)} />
    </div>
  );
}

function PanelChartFunding({ countryCode, callYear, currentLang = "fr" }: PanelChartProps) {
  const params = buildParams(countryCode, callYear);

  const { data, isLoading } = useQuery({
    queryKey: ["mscaPanelChart", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const options = OptionsFunding({ data, currentLang });
  if (!options) return null;

  // Clé de lecture sur le premier panel du graph (tri par financements obtenus)
  const readingChoice = [...data].filter((d) => d.panel_id).sort((a, b) => (b?.successful?.total_funding_project ?? 0) - (a?.successful?.total_funding_project ?? 0))[0];
  const countryEval = readingChoice?.evaluated?.total_funding_project ?? 0;
  const countrySucc = readingChoice?.successful?.total_funding_project ?? 0;
  const successRate = countryEval > 0 ? (countrySucc / countryEval) * 100 : 0;

  const readingKey = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-funding"][lang], {
      name: readingChoice?.panel_name || readingChoice?.panel_id || "",
      adj: getAdjPlural(countryCode, lang, "m"),
      requested: formatToMillionsLang(countryEval, lang),
      secured: formatToMillionsLang(countrySucc, lang),
      rate: formatToPercentLang(successRate, lang),
    });

  const configFunding = {
    id: "mscaPanelChartFunding",
    // idQuery: "mscaPanelChart",
    comment: {
      fr: <>{i18n["comment-funding"].fr}</>,
      en: <>{i18n["comment-funding"].en}</>,
    },
    readingKey: {
      fr: readingKey("fr"),
      en: readingKey("en"),
    },
    sources: EPChartsSources,
    integrationURL: "/european-projects/components/pages/msca/charts/panel-chart-funding",
    title: i18n["title-funding"],
  };

  return (
    <div className="fr-my-3w chart-container chart-container--default">
      <ChartWrapper config={configFunding} options={options} renderData={() => renderDataTableFunding(data, currentLang)} />
    </div>
  );
}

type ViewMode = "projects" | "funding";

export default function PanelChart({ countryCode, callYear, currentLang: propLang }: PanelChartProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("projects");
  const [searchParams] = useSearchParams();
  const currentLang = propLang || searchParams.get("language") || "fr";

  return (
    <div className="fr-my-3w">
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "1rem" }}>
        <SegmentedControl className="fr-segmented--sm" name="msca-panel-chart-view-mode">
          <SegmentedElement
            checked={viewMode === "projects"}
            label={getI18nLabel(i18n, "view-projects", currentLang)}
            onClick={() => setViewMode("projects")}
            value="projects"
          />
          <SegmentedElement
            checked={viewMode === "funding"}
            label={getI18nLabel(i18n, "view-funding", currentLang)}
            onClick={() => setViewMode("funding")}
            value="funding"
          />
        </SegmentedControl>
      </div>
      {viewMode === "projects" ? (
        <PanelChartProjects countryCode={countryCode} callYear={callYear} currentLang={currentLang} />
      ) : (
        <PanelChartFunding countryCode={countryCode} callYear={callYear} currentLang={currentLang} />
      )}
    </div>
  );
}