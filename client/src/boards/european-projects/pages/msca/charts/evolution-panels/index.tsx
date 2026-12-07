import { SegmentedControl, SegmentedElement, Title } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { getI18nLabel } from "../../../../../../utils";
import { formatToPercentLang } from "../../../../../../utils/format";
import { EPChartsSources } from "../../../../config.js";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";
import i18nMsca from "../../i18n.json";
import i18nFundings from "../evolution-fundings/i18n.json";
import type { EvolutionMetric } from "../evolution-fundings/query";
import { formatMetricValue } from "../evolution-fundings/utils";
import i18nPanels from "./i18n.json";
import Options from "./options";
import { getData } from "./query";
import { processEvolutionPanelData, renderDataTable, useGetParams, type ProcessedEvolutionPanelData } from "./utils";

// Textes communs (indicateur, tendance) + textes propres aux panels
const i18n = { ...i18nFundings, ...i18nPanels };

interface EvolutionPanelsChartsProps {
  currentLang?: string;
}

type ChartType = "weight" | "successRate";
type Lang = "fr" | "en";

const configWeight = {
  id: "mscaEvolutionPanelWeight",
  idQuery: "mscaEvolutionPanel",
  integrationURL: "/european-projects/components/pages/msca/charts/evolution-panel-weight",
};

const configSuccessRate = {
  id: "mscaEvolutionPanelSuccessRate",
  idQuery: "mscaEvolutionPanel",
  integrationURL: "/european-projects/components/pages/msca/charts/evolution-panel-success-rate",
};

// Adjectif masculin pluriel en français (« projets lauréats français, allemands »), invariable en anglais
const getAdjectives = (countryCode: string, lang: Lang) => {
  const adjM = getCountryAdjectives(countryCode, lang).m;
  return { adj: lang === "fr" && !adjM.endsWith("s") && !adjM.endsWith("x") ? `${adjM}s` : adjM, adjSing: adjM };
};

const getConfig = (type: ChartType, processedData: ProcessedEvolutionPanelData, metric: EvolutionMetric, countryCode: string) => {
  const series = type === "weight" ? processedData.weightSeries : processedData.successRateSeries;

  // Exemple de la clé de lecture : premier panel avec au moins deux années renseignées
  const getPoints = (s: (typeof series)[number]) =>
    s.ratios.map((ratio, index) => ({ ratio, year: processedData.years[index] })).filter((point) => point.ratio !== null);
  const evolutionSerie = series.find((s) => getPoints(s).length >= 2);
  const exampleSerie = evolutionSerie ?? series.find((s) => getPoints(s).length > 0);
  const points = exampleSerie ? getPoints(exampleSerie) : [];
  const start = evolutionSerie ? points[0] : undefined;
  const end = points[points.length - 1];

  // Écart en points de pourcentage entre la première et la dernière année
  const diff = start?.ratio && end?.ratio ? Math.round((end.ratio.value - start.ratio.value) * 10) / 10 : 0;
  const trendKey = diff > 0 ? "trend-up" : diff < 0 ? "trend-down" : "trend-stable";

  // Placeholders des textes du JSON
  const getVars = (lang: Lang) => {
    const vars = {
      ...getAdjectives(countryCode, lang),
      metric: getI18nLabel(i18n, `metric-${metric}-text`, lang),
      metricLabel: getI18nLabel(i18n, `metric-${metric}`, lang),
      yearStart: start?.year ?? processedData.years[0] ?? "",
      year: end?.year ?? "",
      destination: exampleSerie?.name ?? "",
      valueStart: start?.ratio ? formatToPercentLang(start.ratio.value, lang) : "",
      value: end?.ratio ? formatToPercentLang(end.ratio.value, lang) : "",
      numerator: end?.ratio ? formatMetricValue(end.ratio.numerator, metric, lang) : "",
      denominator: end?.ratio ? formatMetricValue(end.ratio.denominator, metric, lang) : "",
      diff: Math.abs(diff).toLocaleString(lang === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: 1 }),
    };
    return { ...vars, trend: fillPlaceholders(getI18nLabel(i18n, trendKey, lang), vars) };
  };

  // Remplace les {placeholders} et met en gras les **xxx**
  const text = (key: string, lang: Lang) => renderBold(fillPlaceholders(getI18nLabel(i18n, key, lang), getVars(lang)));

  // Clé de lecture sur deux années si possible, sinon sur la seule année disponible
  const readingKeyName = start ? `readingKey-${type}-evolution` : `readingKey-${type}`;

  return {
    ...(type === "weight" ? configWeight : configSuccessRate),
    title: {
      fr: fillPlaceholders(getI18nLabel(i18n, `title-${type}`, "fr"), getVars("fr")),
      en: fillPlaceholders(getI18nLabel(i18n, `title-${type}`, "en"), getVars("en")),
    },
    comment: {
      fr: text(`comment-${type}`, "fr"),
      en: text(`comment-${type}`, "en"),
    },
    ...(end
      ? {
          readingKey: {
            fr: text(readingKeyName, "fr"),
            en: text(readingKeyName, "en"),
          },
        }
      : {}),
    sources: EPChartsSources,
  };
};

export default function EvolutionPanelsCharts({ currentLang: propLang }: EvolutionPanelsChartsProps) {
  const { params, currentLang: urlLang, countryCode } = useGetParams();
  const currentLang = propLang || urlLang;
  const [metric, setMetric] = useState<EvolutionMetric>("funding");

  const { data, isLoading } = useQuery({
    queryKey: ["mscaEvolutionPanel", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });
  const processedData = useMemo(() => (data ? processEvolutionPanelData(data, metric) : null), [data, metric]);

  if (isLoading || !processedData) return <DefaultSkeleton />;

  if (processedData.years.length === 0) {
    return (
      <div className="fr-alert fr-alert--info">
        <p>{getI18nLabel(i18nMsca, "evolution.noDataAvailable", currentLang)}</p>
      </div>
    );
  }

  const lang: Lang = currentLang === "en" ? "en" : "fr";

  return (
    <div className="evolution-panels-charts">
      <Title as="h2" look="h5">
        {fillPlaceholders(getI18nLabel(i18n, "section-title", lang), getAdjectives(countryCode, lang))}
      </Title>

      <SegmentedControl className="fr-segmented--sm fr-mb-2w" name="msca-evolution-panel-metric" label={getI18nLabel(i18n, "indicator", currentLang)}>
        <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "metric-funding", currentLang)} onClick={() => setMetric("funding")} value="funding" />
        <SegmentedElement checked={metric === "participants"} label={getI18nLabel(i18n, "metric-participants", currentLang)} onClick={() => setMetric("participants")} value="participants" />
      </SegmentedControl>

      {/* Graphique 1: Poids des projets par domaine */}
      <div className="fr-mb-4w chart-container--default">
        <ChartWrapper
          config={getConfig("weight", processedData, metric, countryCode)}
          options={Options({ chartType: "weight", processedData, currentLang })}
          renderData={() => renderDataTable(processedData, "weight", currentLang)}
        />
      </div>

      {/* Graphique 2: Taux de succès par domaine */}
      <div className="fr-mb-4w chart-container--default">
        <ChartWrapper
          config={getConfig("successRate", processedData, metric, countryCode)}
          options={Options({ chartType: "successRate", processedData, currentLang })}
          renderData={() => renderDataTable(processedData, "successRate", currentLang)}
        />
      </div>
    </div>
  );
}