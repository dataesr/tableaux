import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl, SegmentedElement, Title } from "@dataesr/dsfr-plus";

import { getData, type EvolutionMetric } from "./query";
import { getI18nLabel } from "../../../../../../utils";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { EPChartsSources } from "../../../../config";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";
import { useGetParams } from "./utils";
import { formatNumberLang, formatToPercentLang } from "../../../../../../utils/format";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import Options, { processEvolutionData } from "./options";

import i18nErc from "../../i18n.json";
import i18n from "../i18n-evolution.json";

interface EvolutionChartsProps {
  countryAdjective?: string;
  currentLang?: string;
}

const configWeight = {
  id: "ercEvolutionWeight",
  idQuery: "ercEvolution",
  title: {
    className: "fr-my-1w fr-ml-1w",
  },
  integrationURL: "/european-projects/components/pages/erc/charts/evolution-weight",
};

const configSuccessRate = {
  id: "ercEvolutionSuccessRate",
  idQuery: "ercEvolution",
  title: {
    className: "fr-my-1w fr-ml-1w",
  },
  integrationURL: "/european-projects/components/pages/erc/charts/evolution-success-rate",
};

export default function EvolutionGlobalCharts({ countryAdjective = "française", currentLang: propLang }: EvolutionChartsProps) {
  const { params, currentLang: urlLang, countryCode } = useGetParams();
  const currentLang = propLang || urlLang;
  const [searchParams, setSearchParams] = useSearchParams();
  const metricParam = searchParams.get("erc_evolution_metric");
  // Projets désactivé
  // const metric: EvolutionMetric = metricParam === "funding" || metricParam === "projects" ? metricParam : "pi";
  const metric: EvolutionMetric = metricParam === "funding" ? metricParam : "pi";

  const { data, isLoading } = useQuery({
    queryKey: ["ercEvolution", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });
  const processedData = useMemo(() => (data ? processEvolutionData(data, metric) : null), [data, metric]);

  if (isLoading || !processedData) return <DefaultSkeleton />;

  const selectedMetric = metric;
  const getConfig = (type: "weight" | "successRate") => {
    const series = type === "weight" ? processedData.weightSeries : processedData.successRateSeries;
    // Dernière année exclue de la clé de lecture (souvent incomplète)
    const lastYear = processedData.years[processedData.years.length - 1];
    // Première et dernière année renseignées par type de financement
    const examples = series
      .map((item) => {
        const points = item.data.map((point, index) => ({ point, year: processedData.years[index] })).filter((p) => p.point && p.year !== lastYear);
        return { name: item.name, start: points[0], end: points[points.length - 1] };
      })
      .filter((item) => item.start);
    // Premier type avec au moins deux années, pour montrer l'évolution
    const example = examples.find((item) => item.start.year !== item.end.year) ?? examples[0];
    const isEvolution = !!example && example.start.year !== example.end.year;
    const diff = example ? Math.round((example.end.point!.value - example.start.point!.value) * 10) / 10 : 0;

    // Placeholders des textes du JSON
    const getVars = (lang: "fr" | "en") => {
      const adjM = getCountryAdjectives(countryCode, lang).m;
      return {
        metric: getI18nLabel(i18n, `metric-${selectedMetric}-text`, lang),
        metricShare: getI18nLabel(i18n, `metric-${selectedMetric}-share`, lang),
        dimension: getI18nLabel(i18n, "dimension-destination", lang),
        // pluriel en français (« projets lauréats allemands »), invariable en anglais
        adj: lang === "fr" && !adjM.endsWith("s") ? `${adjM}s` : adjM,
        adjSing: adjM,
        destination: example?.name ?? "",
        yearStart: example?.start.year ?? "",
        valueStart: example ? formatToPercentLang(example.start.point!.value, lang) : "",
        year: example?.end.year ?? "",
        value: example ? formatToPercentLang(example.end.point!.value, lang) : "",
        // Hausse / baisse en points de pourcentage
        trend: fillPlaceholders(getI18nLabel(i18n, diff > 0 ? "trend-up" : diff < 0 ? "trend-down" : "trend-stable", lang), {
          diff: formatNumberLang(Math.abs(diff), lang),
        }),
      };
    };

    // Remplace les {placeholders} et met en gras les **xxx**
    const text = (key: string, lang: "fr" | "en") => renderBold(fillPlaceholders(getI18nLabel(i18n, key, lang), getVars(lang)));

    return {
      ...(type === "weight" ? configWeight : configSuccessRate),
      title: {
        ...(type === "weight" ? configWeight.title : configSuccessRate.title),
        fr: fillPlaceholders(getI18nLabel(i18n, `title-${type}-${selectedMetric}`, "fr"), getVars("fr")),
        en: fillPlaceholders(getI18nLabel(i18n, `title-${type}-${selectedMetric}`, "en"), getVars("en")),
      },
      comment: {
        fr: text(`comment-${type}`, "fr"),
        en: text(`comment-${type}`, "en"),
      },
      ...(example
        ? {
            readingKey: {
              fr: text(isEvolution ? `readingKey-${type}-evolution` : `readingKey-${type}`, "fr"),
              en: text(isEvolution ? `readingKey-${type}-evolution` : `readingKey-${type}`, "en"),
            },
          }
        : {}),
      sources: EPChartsSources,
    };
  };

  if (processedData.years.length === 0) {
    return (
      <div className="fr-alert fr-alert--info">
        <p>{getI18nLabel(i18nErc, "evolution.noDataAvailable", currentLang)}</p>
      </div>
    );
  }

  return (
    <div className="evolution-charts">
      <Title as="h3">
        {getI18nLabel(i18nErc, "evolution.sectionTitle", currentLang)} {countryAdjective}
      </Title>

      <SegmentedControl
        className="fr-segmented--sm fr-mb-2w"
        name="metrics"
        label={getI18nLabel(i18n, "indicator", currentLang)}
        onChangeValue={(value) => {
          const nextUrl = new URLSearchParams(searchParams);
          if (value === "pi") nextUrl.delete("erc_evolution_metric");
          else nextUrl.set("erc_evolution_metric", value);
          setSearchParams(nextUrl, { replace: true });
        }}
      >
        <SegmentedElement checked={metric === "pi"} label={getI18nLabel(i18n, "metric-pi", currentLang)} value={"pi"} />
        <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "metric-funding", currentLang)} value={"funding"} />
        {/* Projets désactivé */}
        {/* <SegmentedElement checked={metric === "projects"} label={getI18nLabel(i18n, "metric-projects", currentLang)} value={"projects"} /> */}
      </SegmentedControl>

      <div className="fr-mb-1w chart-container chart-container--default">
        <ChartWrapper
          config={getConfig("weight")}
          options={Options({
            processedData,
            chartType: "weight",
            metric: selectedMetric,
            currentLang,
          })}
        />
      </div>

      <div className="fr-mb-4w chart-container chart-container--default">
        <ChartWrapper
          config={getConfig("successRate")}
          options={Options({
            processedData,
            chartType: "successRate",
            metric: selectedMetric,
            currentLang,
          })}
        />
      </div>
    </div>
  );
}