import { Col, Row, SegmentedControl, SegmentedElement, Title } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getI18nLabel } from "../../../../../../utils";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";
import i18n from "./i18n.json";
import Options from "./options";
import { getData } from "./query";
import type { ProcessedPositioningByFundingTypeData } from "./utils";
import { getFundingTypes, getTextVars, processData, renderDataTable, useGetParams } from "./utils";
import "./styles.scss";

type MetricType = "projects" | "funding";

interface PositioningFundingTypeChartProps {
  countryCode?: string;
  currentLang?: string;
}

const getConfig = (metric: MetricType, processedData: ProcessedPositioningByFundingTypeData, countryCode: string) => {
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
    id: metric === "projects" ? "mscaPositioningFundingTypeProjects" : "mscaPositioningFundingTypeFunding",
    idQuery: "mscaPositioningFundingType",
    title: {
      fr: fillPlaceholders(getI18nLabel(i18n, `chart-title-${metric}`, "fr"), vars.fr),
      en: fillPlaceholders(getI18nLabel(i18n, `chart-title-${metric}`, "en"), vars.en),
    },
    comment: {
      fr: text(`comment-${metric}`, "fr"),
      en: text(`comment-${metric}`, "en"),
    },
    readingKey: {
      fr: readingKey("fr"),
      en: readingKey("en"),
    },
    integrationURL: `/european-projects/components/pages/msca/charts/${metric === "projects" ? "positioning-funding-type" : "positioning-funding-type-funding"}`,
  };
};

export default function PositioningFundingTypeChart({ countryCode: propCountryCode, currentLang: propLang }: PositioningFundingTypeChartProps) {
  const [metric, setMetric] = useState<MetricType>("funding");
  const [fundingType, setFundingType] = useState<string>("");

  const { params, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang = propLang || urlLang;
  const countryCode = propCountryCode || urlCountryCode;

  // Toutes les destinations sont renvoyées par la route : le type de financement est choisi côté front
  const { data, isLoading } = useQuery({
    queryKey: ["mscaPositioningFundingType", params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  // Liste du menu et libellés tirés des données (destination_code, destination_name_en)
  const fundingTypes = getFundingTypes(data);
  const selectedFundingType = fundingType || fundingTypes[0]?.code || "";

  const processedData = processData(data, countryCode, currentLang, metric, selectedFundingType);

  const options = Options({ processedData, currentLang });
  const config = getConfig(metric, processedData, countryCode);

  return (
    <>
      <Row>
        <Col>
          <Title as="h2" look="h5">
            {getI18nLabel(i18n, "main-title-with-country", currentLang)}
          </Title>
        </Col>
      </Row>
      <div className="positioning-funding-type-chart__controls">
        <div className="select-wrapper">
          <div className="fr-select-group">
            <label className="fr-label" htmlFor="funding-type-select">
              {getI18nLabel(i18n, "funding-type", currentLang)}
            </label>
            <select className="fr-select" id="funding-type-select" value={selectedFundingType} onChange={(e) => setFundingType(e.target.value)}>
              {fundingTypes.map((type) => (
                <option key={type.code} value={type.code}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="segmented-wrapper">
          <SegmentedControl className="fr-segmented--sm" name="positioning-funding-type-metric" label={getI18nLabel(i18n, "display-type", currentLang)}>
            <SegmentedElement checked={metric === "projects"} label={getI18nLabel(i18n, "projects", currentLang)} onClick={() => setMetric("projects")} value="projects" />
            <SegmentedElement checked={metric === "funding"} label={getI18nLabel(i18n, "funding", currentLang)} onClick={() => setMetric("funding")} value="funding" />
          </SegmentedControl>
        </div>
      </div>
      {processedData.countries.length === 0 ? (
        <div className="fr-alert fr-alert--info">
          <p>{getI18nLabel(i18n, "no-data", currentLang)}</p>
        </div>
      ) : (
        <Row className="chart-container chart-container--default">
          <ChartWrapper config={config} options={options} renderData={() => renderDataTable(processedData, currentLang)} />
        </Row>
      )}
    </>
  );
}