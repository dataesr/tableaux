import React, { useState, useEffect } from "react";
import { useQuery, useQueries } from "@tanstack/react-query";
import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";

import { getData, getDataByPanel, getPanelsList } from "./query";
import Options, { OptionsMultiPanel } from "./options";
import {
  useGetParams,
  processData,
  processDataMultiPanel,
  renderDataTable,
  renderDataTableMultiPanel,
  getTextVars,
  getMultiPanelTextVars,
  type ProcessedPositioningByDomainData,
  type ProcessedPositioningMultiPanelData,
} from "./utils";
import i18n from "./i18n.json";
import { getI18nLabel } from "../../../../../../utils";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import "./styles.scss";

type MetricType = "pi" | "projects" | "funding";
type Lang = "fr" | "en";

interface PositioningScientificDomainChartProps {
  countryCode?: string;
  currentLang?: string;
}

// Données du graph : mode cumul (domaine entier) ou multi-panel
type ChartData = { mode: "all"; data: ProcessedPositioningByDomainData } | { mode: "panel"; data: ProcessedPositioningMultiPanelData };

const getConfig = (metric: MetricType, chartData: ChartData, countryCode: string) => {
  const isPanelMode = chartData.mode === "panel";
  const suffix = isPanelMode ? "-panel" : "";
  const idMetricPart = metric === "pi" ? "Pi" : metric === "projects" ? "Projects" : "Funding";

  const getVars = (lang: Lang) =>
    chartData.mode === "panel" ? getMultiPanelTextVars(chartData.data, countryCode, lang) : getTextVars(chartData.data, countryCode, lang);
  const vars = { fr: getVars("fr"), en: getVars("en") };

  // Remplace les {placeholders} et met en gras les **xxx**
  const text = (key: string, lang: Lang) => renderBold(fillPlaceholders(getI18nLabel(i18n, key, lang), vars[lang]));

  // Clé de lecture : variante "-leader" quand le pays est premier (comparaison avec le deuxième)
  // En multi-panel (2 panels ou plus), ajout du panel le plus fort du pays
  const { selectedRank } = chartData.data;
  const hasSelected = chartData.mode === "panel" ? selectedRank > 0 && chartData.data.selectedValue > 0 : !!chartData.data.selectedCountry;
  const readingKeyName = `reading-key-${metric}${suffix}${selectedRank === 1 ? "-leader" : ""}`;
  const showBestPanel = chartData.mode === "panel" && chartData.data.panels.length > 1;
  const readingKey = (lang: Lang) =>
    hasSelected ? (
      <>
        {text(readingKeyName, lang)}
        {showBestPanel && <> {text(`reading-key-${metric}-best-panel`, lang)}</>}
      </>
    ) : (
      <></>
    );

  return {
    id: `ercPositioningScientificDomain${idMetricPart}${suffix}`,
    idQuery: "ercPositioningScientificDomain",
    title: {
      en: fillPlaceholders(getI18nLabel(i18n, `title-${metric}${suffix}`, "en"), vars.en),
      fr: fillPlaceholders(getI18nLabel(i18n, `title-${metric}${suffix}`, "fr"), vars.fr),
      className: "fr-mt-2w fr-ml-1w",
    },
    comment: {
      fr: text(`comment-${metric}${suffix}`, "fr"),
      en: text(`comment-${metric}${suffix}`, "en"),
    },
    readingKey: {
      fr: readingKey("fr"),
      en: readingKey("en"),
    },
    integrationURL: metric === "funding" ? "/european-projects/components/pages/erc/charts/positioning-scientific-domain-funding" : "/european-projects/components/pages/erc/charts/positioning-scientific-domain",
  };
};

function PositioningScientificDomainChartInner({ countryCode: propCountryCode, currentLang: propLang }: PositioningScientificDomainChartProps) {
  const [metric, setMetric] = useState<MetricType>("pi");
  const [selectedDomain, setDomainCode] = useState<string>("");
  const [selectedPanels, setSelectedPanels] = useState<"all" | string[]>("all");

  const { params, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang = propLang || urlLang;
  const countryCode = propCountryCode || urlCountryCode;

  // Récupération de la liste des panels (et des domaines scientifiques)
  const { data: allPanelsData } = useQuery({
    queryKey: ["ercPanelsList", params],
    queryFn: () => getPanelsList(params),
    enabled: params !== "",
  });

  // Domaines scientifiques issus des données (domaine_scientifique / domaine_name_scientifique, non traduits)
  // Uniquement les panels rattachés à un domaine ; on garde le premier libellé non vide du domaine
  const domainLabels = new Map<string, string>();
  (allPanelsData || [])
    .filter((p) => p.domaine_scientifique)
    .forEach((p) => {
      if (!domainLabels.get(p.domaine_scientifique)) domainLabels.set(p.domaine_scientifique, p.domaine_name_scientifique || "");
    });
  const domains = [...domainLabels.entries()]
    .map(([code, label]) => ({ code, label: label || code }))
    .sort((a, b) => a.code.localeCompare(b.code));

  // Premier domaine de la liste par défaut
  const domainCode = selectedDomain || domains[0]?.code || "";
  const domainLabel = domains.find((d) => d.code === domainCode)?.label ?? domainCode;

  // Réinitialise la sélection de panels quand le domaine change
  useEffect(() => {
    setSelectedPanels("all");
  }, [domainCode]);

  const isCumul = selectedPanels === "all";
  const isPanelMode = Array.isArray(selectedPanels);

  // Params pour le mode "cumul" (domaine entier)
  const allModeParams = params ? `${params}&domaine_scientifique=${domainCode}` : `domaine_scientifique=${domainCode}`;

  const domainPanels = (allPanelsData || []).filter((p) => p.domaine_scientifique === domainCode).sort((a, b) => a.panel_id.localeCompare(b.panel_id, undefined, { numeric: true }));

  // Toggle d'un panel : exclusif avec "cumul"
  const togglePanel = (panelId: string) => {
    setSelectedPanels((prev) => {
      if (prev === "all") {
        return [panelId];
      }
      const idx = prev.indexOf(panelId);
      if (idx >= 0) {
        const next = prev.filter((p) => p !== panelId);
        return next.length === 0 ? "all" : next;
      }
      return [...prev, panelId].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    });
  };

  // Requête principale (mode cumul)
  const { data: mainData, isLoading: mainLoading } = useQuery({
    queryKey: ["ercPositioningScientificDomain", allModeParams],
    queryFn: () => getData(allModeParams),
    enabled: params !== "" && domainCode !== "" && isCumul,
  });

  // Requêtes par panel (mode multi-panel)
  const panelQueryResults = useQueries({
    queries: (isPanelMode ? (selectedPanels as string[]) : []).map((panelId) => ({
      queryKey: ["ercPositioningByPanel", params, panelId],
      queryFn: () => getDataByPanel(params, panelId),
      enabled: params !== "",
    })),
  });

  const isPanelLoading = isPanelMode && panelQueryResults.some((q) => q.isLoading);
  const isChartLoading = isCumul ? mainLoading || !mainData : isPanelLoading || !panelQueryResults.every((q) => !!q.data);

  // --- Calcul des données et options du graphique (uniquement si chargé) ---
  let chartOptions: ReturnType<typeof Options> = null;
  let renderDataFn: () => React.JSX.Element | null = () => null;
  let hasNoData = false;
  let chartData: ChartData | null = null;

  if (!isChartLoading) {
    if (isCumul) {
      const processedData = processData(mainData!, countryCode, currentLang, metric, domainCode, domainLabel);
      hasNoData = processedData.countries.length === 0;
      if (!hasNoData) {
        chartData = { mode: "all", data: processedData };
        chartOptions = Options({ processedData, currentLang });
        renderDataFn = () => renderDataTable(processedData, currentLang);
      }
    } else {
      const panelDataArray = (selectedPanels as string[]).map((panelId, i) => {
        const panel = domainPanels.find((p) => p.panel_id === panelId);
        return {
          panelId,
          panelName: panel?.panel_name || panelId,
          data: panelQueryResults[i].data!,
        };
      });

      const multiPanelData = processDataMultiPanel(panelDataArray, countryCode, currentLang, metric, domainCode, domainLabel);
      hasNoData = multiPanelData.countries.length === 0;
      if (!hasNoData) {
        chartData = { mode: "panel", data: multiPanelData };
        chartOptions = OptionsMultiPanel({ multiPanelData, currentLang });
        renderDataFn = () => renderDataTableMultiPanel(multiPanelData, currentLang);
      }
    }
  }

  const config = chartData ? getConfig(metric, chartData, countryCode) : null;

  return (
    <div className="positioning-scientific-domain-chart">
      <h3>{getI18nLabel(i18n, "main-title", currentLang)}</h3>
      <div className="positioning-scientific-domain-chart__controls">
        <div className="select-wrapper">
          <div className="fr-select-group">
            <label className="fr-label" htmlFor="domain-select">
              {getI18nLabel(i18n, "select-domain", currentLang)}
            </label>
            <select className="fr-select" id="domain-select" value={domainCode} onChange={(e) => setDomainCode(e.target.value)}>
              {domains.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="segmented-wrapper">
          <SegmentedControl className="fr-segmented--sm" name="positioning-scientific-domain-metric">
            <SegmentedElement checked={metric === "pi"} label={getI18nLabel(i18n, "pi", currentLang)} onClick={() => setMetric("pi")} value="pi" />
            <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "funding", currentLang)} onClick={() => setMetric("funding")} value="funding" />
            {/* <SegmentedElement checked={metric === "projects"} label={getI18nLabel(i18n, "projects", currentLang)} onClick={() => setMetric("projects")} value="projects" /> */}
          </SegmentedControl>
        </div>
      </div>

      {/* Sélecteur de panels */}
      {domainPanels.length > 0 && (
        <div className="positioning-scientific-domain-chart__panel-selector">
          <span className="fr-label fr-text--sm">{getI18nLabel(i18n, "select-panel", currentLang)}&nbsp;:</span>
          <div className="panel-toggle-group" role="group" aria-label={getI18nLabel(i18n, "select-panel", currentLang)}>
            <button type="button" className={`fr-tag fr-tag--sm${isCumul ? " fr-tag--selected" : ""}`} onClick={() => setSelectedPanels("all")} aria-pressed={isCumul}>
              {getI18nLabel(i18n, "all-panels", currentLang)}
            </button>
            {domainPanels.map((p) => {
              const isActive = isPanelMode && (selectedPanels as string[]).includes(p.panel_id);
              return (
                <button key={p.panel_id} type="button" className={`fr-tag fr-tag--sm${isActive ? " fr-tag--selected" : ""}`} onClick={() => togglePanel(p.panel_id)} aria-pressed={isActive} title={p.panel_lib || p.panel_name || p.panel_id}>
                  {p.panel_name || p.panel_id}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {hasNoData ? (
        <div className="fr-alert fr-alert--info">
          <p>{getI18nLabel(i18n, "no-data", currentLang)}</p>
        </div>
      ) : isChartLoading || !config ? (
        <DefaultSkeleton />
      ) : (
        <div className="chart-container chart-container--default">
          <ChartWrapper config={config} options={chartOptions} renderData={renderDataFn} />
        </div>
      )}
    </div>
  );
}

export default function PositioningScientificDomainChart({ countryCode, currentLang }: PositioningScientificDomainChartProps) {
  return <PositioningScientificDomainChartInner countryCode={countryCode} currentLang={currentLang} />;
}