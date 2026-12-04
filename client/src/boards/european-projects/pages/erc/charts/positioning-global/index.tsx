import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";

import { getData } from "./query";
import Options from "./options";
import { useGetParams, processPositioningData, renderDataTable, getTextVars } from "./utils";
import type { ProcessedPositioningData } from "./utils";
import i18n from "./i18n.json";
import { getI18nLabel } from "../../../../../../utils";
// import { getCountryNameWithDe, getCountryNameWithArticle } from "../../../../utils/country-mapping";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import "./styles.scss";

type MetricType = "pi" | "projects" | "funding";

interface PositioningGlobalChartProps {
  countryCode?: string;
  currentLang?: string;
}

const CHART_IDS = {
  pi: "ercPositioningGlobalPI",
  projects: "ercPositioningGlobalProjects",
  funding: "ercPositioningGlobalFunding",
};

const INTEGRATION_URLS = {
  pi: "/european-projects/components/pages/erc/charts/positioning-global-pi",
  projects: "/european-projects/components/pages/erc/charts/positioning-global",
  funding: "/european-projects/components/pages/erc/charts/positioning-global-funding",
};

const getConfig = (metric: MetricType, processedData: ProcessedPositioningData, countryCode: string) => {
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
    idQuery: "ercPositioningGlobal",
    title: {
      en: getI18nLabel(i18n, `title-${metric}`, "en"),
      fr: getI18nLabel(i18n, `title-${metric}`, "fr"),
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

function PositioningGlobalChartInner({ countryCode: propCountryCode, currentLang: propLang }: PositioningGlobalChartProps) {
  const [metric, setMetric] = useState<MetricType>("pi");
  const { params, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang = propLang || urlLang;
  const countryCode = propCountryCode || urlCountryCode;

  const { data, isLoading } = useQuery({
    queryKey: ["ercPositioningGlobal", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const processedData = processPositioningData(data, countryCode, currentLang, metric);

  // Récupérer le nom du pays avec préposition appropriée
  // const fallbackName = processedData.selectedCountry
  //   ? currentLang === "fr"
  //     ? processedData.selectedCountry.country_name_fr
  //     : processedData.selectedCountry.country_name_en
  //   : "";

  // Pour le français, utiliser "de" + article (ex: "de la France", "de l'Allemagne")
  // Pour l'anglais, utiliser le nom simple (ex: "France", "Germany")
  // const countryName =
  //   currentLang === "fr" ? getCountryNameWithDe(countryCode, fallbackName) : getCountryNameWithArticle(countryCode, "en", fallbackName);

  if (processedData.countries.length === 0) {
    return (
      <div className="fr-alert fr-alert--info">
        <p>{getI18nLabel(i18n, "no-data", currentLang)}</p>
      </div>
    );
  }

  const options = Options({
    processedData,
    currentLang,
  });

  const config = getConfig(metric, processedData, countryCode);

  // Construire le titre dynamique avec le nom du pays
  // Minuscule sur la première lettre seulement (garde "PIs" en anglais)
  // const metricLabel = getI18nLabel(i18n, metric, currentLang);
  // const metricLabelLower = metricLabel.charAt(0).toLowerCase() + metricLabel.slice(1);
  // const title = getI18nLabel(i18n, "main-title-with-country", currentLang).replace("{country}", countryName).replace("{metric}", metricLabelLower);

  return (
    <div className="positioning-global-chart">
      {/* <h3>{title}</h3> */}
      <div className="positioning-global-chart__controls">
        <SegmentedControl className="fr-segmented--sm" name="positioning-global-metric">
          <SegmentedElement checked={metric === "pi"} label={getI18nLabel(i18n, "pi", currentLang)} onClick={() => setMetric("pi")} value="pi" />
          <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "funding", currentLang)} onClick={() => setMetric("funding")} value="funding" />
          {/* <SegmentedElement checked={metric === "projects"} label={getI18nLabel(i18n, "projects", currentLang)} onClick={() => setMetric("projects")} value="projects" /> */}
        </SegmentedControl>
      </div>
      <div className="chart-container chart-container--default">
        <ChartWrapper config={config} options={options} renderData={() => renderDataTable(processedData, currentLang)} />
      </div>
    </div>
  );
}

export default function PositioningGlobalChart({ countryCode, currentLang }: PositioningGlobalChartProps) {
  return <PositioningGlobalChartInner countryCode={countryCode} currentLang={currentLang} />;
}