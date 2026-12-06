import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { useChartColor } from "../../../../../../hooks/useChartColor";
import { getI18nLabel } from "../../../../../../utils";
import { EPChartsSources } from "../../../../config";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";
import Options from "./options";
import { getAllData } from "./query";
import { formatCell, formatShare, getMetricTotal, getMetricValue, renderDataTable, useGetParams } from "./utils";
import type { MetricType } from "./utils";
import i18n from "./i18n.json";

// Libellés dans i18n.json (clés domain-XXX)
const SCIENTIFIC_DOMAINS = ["ALL", "LS", "PE", "SH"];

export default function ErcDomainPanelEntities() {
  const { params: urlParams, currentLang, countryCode } = useGetParams();
  const [selectedDomain, setSelectedDomain] = useState("ALL");
  const [selectedPanel, setSelectedPanel] = useState("ALL");
  const [displayLimit, setDisplayLimit] = useState(10);
  const [metric, setMetric] = useState<MetricType>("pi");
  const color = useChartColor();

  // Récupération de la liste des panels depuis l'endpoint /erc/filters
  const { data: filtersData } = useQuery({
    queryKey: ["ercFilters"],
    queryFn: () => fetch(`${import.meta.env.VITE_APP_SERVER_URL}/european-projects/erc/filters`).then((r) => r.json()),
  });

  const allPanels: { id: string; name: string; domaine: string }[] = filtersData?.panels ?? [];
  const panelsForDomain = selectedDomain === "ALL" ? allPanels : allPanels.filter((p) => p.id?.toUpperCase().startsWith(selectedDomain));

  // Construit les query params selon les filtres sélectionnés
  const queryParams = (() => {
    const parts = urlParams ? [urlParams] : [];
    if (selectedPanel !== "ALL") {
      parts.push(`panel_id=${selectedPanel}`);
    } else if (selectedDomain !== "ALL") {
      parts.push(`domaine_scientifique=${selectedDomain}`);
    }
    return parts.join("&");
  })();

  const byDomain = selectedDomain !== "ALL" || selectedPanel !== "ALL";

  const { data: allData, isLoading } = useQuery({
    queryKey: ["ercDomainPanelEntities", queryParams, byDomain],
    queryFn: () => getAllData(queryParams, byDomain),
    enabled: !!queryParams,
  });

  const totalCount = allData?.list?.length ?? 0;
  const displayedList = allData?.list?.slice(0, displayLimit) ?? [];
  const data = allData ? { ...allData, list: displayedList } : undefined;
  const total = allData ? getMetricTotal(allData, metric) : 0;
  const first = displayedList[0];

  const panelLabel = allPanels.find((p) => p.id === selectedPanel);

  const isShowingAll = displayLimit >= totalCount;

  // Placeholders des textes du JSON
  const getVars = (lang: "fr" | "en") => {
    const adjM = getCountryAdjectives(countryCode, lang).m;
    const scopeIn = getI18nLabel(i18n, "scope-in", lang);
    return {
      limit: Math.min(displayLimit, totalCount),
      // pluriel en français (« établissements d'accueil français »), invariable en anglais
      adj: lang === "fr" && !adjM.endsWith("s") ? `${adjM}s` : adjM,
      adjSing: adjM,
      // Panel sélectionné, sinon domaine, sinon rien
      scope:
        selectedPanel !== "ALL" && panelLabel
          ? ` ${scopeIn} ${panelLabel.id} (${panelLabel.name})`
          : selectedDomain !== "ALL"
            ? ` ${scopeIn} ${getI18nLabel(i18n, `domain-${selectedDomain}`, lang)}`
            : "",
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
    id: "ercDomainPanelEntities",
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
    integrationURL: "/european-projects/components/pages/erc/charts/domain-panel-entities",
  };

  return (
    <div className={`fr-mt-5w chart-container chart-container--${color}`}>
      <ChartWrapper.Title config={{ title: titleConfig, id: config.id }} currentLang={currentLang} />
      <div style={{ display: "flex", gap: "1rem", alignItems: "flex-end", flexWrap: "wrap", margin: "1rem" }}>
        <div>
          <div className="fr-select-group" style={{ marginBottom: 0 }}>
            <label className="fr-label" htmlFor="erc-dp-domain-select">
              {getI18nLabel(i18n, "scientific-domain", currentLang)}
            </label>
            <select
              className="fr-select"
              id="erc-dp-domain-select"
              value={selectedDomain}
              onChange={(e) => {
                setSelectedDomain(e.target.value);
                setSelectedPanel("ALL");
                setDisplayLimit(10);
              }}
              style={{ width: "250px" }}
            >
              {SCIENTIFIC_DOMAINS.map((code) => (
                <option key={code} value={code}>
                  {getI18nLabel(i18n, `domain-${code}`, currentLang)}
                </option>
              ))}
            </select>
          </div>
        </div>
        {panelsForDomain.length > 0 && (
          <div>
            <div className="fr-select-group" style={{ marginBottom: 0 }}>
              <label className="fr-label" htmlFor="erc-dp-panel-select">
                {getI18nLabel(i18n, "panel", currentLang)}
              </label>
              <select
                className="fr-select"
                id="erc-dp-panel-select"
                key={selectedDomain}
                value={selectedPanel}
                onChange={(e) => {
                  setSelectedPanel(e.target.value);
                  setDisplayLimit(10);
                }}
                style={{ width: "250px" }}
              >
                <option value="ALL">{getI18nLabel(i18n, "all-panels", currentLang)}</option>
                {panelsForDomain
                  .slice()
                  .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} - {p.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        )}
        <div style={{ marginLeft: "auto", display: "flex", gap: "1rem", alignItems: "flex-end", flexWrap: "wrap" }}>
          <SegmentedControl className="fr-segmented--sm" name="erc-dp-entities-limit">
            <SegmentedElement checked={displayLimit === 10 && !isShowingAll} label={getI18nLabel(i18n, "top-10", currentLang)} onClick={() => setDisplayLimit(10)} value="10" />
            <SegmentedElement checked={displayLimit > 10 && !isShowingAll} label={getI18nLabel(i18n, "plus-5", currentLang)} onClick={() => setDisplayLimit((prev) => Math.min(prev + 5, totalCount))} value="add5" />
            <SegmentedElement checked={isShowingAll} label={fillPlaceholders(getI18nLabel(i18n, "show-all", currentLang), { count: totalCount })} onClick={() => setDisplayLimit(totalCount)} value="all" />
          </SegmentedControl>
          <SegmentedControl className="fr-segmented--sm" name="erc-dp-entities-metric">
            <SegmentedElement checked={metric === "pi"} label={getI18nLabel(i18n, "pi", currentLang)} onClick={() => setMetric("pi")} value="pi" />
            <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "funding", currentLang)} onClick={() => setMetric("funding")} value="funding" />
            {/* Projets désactivé */}
            {/* <SegmentedElement checked={metric === "projects"} label={getI18nLabel(i18n, "projects", currentLang)} onClick={() => setMetric("projects")} value="projects" /> */}
          </SegmentedControl>
        </div>
      </div>
      {isLoading || !data ? (
        <DefaultSkeleton />
      ) : !data?.list?.length ? (
        <p className="fr-text--sm fr-hint-text">{getI18nLabel(i18n, "no-data", currentLang)}</p>
      ) : (
        <>
          <ChartWrapper config={config} options={Options(data, currentLang, metric)} renderData={() => renderDataTable(data, total, totalCount, metric, currentLang)} />
        </>
      )}
    </div>
  );
}