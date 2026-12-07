import { Col, Row, SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getI18nLabel } from "../../../../../../utils";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";
import i18n from "./i18n.json";
import Options from "./options";
import { getData } from "./query";
import type { ProcessedPositioningData } from "./utils";
import { getTextVars, processPositioningData, renderDataTable, useGetParams } from "./utils";

type MetricType = "projects" | "funding";

interface PositioningGlobalChartProps {
  countryCode?: string;
  currentLang?: string;
}

const getConfig = (metric: MetricType, processedData: ProcessedPositioningData, countryCode: string, currentLang: string) => {
  const vars = {
    fr: getTextVars(processedData, countryCode, "fr"),
    en: getTextVars(processedData, countryCode, "en"),
  };

  // Remplace les {placeholders} et met en gras les **xxx**
  const text = (key: string, lang: "fr" | "en") => renderBold(fillPlaceholders(getI18nLabel(i18n, key, lang), vars[lang]));

  // Clé de lecture : phrase sur le pays + phrase sur le premier du classement (ou le deuxième si le pays est premier)
  const gapKey = processedData.selectedRank === 1 ? "reading-key-leader" : "reading-key-gap";
  const readingKey = (lang: "fr" | "en") =>
    processedData.selectedCountry ? (
      <>
        {text(`reading-key-${metric}`, lang)} {text(gapKey, lang)}
      </>
    ) : (
      <></>
    );

  return {
    id: metric === "projects" ? "mscaPositioningGlobalProjects" : "mscaPositioningGlobalFunding",
    idQuery: "mscaPositioningGlobal",
    title: getI18nLabel(i18n, `chart-title-${metric}`, currentLang),
    comment: {
      fr: text(`comment-${metric}`, "fr"),
      en: text(`comment-${metric}`, "en"),
    },
    readingKey: {
      fr: readingKey("fr"),
      en: readingKey("en"),
    },
    integrationURL: `/european-projects/components/pages/msca/charts/${metric === "projects" ? "positioning-global" : "positioning-global-funding"}`,
  };
};

export default function PositioningGlobalChart({ countryCode: propCountryCode, currentLang: propLang }: PositioningGlobalChartProps) {
  const [metric, setMetric] = useState<MetricType>("funding");
  const { params, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang = propLang || urlLang;
  const countryCode = propCountryCode || urlCountryCode;

  const { data, isLoading } = useQuery({
    queryKey: ["mscaPositioningGlobal", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const processedData = processPositioningData(data, countryCode, currentLang, metric);

  if (processedData.countries.length === 0) {
    return (
      <div className="fr-alert fr-alert--info">
        <p>{getI18nLabel(i18n, "no-data", currentLang)}</p>
      </div>
    );
  }

  const options = Options({ processedData, currentLang });
  const config = getConfig(metric, processedData, countryCode, currentLang);

  return (
    <>
      <Row className="fr-mb-1w">
        <Col className="text-right">
          <SegmentedControl className="fr-segmented--sm" name="positioning-global-metric" label={getI18nLabel(i18n, "display-type", currentLang)}>
            <SegmentedElement checked={metric === "projects"} label={getI18nLabel(i18n, "projects", currentLang)} onClick={() => setMetric("projects")} value="projects" />
            <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "funding", currentLang)} onClick={() => setMetric("funding")} value="funding" />
          </SegmentedControl>
        </Col>
      </Row>
      <Row className="chart-container chart-container--default">
        <ChartWrapper config={config} options={options} renderData={() => renderDataTable(processedData, currentLang)} />
      </Row>
    </>
  );
}