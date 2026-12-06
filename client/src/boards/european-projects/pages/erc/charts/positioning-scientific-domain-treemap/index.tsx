// import "highcharts/modules/treemap";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl, SegmentedElement, Title } from "@dataesr/dsfr-plus";

import { getData } from "./query";
import Options from "./options";
import { useGetParams, processTreemapData, renderDataTable } from "./utils";
import i18n from "./i18n.json";
import { getI18nLabel } from "../../../../../../utils";
import { getCountryNameWithDe, getCountryNameWithArticle } from "../../../../utils/country-mapping";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import "./styles.scss";

type MetricType = "pi" | "projects" | "funding";

interface PositioningScientificDomainTreemapProps {
  countryCode?: string;
  currentLang?: string;
}


export const SCIENTIFIC_DOMAINS = [
  { code: "LS", label: { fr: "Sciences de la vie", en: "Life Sciences" } },
  { code: "PE", label: { fr: "Sciences physiques et ingénierie", en: "Physical Sciences & Engineering" } },
  { code: "SH", label: { fr: "Sciences sociales et humaines", en: "Social Sciences & Humanities" } },
] as const;

export type ScientificDomainCode = (typeof SCIENTIFIC_DOMAINS)[number]["code"];



const getConfig = (metric: MetricType, domainCode: ScientificDomainCode, domainLabel) => {
  const idMetricPart = metric === "pi" ? "Pi" : metric === "projects" ? "Projects" : "Funding";
  const domainSuffix = domainCode.toLowerCase();
  return {
    id: `ercPositioningScientificDomainTreemap${idMetricPart}-${domainSuffix}`,
    idQuery: "ercPositioningScientificDomainTreemap",
    title: {
      en: getI18nLabel(i18n, `title-${metric}`, "en").replace("{domain}", domainLabel),
      fr: getI18nLabel(i18n, `title-${metric}`, "fr").replace("{domain}", domainLabel),
      className: "fr-mt-2w fr-ml-1w",
    },
    comment: {
      fr: <>{getI18nLabel(i18n, `comment-${metric}`, "fr")}</>,
      en: <>{getI18nLabel(i18n, `comment-${metric}`, "en")}</>,
    },
    readingKey: {
      fr: <>{getI18nLabel(i18n, `reading-key-${metric}`, "fr")}</>,
      en: <>{getI18nLabel(i18n, `reading-key-${metric}`, "en")}</>,
    },
  };
};

export default function PositioningScientificDomainTreemapInner({
  countryCode: propCountryCode,
  currentLang: propLang,
}: PositioningScientificDomainTreemapProps) {
  const [metric, setMetric] = useState<MetricType>("pi");
  const [domainCode, setDomainCode] = useState<ScientificDomainCode>(SCIENTIFIC_DOMAINS[0].code);
  const [showOthersDetail, setShowOthersDetail] = useState(false);

  const { params, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang = propLang || urlLang;
  const countryCode = propCountryCode || urlCountryCode;

  // Inclure le domaine scientifique dans les params de requête
  const queryParams = params ? `${params}&domaine_scientifique=${domainCode}` : `domaine_scientifique=${domainCode}`;

  const { data, isLoading } = useQuery({
    queryKey: ["ercPositioningScientificDomainTreemap", queryParams],
    queryFn: () => getData(queryParams),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const processedData = processTreemapData(data, countryCode, currentLang, metric, domainCode);

  const domainLabel = SCIENTIFIC_DOMAINS.find((d) => d.code === domainCode)?.label[currentLang as "fr" | "en"] ?? domainCode;
  const fallbackName = processedData.selectedCountry
    ? currentLang === "fr"
      ? processedData.selectedCountry.country_name_fr
      : processedData.selectedCountry.country_name_en
    : "";
  const countryDisplayName =
    currentLang === "fr" ? getCountryNameWithDe(countryCode, fallbackName) : getCountryNameWithArticle(countryCode, "en", fallbackName);
  const title = getI18nLabel(i18n, "main-title-with-country", currentLang).replace("{country}", countryDisplayName);

  const options = processedData.european.length > 0 ? Options({ processedData, currentLang, showOthersDetail }) : null;
  const config = getConfig(metric, domainCode, domainLabel);

  return (
    <div className="positioning-scientific-domain-treemap">
      <Title as="h3">{title}</Title>

      <div className="positioning-scientific-domain-treemap__controls">
        <div className="select-wrapper">
          <div className="fr-select-group">
            <label className="fr-label" htmlFor="treemap-domain-select">
              {getI18nLabel(i18n, "select-domain", currentLang)}
            </label>
            <select className="fr-select" id="treemap-domain-select" onChange={(e) => setDomainCode(e.target.value as ScientificDomainCode)} value={domainCode}>
              {SCIENTIFIC_DOMAINS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.label[currentLang as "fr" | "en"]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="segmented-wrapper">
          <SegmentedControl className="fr-segmented--sm" name="positioning-treemap-metric">
            <SegmentedElement checked={metric === "pi"} label={getI18nLabel(i18n, "pi", currentLang)} onClick={() => setMetric("pi")} value="pi" />
            <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "funding", currentLang)} onClick={() => setMetric("funding")} value="funding" />
            <SegmentedElement checked={metric === "projects"} label={getI18nLabel(i18n, "projects", currentLang)} onClick={() => setMetric("projects")} value="projects" />
          </SegmentedControl>
        </div>
        <div className="segmented-wrapper">
          <SegmentedControl className="fr-segmented--sm" name="positioning-treemap-others">
            <SegmentedElement checked={!showOthersDetail} label={getI18nLabel(i18n, "others-aggregated", currentLang)} onClick={() => setShowOthersDetail(false)} value="aggregated" />
            <SegmentedElement checked={showOthersDetail} label={getI18nLabel(i18n, "others-detail", currentLang)} onClick={() => setShowOthersDetail(true)} value="detail" />
          </SegmentedControl>
        </div>
      </div>

      {/* Graphique */}
      {processedData.european.length === 0 ? (
        <div className="fr-alert fr-alert--info">
          <p>{getI18nLabel(i18n, "no-data", currentLang)}</p>
        </div>
      ) : (
        <div className="chart-container chart-container--default">
          <ChartWrapper config={config} options={options} renderData={() => renderDataTable(processedData, currentLang, showOthersDetail)} />
        </div>
      )}
    </div>
  );
}
