import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";

import { getData, getDestinations } from "./query";
import Options from "./options";
import { useGetParams, processData, renderDataTable, getTextVars } from "./utils";
import type { ProcessedPositioningByFundingTypeData } from "./utils";
import i18n from "./i18n.json";
import { getI18nLabel } from "../../../../../../utils";
// import { getCountryNameWithDe, getCountryNameWithArticle } from "../../../../utils/country-mapping";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import "./styles.scss";

type MetricType = "pi" | "projects" | "funding";

interface PositioningFundingTypeChartProps {
  countryCode?: string;
  currentLang?: string;
}

const CHART_IDS = {
  pi: "ercPositioningFundingTypePI",
  projects: "ercPositioningFundingTypeProjects",
  funding: "ercPositioningFundingTypeFunding",
};

const INTEGRATION_URLS = {
  pi: "/european-projects/components/pages/erc/charts/positioning-funding-type-pi",
  projects: "/european-projects/components/pages/erc/charts/positioning-funding-type",
  funding: "/european-projects/components/pages/erc/charts/positioning-funding-type-funding",
};

const getConfig = (metric: MetricType, processedData: ProcessedPositioningByFundingTypeData, countryCode: string) => {
  const vars = {
    fr: getTextVars(processedData, countryCode, "fr"),
    en: getTextVars(processedData, countryCode, "en"),
  };

  // Remplace les {placeholders} et met en gras les **xxx**
  const text = (key: string, lang: "fr" | "en") => renderBold(fillPlaceholders(getI18nLabel(i18n, key, lang), vars[lang]));

  // Clé de lecture : variante "-leader" quand le pays est premier (comparaison avec le deuxième)
  const readingKeyName = `reading-key-${metric}${processedData.selectedRank === 1 ? "-leader" : ""}`;
  const readingKey = (lang: "fr" | "en") => (processedData.selectedCountry ? text(readingKeyName, lang) : <></>);

  return {
    id: CHART_IDS[metric],
    idQuery: "ercPositioningFundingType",
    // {metric} du titre = libellé du type de financement sélectionné (destination_name_en)
    title: {
      en: fillPlaceholders(getI18nLabel(i18n, `title-${metric}`, "en"), { ...vars.en, metric: vars.en.fundingType }),
      fr: fillPlaceholders(getI18nLabel(i18n, `title-${metric}`, "fr"), { ...vars.fr, metric: vars.fr.fundingType }),
      className: "fr-mt-2w fr-ml-1w",
    },
    comment: {
      fr: text(`comment-${metric}`, "fr"),
      en: text(`comment-${metric}`, "en"),
    },
    readingKey: {
      fr: readingKey("fr"),
      en: readingKey("en"),
    },
    integrationURL: INTEGRATION_URLS[metric],
  };
};

function PositioningFundingTypeChartInner({ countryCode: propCountryCode, currentLang: propLang }: PositioningFundingTypeChartProps) {
  const [metric, setMetric] = useState<MetricType>("pi");
  const [selectedFundingType, setFundingType] = useState<string>("");

  const { params, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang = propLang || urlLang;
  const countryCode = propCountryCode || urlCountryCode;

  // Liste des types de financement (destination_code / destination_name_en)
  const { data: destinations = [] } = useQuery({
    queryKey: ["ercDestinations", params],
    queryFn: () => getDestinations(params),
    enabled: params !== "",
  });

  // Premier type de la liste par défaut
  const fundingType = selectedFundingType || destinations[0]?.destination_code || "";
  const fundingTypeLabel = destinations.find((d) => d.destination_code === fundingType)?.destination_name_en ?? fundingType;

  // Construire les params avec le type de financement sélectionné
  const queryParams = params ? `${params}&destination_code=${fundingType}` : `destination_code=${fundingType}`;

  const { data, isLoading } = useQuery({
    queryKey: ["ercPositioningFundingType", queryParams],
    queryFn: () => getData(queryParams),
    enabled: params !== "" && fundingType !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const processedData = processData(data, countryCode, currentLang, metric, fundingType, fundingTypeLabel);

  // Nom du pays avec préposition
  // const fallbackName = processedData.selectedCountry
  //   ? currentLang === "fr"
  //     ? processedData.selectedCountry.country_name_fr
  //     : processedData.selectedCountry.country_name_en
  //   : "";

  // const countryName =
  //   currentLang === "fr" ? getCountryNameWithDe(countryCode, fallbackName) : getCountryNameWithArticle(countryCode, "en", fallbackName);

  // Minuscule sur la première lettre seulement (garde "PIs" en anglais)
  // const metricLabel = getI18nLabel(i18n, metric, currentLang);
  // const metricLabelLower = metricLabel.charAt(0).toLowerCase() + metricLabel.slice(1);
  // const title = getI18nLabel(i18n, "main-title-with-country", currentLang)
  //   .replace("{country}", countryName)
  //   .replace("{metric}", metricLabelLower)
  //   .replace("{fundingType}", fundingTypeLabel);

  const options = processedData.countries.length > 0 ? Options({ processedData, currentLang }) : null;

  const config = getConfig(metric, processedData, countryCode);

  return (
    <div className="positioning-funding-type-chart">
      {/* <h3>{title}</h3> */}
      <div className="positioning-funding-type-chart__controls">
        <div className="select-wrapper">
          <div className="fr-select-group">
            <label className="fr-label fr-h3 fr-mb-1w" htmlFor="funding-type-select">
              {getI18nLabel(i18n, "select-funding-type", currentLang)}
            </label>
            <select className="fr-select" id="funding-type-select" value={fundingType} onChange={(e) => setFundingType(e.target.value)}>
              {destinations.map((destination) => (
                <option key={destination.destination_code} value={destination.destination_code}>
                  {destination.destination_name_en}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="segmented-wrapper">
          <SegmentedControl className="fr-segmented--sm" name="positioning-funding-type-metric">
            <SegmentedElement checked={metric === "pi"} label={getI18nLabel(i18n, "pi", currentLang)} onClick={() => setMetric("pi")} value="pi" />
            <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "funding", currentLang)} onClick={() => setMetric("funding")} value="funding" />
            {/* <SegmentedElement checked={metric === "projects"} label={getI18nLabel(i18n, "projects", currentLang)} onClick={() => setMetric("projects")} value="projects" /> */}
          </SegmentedControl>
        </div>
      </div>

      {processedData.countries.length === 0 ? (
        <div className="fr-alert fr-alert--info">
          <p>{getI18nLabel(i18n, "no-data", currentLang)}</p>
        </div>
      ) : (
        <div className="chart-container chart-container--default">
          <ChartWrapper config={config} options={options} renderData={() => renderDataTable(processedData, currentLang)} />
        </div>
      )}
    </div>
  );
}

export default function PositioningFundingTypeChart({ countryCode, currentLang }: PositioningFundingTypeChartProps) {
  return <PositioningFundingTypeChartInner countryCode={countryCode} currentLang={currentLang} />;
}