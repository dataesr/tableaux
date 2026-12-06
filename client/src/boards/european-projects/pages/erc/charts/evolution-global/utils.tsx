import { useSearchParams } from "react-router-dom";
import { isEjoParam } from "../../../../utils/params";
import { formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import type { EvolutionMetric, EvolutionRatio } from "./query";

export function useGetParams() {
  const [searchParams] = useSearchParams();

  const params: string[] = [];

  // Récupérer le paramètre country_code s'il existe
  const countryCode = searchParams.get("country_code") || "FRA";
  params.push(`country_code=${countryCode}`);

  const currentLang = searchParams.get("language") || "fr";

  if (searchParams.has("isEjo")) {
    params.push(isEjoParam());
  }

  return { params: params.join("&"), currentLang, countryCode };
}

// M€ pour les financements, effectif sinon
export function formatMetricValue(value: number, metric: EvolutionMetric, lang: "fr" | "en") {
  return metric === "funding" ? formatToMillionsLang(value, lang) : formatNumberLang(value, lang);
}

export function formatRatio(ratio: EvolutionRatio, metric: EvolutionMetric, lang: "fr" | "en") {
  return `${formatToPercentLang(ratio.value, lang)} (${formatMetricValue(ratio.numerator, metric, lang)} / ${formatMetricValue(ratio.denominator, metric, lang)})`;
}