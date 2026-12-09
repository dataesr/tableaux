import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";
import { useSearchParams } from "react-router-dom";
import type { EvolutionMetric, EvolutionRatio } from "./evolution-global/query";
import { formatRatio } from "./evolution-global/utils";
import type { ChartConfig } from "../../../../../components/chart-wrapper";
import { getCountryAdjectives } from "../../../../../components/country-selector/utils";
import { getI18nLabel } from "../../../../../utils";
import { formatNumberLang, formatToPercentLang } from "../../../../../utils/format";
import { EPChartsSources } from "../../../config";
import { fillPlaceholders, renderBold } from "../../../utils/levelsGet";

import i18n from "./i18n-evolution.json";

export const metricLabels: Record<EvolutionMetric, { fr: string; en: string }> = {
  pi: { fr: "Porteurs de projets", en: "Principal Investigators" },
  funding: { fr: "Financements", en: "Funding" },
  projects: { fr: "Projets", en: "Projects" },
};

export const metricFields = {
  pi: "total_pi",
  funding: "total_funding_project",
  projects: "total_projects",
} as const;

export function calculateRatio(numerator: number | undefined, denominator: number | undefined): EvolutionRatio | null {
  if (numerator == null || denominator == null || denominator === 0) return null;
  return { value: Math.round((numerator / denominator) * 1000) / 10, numerator, denominator };
}

export function evolutionConfig(base: ChartConfig, type: "weight" | "successRate", metric: EvolutionMetric, dimension: { fr: string; en: string }, years: string[], series: { name: string; data: (EvolutionRatio | null)[] }[], countryCode = "FRA"): ChartConfig {
  // Dernière année exclue de la clé de lecture (souvent incomplète)
  const lastYear = years[years.length - 1];
  // Première et dernière année renseignées par série
  const examples = series
    .map((item) => {
      const points = item.data.map((point, index) => ({ point, year: years[index] })).filter((p) => p.point && p.year !== lastYear);
      return { name: item.name, start: points[0], end: points[points.length - 1] };
    })
    .filter((item) => item.start);
  // Première série avec au moins deux années, pour montrer l'évolution
  const example = examples.find((item) => item.start.year !== item.end.year) ?? examples[0];
  const isEvolution = !!example && example.start.year !== example.end.year;
  const diff = example ? Math.round((example.end.point!.value - example.start.point!.value) * 10) / 10 : 0;

  // Placeholders des textes du JSON
  const getVars = (lang: "fr" | "en") => {
    const adjM = getCountryAdjectives(countryCode, lang).m;
    return {
      metric: getI18nLabel(i18n, `metric-${metric}-text`, lang),
      metricShare: getI18nLabel(i18n, `metric-${metric}-share`, lang),
      // pluriel en français (« projets lauréats allemands »), invariable en anglais
      adj: lang === "fr" && !adjM.endsWith("s") ? `${adjM}s` : adjM,
      adjSing: adjM,
      dimension: dimension[lang],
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
  const title = (lang: "fr" | "en") => `${fillPlaceholders(getI18nLabel(i18n, `title-${type}-${metric}`, lang), getVars(lang))} ${fillPlaceholders(getI18nLabel(i18n, "by-dimension", lang), getVars(lang))}`;

  return {
    ...base,
    title: {
      fr: title("fr"),
      en: title("en"),
      className: "fr-my-1w fr-ml-1w",
    },
    comment: {
      fr: text(`comment-${type}`, "fr"),
      en: text(`comment-${type}`, "en"),
    },
    readingKey: example
      ? {
          fr: text(isEvolution ? `readingKey-${type}-evolution` : `readingKey-${type}`, "fr"),
          en: text(isEvolution ? `readingKey-${type}-evolution` : `readingKey-${type}`, "en"),
        }
      : undefined,
    sources: EPChartsSources,
  };
}

export function useEvolutionMetric(param: string) {
  const [searchParams, setSearchParams] = useSearchParams();
  const value = searchParams.get(param);
  // Projets désactivé
  // const metric: EvolutionMetric = value === "funding" || value === "projects" ? value : "pi";
  const metric: EvolutionMetric = value === "funding" ? value : "pi";
  const setMetric = (nextMetric: string) => {
    if (nextMetric !== "pi" && nextMetric !== "funding" && nextMetric !== "projects") return;
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (nextMetric === "pi") next.delete(param);
        else next.set(param, nextMetric);
        return next;
      },
      { replace: true },
    );
  };
  return { metric, setMetric };
}

export function EvolutionIndicator({ metric, setMetric, currentLang, name }: { metric: EvolutionMetric; setMetric: (value: string) => void; currentLang: string; name: string }) {
  return (
    <SegmentedControl className="fr-segmented--sm fr-mb-2w" name={name} label={getI18nLabel(i18n, "indicator", currentLang)} onChangeValue={setMetric}>
      {/* Projets désactivé : (["pi", "funding", "projects"] as const) */}
      {(["pi", "funding"] as const).map((value) => (
        <SegmentedElement key={value} checked={metric === value} label={getI18nLabel(i18n, `metric-${value}`, currentLang)} value={value} />
      ))}
    </SegmentedControl>
  );
}

export function EvolutionDataTable({ years, series, metric, currentLang, caption }: { years: string[]; series: { name: string; data: (EvolutionRatio | null)[] }[]; metric: EvolutionMetric; currentLang: string; caption: string }) {
  const lang = currentLang === "en" ? "en" : "fr";
  return (
    <table className="fr-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{getI18nLabel(i18n, "year", lang)}</th>
          {series.map((item) => (
            <th key={item.name} scope="col">
              {item.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {years.map((year, index) => (
          <tr key={year}>
            <th scope="row">{year}</th>
            {series.map((item) => {
              const point = item.data[index];
              return <td key={item.name}>{point ? formatRatio(point, metric, lang) : "-"}</td>;
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}