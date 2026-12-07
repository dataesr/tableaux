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
import type { ProcessedPositioningByScientificDomainData } from "./utils";
import { getTextVars, processData, renderDataTable, SCIENTIFIC_DOMAINS, useGetParams, type ScientificDomainCode } from "./utils";
import "./styles.scss";

type MetricType = "projects" | "funding";

interface PositioningScientificDomainChartProps {
  countryCode?: string;
  currentLang?: string;
}

const getConfig = (metric: MetricType, processedData: ProcessedPositioningByScientificDomainData, countryCode: string) => {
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
    id: metric === "projects" ? "mscaPositioningScientificDomainProjects" : "mscaPositioningScientificDomainFunding",
    idQuery: "mscaPositioningScientificDomain",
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
    integrationURL:
      metric === "projects"
        ? "/european-projects/components/pages/msca/charts/positioning-scientific-domain"
        : "/european-projects/components/pages/msca/charts/positioning-scientific-domain-funding",
  };
};

export default function PositioningScientificDomainChart({ countryCode: propCountryCode, currentLang: propLang }: PositioningScientificDomainChartProps) {
  const [metric, setMetric] = useState<MetricType>("funding");
  const [domain, setDomain] = useState<ScientificDomainCode>(SCIENTIFIC_DOMAINS[0].code);

  const { params, currentLang: urlLang, countryCode: urlCountryCode } = useGetParams();
  const currentLang = propLang || urlLang;
  const countryCode = propCountryCode || urlCountryCode;

  const { data, isLoading } = useQuery({
    queryKey: ["mscaPositioningScientificDomain", params, domain],
    queryFn: () => getData(`${params}&scientific_domain=${domain}`),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const processedData = processData(data, countryCode, currentLang, metric, domain);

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
      <div className="positioning-scientific-domain-chart__controls">
        <div className="select-wrapper">
          <div className="fr-select-group">
            <label className="fr-label" htmlFor="scientific-domain-select">
              {getI18nLabel(i18n, "scientific-domain", currentLang)}
            </label>
            <select className="fr-select" id="scientific-domain-select" value={domain} onChange={(e) => setDomain(e.target.value as ScientificDomainCode)}>
              {SCIENTIFIC_DOMAINS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.label[currentLang as "fr" | "en"]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="segmented-wrapper">
          <SegmentedControl className="fr-segmented--sm" name="positioning-scientific-domain-metric" label={getI18nLabel(i18n, "display-type", currentLang)}>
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