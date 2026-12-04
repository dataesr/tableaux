import { formatNumber, formatToRates, formatCurrency, formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { getData, DestinationChartItem } from "./query";
import { getI18nLabel } from "../../../../../../utils";
import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useState } from "react";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { EPChartsSources } from "../../../../config.js";
import i18nGlobal from "../../../../i18n-global.json";
import i18n from "./i18n.json";
import OptionsFunding from "./options-funding";
import OptionsProjects from "./options";

interface DestinationChartProps {
  countryCode?: string;
  callYear?: string;
  currentLang?: string;
}

// Graph projets désactivé
/*
const configProjects = {
  id: "ercDestinationChartProjects",
  idQuery: "ercDestinationChart",
  comment: {
    fr: <>{i18n["comment-projects"].fr}</>,
    en: <>{i18n["comment-projects"].en}</>,
  },
  readingKey: {
    fr: <>{i18n["readingKey-projects"].fr}</>,
    en: <>{i18n["readingKey-projects"].en}</>,
  },
  sources: EPChartsSources,
  title: i18n["title-projects"],
  integrationURL: "/european-projects/components/pages/erc/charts/destination-chart",
};
*/

const configFunding = {
  id: "ercDestinationChartFunding",
  idQuery: "ercDestinationChart",
  comment: {
    fr: <>{i18n["comment-funding"].fr}</>,
    en: <>{i18n["comment-funding"].en}</>,
  },
  sources: EPChartsSources,
  title: i18n["title-funding"],
  integrationURL: "/european-projects/components/pages/erc/charts/destination-chart-funding",
};

const configPIs = {
  id: "ercDestinationChartPIs",
  idQuery: "ercDestinationChart",
  comment: {
    fr: <>{i18n["comment-pi"].fr}</>,
    en: <>{i18n["comment-pi"].en}</>,
  },
  sources: EPChartsSources,
  title: i18n["title-pi"],
};

// Remplace les placeholders {xxx} et met en gras les **xxx**
function renderReadingKey(template: string, values: Record<string, string>) {
  const text = template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "").replace(/\s+/g, " ");
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}</>;
}

// Adjectif du pays (masculin singulier : "un établissement français")
function getAdjMasc(countryCode: string, lang: "fr" | "en") {
  if (!countryCode) return "";
  return getCountryAdjectives(countryCode, lang).m;
}

// Clé de lecture décrite à partir du premier type de financement (ordre destination_sort)
function readingKeyFunding(data: DestinationChartItem[], countryCode: string) {
  const sortedData = [...data].sort((a, b) => a.destination_sort.localeCompare(b.destination_sort, undefined, { numeric: true }));
  const item = sortedData.find((d) => (d.evaluated?.total_funding_project || 0) > 0);
  if (!item) return { fr: <></>, en: <></> };

  const requested = item.evaluated?.total_funding_project || 0;
  const secured = item.successful?.total_funding_project || 0;
  const rate = (secured / requested) * 100;

  const build = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-funding"][lang], {
      name: item.destination_name_en,
      adj: getAdjMasc(countryCode, lang),
      requested: formatToMillionsLang(requested, lang),
      secured: formatToMillionsLang(secured, lang),
      rate: formatToPercentLang(rate, lang),
    });

  return { fr: build("fr"), en: build("en") };
}

function readingKeyPIs(data: DestinationChartItem[], countryCode: string) {
  const sortedData = [...data].sort((a, b) => a.destination_sort.localeCompare(b.destination_sort, undefined, { numeric: true }));
  const item = sortedData.find((d) => (d.evaluated?.total_pi || 0) > 0);
  if (!item) return { fr: <></>, en: <></> };

  const evaluated = item.evaluated?.total_pi || 0;
  const successful = item.successful?.total_pi || 0;
  const rate = (successful / evaluated) * 100;

  const build = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-pi"][lang], {
      name: item.destination_name_en,
      adj: getAdjMasc(countryCode, lang),
      evaluated: formatNumberLang(evaluated, lang),
      successful: formatNumberLang(successful, lang),
      rate: formatToPercentLang(rate, lang),
    });

  return { fr: build("fr"), en: build("en") };
}

function useGetParams() {
  const [searchParams] = useSearchParams();

  const params: string[] = [];

  const countryCode = searchParams.get("country_code") || "";
  if (countryCode) {
    params.push(`country_code=${countryCode}`);
  }

  const rangeOfYears = searchParams.get("range_of_years");
  if (rangeOfYears) {
    const [startYear, endYear] = rangeOfYears.split("-").map(Number);
    const years: string[] = [];
    for (let year = startYear; year <= endYear; year++) {
      years.push(year.toString());
    }
    params.push(`call_year=${years.join(",")}`);
  }

  const currentLang: "fr" | "en" = searchParams.get("language") === "en" ? "en" : "fr";

  return { params: params.join("&"), currentLang, countryCode };
}

// Graph projets désactivé
/*
function renderDataTableProjects(data: DestinationChartItem[], currentLang: "fr" | "en") {
  const sortedData = [...data].sort((a, b) => a.destination_sort.localeCompare(b.destination_sort, undefined, { numeric: true }));

  return (
    <table className="fr-table">
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "funding-type", currentLang)}</th>
          <th>{getI18nLabel(i18n, "evaluated-projects", currentLang)}</th>
          <th>{getI18nLabel(i18n, "successful-projects", currentLang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", currentLang)}</th>
        </tr>
      </thead>
      <tbody>
        {sortedData.map((item) => {
          const evaluated = item.evaluated?.total_projects || 0;
          const successful = item.successful?.total_projects || 0;
          const successRate = evaluated > 0 ? successful / evaluated : 0;

          return (
            <tr key={item.destination_code}>
              <td>{item.destination_name_en}</td>
              <td>{formatNumber(evaluated)}</td>
              <td>{formatNumber(successful)}</td>
              <td>{formatToRates(successRate)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
*/

function renderDataTableFunding(data: DestinationChartItem[], currentLang: "fr" | "en") {
  const sortedData = [...data].sort((a, b) => a.destination_sort.localeCompare(b.destination_sort, undefined, { numeric: true }));

  return (
    <table className="fr-table">
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "funding-type", currentLang)}</th>
          <th>{getI18nLabel(i18n, "requested-funding", currentLang)}</th>
          <th>{getI18nLabel(i18n, "obtained-funding", currentLang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", currentLang)}</th>
        </tr>
      </thead>
      <tbody>
        {sortedData.map((item) => {
          const evaluated = item.evaluated?.total_funding_project || 0;
          const successful = item.successful?.total_funding_project || 0;
          const successRate = evaluated > 0 ? successful / evaluated : 0;

          return (
            <tr key={item.destination_code}>
              <td>{item.destination_name_en}</td>
              <td>{formatCurrency(evaluated)}</td>
              <td>{formatCurrency(successful)}</td>
              <td>{formatToRates(successRate)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function renderDataTablePIs(data: DestinationChartItem[], currentLang: "fr" | "en") {
  const sortedData = [...data].sort((a, b) => a.destination_sort.localeCompare(b.destination_sort, undefined, { numeric: true }));

  return (
    <table className="fr-table">
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "funding-type", currentLang)}</th>
          <th>{getI18nLabel(i18n, "evaluated-pis", currentLang)}</th>
          <th>{getI18nLabel(i18n, "successful-pis", currentLang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", currentLang)}</th>
        </tr>
      </thead>
      <tbody>
        {sortedData.map((item) => (
          <tr key={item.destination_code}>
            <td>{item.destination_name_en}</td>
            <td>{formatNumber(item.evaluated?.total_pi || 0)}</td>
            <td>{formatNumber(item.successful?.total_pi || 0)}</td>
            <td>{formatToRates((item.evaluated?.total_pi || 0) > 0 ? (item.successful?.total_pi || 0) / (item.evaluated?.total_pi || 0) : 0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type DestinationViewMode = "projects" | "pi";

export function DestinationChartProjects({ countryCode: propCountryCode, callYear: propCallYear, currentLang: propLang, viewMode = "pi" }: DestinationChartProps & { viewMode?: DestinationViewMode }) {
  const { params: urlParams, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang: "fr" | "en" = (propLang || urlLang) === "en" ? "en" : "fr";
  const countryCode = propCountryCode || urlCountryCode;

  // Construire les params soit depuis les props soit depuis l'URL
  let params = urlParams;
  if (propCountryCode || propCallYear) {
    const customParams: string[] = [];
    if (propCountryCode) customParams.push(`country_code=${propCountryCode}`);
    if (propCallYear) customParams.push(`call_year=${propCallYear}`);
    params = customParams.join("&");
  }

  const { data, isLoading } = useQuery({
    queryKey: [configPIs.idQuery, params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const config = { ...configPIs, readingKey: readingKeyPIs(data, countryCode) }; // graph projets désactivé : viewMode === "pi" ? configPIs : configProjects
  const options = OptionsProjects({ data, currentLang, viewMode });

  if (!options) return null;

  return (
    <div className="fr-my-3w chart-container chart-container--default">
      <ChartWrapper key={config.id} config={config} options={options} renderData={() => renderDataTablePIs(data, currentLang)} />
    </div>
  );
}

export function DestinationChartFunding({ countryCode: propCountryCode, callYear: propCallYear, currentLang: propLang }: DestinationChartProps) {
  const { params: urlParams, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang: "fr" | "en" = (propLang || urlLang) === "en" ? "en" : "fr";
  const countryCode = propCountryCode || urlCountryCode;

  // Construire les params soit depuis les props soit depuis l'URL
  let params = urlParams;
  if (propCountryCode || propCallYear) {
    const customParams: string[] = [];
    if (propCountryCode) customParams.push(`country_code=${propCountryCode}`);
    if (propCallYear) customParams.push(`call_year=${propCallYear}`);
    params = customParams.join("&");
  }

  const { data, isLoading } = useQuery({
    queryKey: [configFunding.idQuery, params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const options = OptionsFunding({ data, currentLang });

  if (!options) return null;

  return (
    <div className="fr-my-3w chart-container chart-container--default">
      <ChartWrapper config={{ ...configFunding, readingKey: readingKeyFunding(data, countryCode) }} options={options} renderData={() => renderDataTableFunding(data, currentLang)} />
    </div>
  );
}

type ViewMode = "funding" | "pi"; // graph projets désactivé : "projects" | "funding" | "pi"

interface DestinationChartWithSelectorProps {
  countryCode?: string;
  callYear?: string;
  currentLang?: string;
}

export default function DestinationChart({ countryCode, callYear, currentLang: propLang }: DestinationChartWithSelectorProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("pi");
  const [searchParams] = useSearchParams();
  const currentLang: "fr" | "en" = (propLang || searchParams.get("language")) === "en" ? "en" : "fr";

  return (
    <div className="fr-my-3w">
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "1rem" }}>
        <SegmentedControl className="fr-segmented--sm" name="destination-chart-view-mode">
          <SegmentedElement checked={viewMode === "pi"} label={getI18nLabel(i18nGlobal, "pi", currentLang)} onClick={() => setViewMode("pi")} value="pi" />
          <SegmentedElement checked={viewMode === "funding"} label={getI18nLabel(i18nGlobal, "total-fund-eur", currentLang)} onClick={() => setViewMode("funding")} value="funding" />
          {/* Graph projets désactivé */}
          {/* <SegmentedElement checked={viewMode === "projects"} label={getI18nLabel(i18nGlobal, "projects", currentLang)} onClick={() => setViewMode("projects")} value="projects" /> */}
        </SegmentedControl>
      </div>
      {viewMode !== "funding" ? (
        <DestinationChartProjects countryCode={countryCode} callYear={callYear} currentLang={currentLang} viewMode={viewMode} />
      ) : (
        <DestinationChartFunding countryCode={countryCode} callYear={callYear} currentLang={currentLang} />
      )}
    </div>
  );
}