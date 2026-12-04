import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";

import { getData, PanelDetailItem } from "./query";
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

interface PanelDetailChartProps {
  countryCode?: string;
  callYear?: string;
  currentLang?: string;
}

// Variables CSS pour les couleurs de domaine
const DOMAIN_CSS_VARS: Record<string, string> = {
  LS: "var(--erc-domain-ls-color)",
  PE: "var(--erc-domain-pe-color)",
  SH: "var(--erc-domain-sh-color)",
};

// Ordre des domaines
const DOMAIN_ORDER = ["LS", "PE", "SH"];

// Fonction de tri naturel
function naturalSortPanelId(a: string, b: string): number {
  const regex = /^([A-Z]+)(\d+)$/;
  const matchA = a.match(regex);
  const matchB = b.match(regex);

  if (matchA && matchB) {
    const prefixCompare = matchA[1].localeCompare(matchB[1]);
    if (prefixCompare !== 0) return prefixCompare;
    return parseInt(matchA[2], 10) - parseInt(matchB[2], 10);
  }
  return a.localeCompare(b);
}

// Graph projets désactivé
/*
const configProjects = {
  id: "ercPanelDetailChartProjects",
  idQuery: "ercPanelDetailChart",
  comment: {
    fr: <>{i18n["comment-projects"].fr}</>,
    en: <>{i18n["comment-projects"].en}</>,
  },
  readingKey: {
    fr: <>{i18n["readingKey-projects"].fr}</>,
    en: <>{i18n["readingKey-projects"].en}</>,
  },
  sources: EPChartsSources,
  integrationURL: "/european-projects/components/pages/erc/charts/panel-detail-chart",
};
*/

const configFunding = {
  id: "ercPanelDetailChartFunding",
  idQuery: "ercPanelDetailChart",
  comment: {
    fr: <>{i18n["comment-funding"].fr}</>,
    en: <>{i18n["comment-funding"].en}</>,
  },
  sources: EPChartsSources,
  integrationURL: "/european-projects/components/pages/erc/charts/panel-detail-chart-funding",
};

const configPIs = {
  id: "ercPanelDetailChartPIs",
  idQuery: "ercPanelDetailChart",
  comment: {
    fr: <>{i18n["comment-pi"].fr}</>,
    en: <>{i18n["comment-pi"].en}</>,
  },
  sources: EPChartsSources,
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

// Panels du domaine, triés par ordre naturel
function getDomainPanels(data: PanelDetailItem[], domain: string) {
  return data.filter((item) => item.domaine_scientifique === domain).sort((a, b) => naturalSortPanelId(a.panel_id, b.panel_id));
}

// Clé de lecture décrite à partir du premier panel du domaine
function readingKeyFunding(data: PanelDetailItem[], domain: string, countryCode: string) {
  const item = getDomainPanels(data, domain).find((d) => (d.evaluated?.total_funding_project || 0) > 0);
  if (!item) return { fr: <></>, en: <></> };

  const requested = item.evaluated?.total_funding_project || 0;
  const secured = item.successful?.total_funding_project || 0;
  const rate = (secured / requested) * 100;

  const build = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-funding"][lang], {
      name: `${item.panel_id} (${item.panel_name})`,
      adj: getAdjMasc(countryCode, lang),
      requested: formatToMillionsLang(requested, lang),
      secured: formatToMillionsLang(secured, lang),
      rate: formatToPercentLang(rate, lang),
    });

  return { fr: build("fr"), en: build("en") };
}

function readingKeyPIs(data: PanelDetailItem[], domain: string, countryCode: string) {
  const item = getDomainPanels(data, domain).find((d) => (d.evaluated?.total_pi || 0) > 0);
  if (!item) return { fr: <></>, en: <></> };

  const evaluated = item.evaluated?.total_pi || 0;
  const successful = item.successful?.total_pi || 0;
  const rate = (successful / evaluated) * 100;

  const build = (lang: "fr" | "en") =>
    renderReadingKey(i18n["readingKey-pi"][lang], {
      name: `${item.panel_id} (${item.panel_name})`,
      adj: getAdjMasc(countryCode, lang),
      evaluated: formatNumberLang(evaluated, lang),
      successful: formatNumberLang(successful, lang),
      rate: formatToPercentLang(rate, lang),
    });

  return { fr: build("fr"), en: build("en") };
}

// Titre avec le nom du domaine
function titleWithDomain(key: "title-projects" | "title-funding" | "title-pi", domainName: string) {
  return {
    fr: i18n[key].fr.replace("{domain}", domainName),
    en: i18n[key].en.replace("{domain}", domainName),
  };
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
function renderDataTableProjects(data: PanelDetailItem[], domain: string, currentLang: "fr" | "en") {
  const filteredData = getDomainPanels(data, domain);

  return (
    <table className="fr-table">
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "panel", currentLang)}</th>
          <th>{getI18nLabel(i18n, "panel-name", currentLang)}</th>
          <th>{getI18nLabel(i18n, "evaluated-projects", currentLang)}</th>
          <th>{getI18nLabel(i18n, "successful-projects", currentLang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", currentLang)}</th>
        </tr>
      </thead>
      <tbody>
        {filteredData.map((item) => {
          const evaluated = item.evaluated?.total_projects || 0;
          const successful = item.successful?.total_projects || 0;
          const successRate = evaluated > 0 ? successful / evaluated : 0;

          return (
            <tr key={item.panel_id}>
              <td>{item.panel_id}</td>
              <td>{item.panel_name}</td>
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

function renderDataTableFunding(data: PanelDetailItem[], domain: string, currentLang: "fr" | "en") {
  const filteredData = getDomainPanels(data, domain);

  return (
    <table className="fr-table">
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "panel", currentLang)}</th>
          <th>{getI18nLabel(i18n, "panel-name", currentLang)}</th>
          <th>{getI18nLabel(i18n, "requested-funding", currentLang)}</th>
          <th>{getI18nLabel(i18n, "obtained-funding", currentLang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", currentLang)}</th>
        </tr>
      </thead>
      <tbody>
        {filteredData.map((item) => {
          const requested = item.evaluated?.total_funding_project || 0;
          const obtained = item.successful?.total_funding_project || 0;
          const successRate = requested > 0 ? obtained / requested : 0;

          return (
            <tr key={item.panel_id}>
              <td>{item.panel_id}</td>
              <td>{item.panel_name}</td>
              <td>{formatCurrency(requested)}</td>
              <td>{formatCurrency(obtained)}</td>
              <td>{formatToRates(successRate)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function renderDataTablePIs(data: PanelDetailItem[], domain: string, currentLang: "fr" | "en") {
  const filteredData = getDomainPanels(data, domain);

  return (
    <table className="fr-table">
      <thead>
        <tr>
          <th>{getI18nLabel(i18n, "panel", currentLang)}</th>
          <th>{getI18nLabel(i18n, "panel-name", currentLang)}</th>
          <th>{getI18nLabel(i18n, "evaluated-pis", currentLang)}</th>
          <th>{getI18nLabel(i18n, "successful-pis", currentLang)}</th>
          <th>{getI18nLabel(i18n, "success-rate", currentLang)}</th>
        </tr>
      </thead>
      <tbody>
        {filteredData.map((item) => (
          <tr key={item.panel_id}>
            <td>{item.panel_id}</td>
            <td>{item.panel_name}</td>
            <td>{formatNumber(item.evaluated?.total_pi || 0)}</td>
            <td>{formatNumber(item.successful?.total_pi || 0)}</td>
            <td>{formatToRates((item.evaluated?.total_pi || 0) > 0 ? (item.successful?.total_pi || 0) / (item.evaluated?.total_pi || 0) : 0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type ViewMode = "funding" | "pi"; // graph projets désactivé : "projects" | "funding" | "pi"

export default function PanelDetailChart({ countryCode: propCountryCode, callYear: propCallYear, currentLang: propLang }: PanelDetailChartProps) {
  const [selectedDomain, setSelectedDomain] = useState<string>("LS");
  const [viewMode, setViewMode] = useState<ViewMode>("pi");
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
    queryKey: ["ercPanelDetailChart", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  // Vérifier quels domaines ont des données
  const availableDomains = DOMAIN_ORDER.filter((domain) => data.some((item) => item.domaine_scientifique === domain));

  if (availableDomains.length === 0) return null;

  // S'assurer que le domaine sélectionné est disponible
  const effectiveDomain = availableDomains.includes(selectedDomain) ? selectedDomain : availableDomains[0];

  // Libellé du domaine depuis la source
  const getDomainName = (domain: string) => data.find((item) => item.domaine_scientifique === domain)?.domaine_name_scientifique || domain;
  const domainName = getDomainName(effectiveDomain);

  // graph projets désactivé : viewMode === "projects" ? configProjects : ...
  const config =
    viewMode === "funding"
      ? { ...configFunding, title: titleWithDomain("title-funding", domainName), readingKey: readingKeyFunding(data, effectiveDomain, countryCode) }
      : { ...configPIs, title: titleWithDomain("title-pi", domainName), readingKey: readingKeyPIs(data, effectiveDomain, countryCode) };
  const options = viewMode === "funding" ? OptionsFunding({ data, domain: effectiveDomain, currentLang }) : OptionsProjects({ data, domain: effectiveDomain, currentLang, viewMode });

  if (!options) return null;

  return (
    <div className="fr-my-3w">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem" }}>
        {/* Sélecteur de domaine */}
        <SegmentedControl className="fr-segmented--sm" name="panel-detail-domain">
          {availableDomains.map((domain) => {
            const domainColor = DOMAIN_CSS_VARS[domain];
            return (
              <SegmentedElement
                key={domain}
                checked={effectiveDomain === domain}
                label={getDomainName(domain)}
                onClick={() => setSelectedDomain(domain)}
                value={domain}
                style={effectiveDomain === domain ? { backgroundColor: domainColor, color: "white", borderColor: domainColor } : {}}
              />
            );
          })}
        </SegmentedControl>

        {/* Sélecteur PI/financements */}
        <SegmentedControl className="fr-segmented--sm" name="panel-detail-view-mode">
          <SegmentedElement checked={viewMode === "pi"} label={getI18nLabel(i18nGlobal, "pi", currentLang)} onClick={() => setViewMode("pi")} value="pi" />
          <SegmentedElement checked={viewMode === "funding"} label={getI18nLabel(i18n, "funding", currentLang)} onClick={() => setViewMode("funding")} value="funding" />
          {/* Graph projets désactivé */}
          {/* <SegmentedElement checked={viewMode === "projects"} label={getI18nLabel(i18nGlobal, "projects", currentLang)} onClick={() => setViewMode("projects")} value="projects" /> */}
        </SegmentedControl>
      </div>

      <div className="chart-container chart-container--default">
        <ChartWrapper
          key={config.id}
          config={config}
          options={options}
          renderData={() => (viewMode === "funding" ? renderDataTableFunding(data, effectiveDomain, currentLang) : renderDataTablePIs(data, effectiveDomain, currentLang))}
        />
      </div>
    </div>
  );
}