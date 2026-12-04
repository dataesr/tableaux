import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";

import { getData, PanelChartItem } from "./query";
import OptionsProjects from "./options";
import OptionsFunding from "./options-funding";

import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { EPChartsSources } from "../../../../config.js";

import { getI18nLabel } from "../../../../../../utils";
import { formatNumber, formatToRates, formatCurrency, formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import i18nGlobal from "../../../../i18n-global.json";
import i18n from "./i18n.json";

interface PanelChartProps {
  countryCode?: string;
  callYear?: string;
  currentLang?: string;
}

// Graph projets désactivé
/*
const configProjects = {
  id: "ercPanelChartProjects",
  idQuery: "ercPanelChart",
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
  integrationURL: "/european-projects/components/pages/erc/charts/panel-chart",
};
*/

const configFunding = {
  id: "ercPanelChartFunding",
  idQuery: "ercPanelChart",
  comment: {
    fr: <>{i18n["comment-funding"].fr}</>,
    en: <>{i18n["comment-funding"].en}</>,
  },
  sources: EPChartsSources,
  title: i18n["title-funding"],
  integrationURL: "/european-projects/components/pages/erc/charts/panel-chart-funding",
};

const configPIs = {
  id: "ercPanelChartPIs",
  idQuery: "ercPanelChart",
  comment: {
    fr: <>{i18n["comment-pi"].fr}</>,
    en: <>{i18n["comment-pi"].en}</>,
  },
  sources: EPChartsSources,
  title: i18n["title-pi"],
};

// Ordre de tri des domaines
const DOMAIN_ORDER = ["LS", "PE", "SH"];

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

// Clé de lecture décrite à partir du premier domaine (ordre DOMAIN_ORDER)
function readingKeyFunding(data: PanelChartItem[], countryCode: string) {
  const item = aggregateByDomain(data).find((d) => d.evaluatedFunding > 0);
  if (!item) return { fr: <></>, en: <></> };

  const rate = (item.successfulFunding / item.evaluatedFunding) * 100;

  const build = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-funding"][lang], {
      name: item.domainName,
      adj: getAdjMasc(countryCode, lang),
      requested: formatToMillionsLang(item.evaluatedFunding, lang),
      secured: formatToMillionsLang(item.successfulFunding, lang),
      rate: formatToPercentLang(rate, lang),
    });

  return { fr: build("fr"), en: build("en") };
}

function readingKeyPIs(data: PanelChartItem[], countryCode: string) {
  const item = aggregateByDomain(data).find((d) => d.evaluatedPIs > 0);
  if (!item) return { fr: <></>, en: <></> };

  const rate = (item.successfulPIs / item.evaluatedPIs) * 100;

  const build = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-pi"][lang], {
      name: item.domainName,
      adj: getAdjMasc(countryCode, lang),
      evaluated: formatNumberLang(item.evaluatedPIs, lang),
      successful: formatNumberLang(item.successfulPIs, lang),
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

function aggregateByDomain(data: PanelChartItem[]) {
  const validDomains = ["LS", "PE", "SH"];
  const filteredData = data.filter((item) => validDomains.includes(item.domaine_scientifique));

  const domainAggregates = new Map<
    string,
    {
      domain: string;
      domainName: string;
      evaluatedCount: number;
      successfulCount: number;
      evaluatedFunding: number;
      successfulFunding: number;
      evaluatedPIs: number;
      successfulPIs: number;
    }
  >();

  filteredData.forEach((item) => {
    const domain = item.domaine_scientifique;
    if (!domainAggregates.has(domain)) {
      domainAggregates.set(domain, {
        domain,
        domainName: item.domaine_name_scientifique,
        evaluatedCount: 0,
        successfulCount: 0,
        evaluatedFunding: 0,
        successfulFunding: 0,
        evaluatedPIs: 0,
        successfulPIs: 0,
      });
    }

    const agg = domainAggregates.get(domain)!;
    agg.evaluatedCount += item.evaluated?.total_projects || 0;
    agg.successfulCount += item.successful?.total_projects || 0;
    agg.evaluatedFunding += item.evaluated?.total_funding_project || 0;
    agg.successfulFunding += item.successful?.total_funding_project || 0;
    agg.evaluatedPIs += item.evaluated?.total_pi || 0;
    agg.successfulPIs += item.successful?.total_pi || 0;
  });

  return Array.from(domainAggregates.values()).sort((a, b) => {
    const indexA = DOMAIN_ORDER.indexOf(a.domain);
    const indexB = DOMAIN_ORDER.indexOf(b.domain);
    return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
  });
}

// Graph projets désactivé
/*
function renderDataTableProjects(data: PanelChartItem[], currentLang: "fr" | "en") {
  const sortedDomains = aggregateByDomain(data);

  return (
    <table className="fr-table">
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "scientific-domain", currentLang)}</th>
          <th>{getI18nLabel(i18n, "evaluated-projects", currentLang)}</th>
          <th>{getI18nLabel(i18n, "successful-projects", currentLang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", currentLang)}</th>
        </tr>
      </thead>
      <tbody>
        {sortedDomains.map((item) => {
          const successRate = item.evaluatedCount > 0 ? item.successfulCount / item.evaluatedCount : 0;

          return (
            <tr key={item.domain}>
              <td>{item.domainName}</td>
              <td>{formatNumber(item.evaluatedCount)}</td>
              <td>{formatNumber(item.successfulCount)}</td>
              <td>{formatToRates(successRate)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
*/

function renderDataTableFunding(data: PanelChartItem[], currentLang: "fr" | "en") {
  const sortedDomains = aggregateByDomain(data);

  return (
    <table className="fr-table">
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "scientific-domain", currentLang)}</th>
          <th>{getI18nLabel(i18n, "requested-funding", currentLang)}</th>
          <th>{getI18nLabel(i18n, "obtained-funding", currentLang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", currentLang)}</th>
        </tr>
      </thead>
      <tbody>
        {sortedDomains.map((item) => {
          const successRate = item.evaluatedFunding > 0 ? item.successfulFunding / item.evaluatedFunding : 0;

          return (
            <tr key={item.domain}>
              <td>{item.domainName}</td>
              <td>{formatCurrency(item.evaluatedFunding)}</td>
              <td>{formatCurrency(item.successfulFunding)}</td>
              <td>{formatToRates(successRate)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function renderDataTablePIs(data: PanelChartItem[], currentLang: "fr" | "en") {
  const sortedDomains = aggregateByDomain(data);

  return (
    <table className="fr-table">
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "scientific-domain", currentLang)}</th>
          <th>{getI18nLabel(i18n, "evaluated-pis", currentLang)}</th>
          <th>{getI18nLabel(i18n, "successful-pis", currentLang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", currentLang)}</th>
        </tr>
      </thead>
      <tbody>
        {sortedDomains.map((item) => (
          <tr key={item.domain}>
            <td>{item.domainName}</td>
            <td>{formatNumber(item.evaluatedPIs)}</td>
            <td>{formatNumber(item.successfulPIs)}</td>
            <td>{formatToRates(item.evaluatedPIs > 0 ? item.successfulPIs / item.evaluatedPIs : 0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type PanelProjectsView = "projects" | "pi";

export function PanelChartProjects({ countryCode: propCountryCode, callYear: propCallYear, currentLang: propLang, viewMode = "pi" }: PanelChartProps & { viewMode?: PanelProjectsView }) {
  const { params: urlParams, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang: "fr" | "en" = (propLang || urlLang) === "en" ? "en" : "fr";
  const countryCode = propCountryCode || urlCountryCode;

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

export function PanelChartFunding({ countryCode: propCountryCode, callYear: propCallYear, currentLang: propLang }: PanelChartProps) {
  const { params: urlParams, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang: "fr" | "en" = (propLang || urlLang) === "en" ? "en" : "fr";
  const countryCode = propCountryCode || urlCountryCode;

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

interface PanelChartWithSelectorProps {
  countryCode?: string;
  callYear?: string;
  currentLang?: string;
}

export default function PanelChart({ countryCode, callYear, currentLang: propLang }: PanelChartWithSelectorProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("pi");
  const [searchParams] = useSearchParams();
  const currentLang: "fr" | "en" = (propLang || searchParams.get("language")) === "en" ? "en" : "fr";

  return (
    <div className="fr-my-3w">
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "1rem" }}>
        <SegmentedControl className="fr-segmented--sm" name="panel-chart-view-mode">
          <SegmentedElement checked={viewMode === "pi"} label={getI18nLabel(i18nGlobal, "pi", currentLang)} onClick={() => setViewMode("pi")} value="pi" />
          <SegmentedElement checked={viewMode === "funding"} label={getI18nLabel(i18nGlobal, "total-fund-eur", currentLang)} onClick={() => setViewMode("funding")} value="funding" />
          {/* Graph projets désactivé */}
          {/* <SegmentedElement checked={viewMode === "projects"} label={getI18nLabel(i18nGlobal, "projects", currentLang)} onClick={() => setViewMode("projects")} value="projects" /> */}
        </SegmentedControl>
      </div>
      {viewMode === "funding" ? <PanelChartFunding countryCode={countryCode} callYear={callYear} currentLang={currentLang} /> : <PanelChartProjects countryCode={countryCode} callYear={callYear} currentLang={currentLang} viewMode={viewMode} />}
    </div>
  );
}