import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Col, Container, Radio, Row } from "@dataesr/dsfr-plus";
import { useSearchParams } from "react-router-dom";

import { getData } from "./query";
import { comment, getDisplayType, getLabel, INDICATORS, readingKey, renderDataTable, useGetParams } from "./utils";
import optionsSubRates from "./options-sub-rates";
import ChartWrapper from "../../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default";
import { getI18nLabel } from "../../../../../../../utils";

import { EPChartsSources } from "../../../../../config.js";

import i18nLocal from "./i18n.json";
// import Callout from "../../../../../../../components/callout.js";

export default function FundingRankingRates() {
  const [searchParams] = useSearchParams();
  const { params, currentLang } = useGetParams();
  const [sortBy, setSortBy] = useState("successful");

  // Indicateur affiché : seuls les financements sont traités pour l'instant (cf. INDICATORS dans utils et charts dans i18n.json)
  const displayType = getDisplayType("total_fund_eur");

  const chartId = "fundingRankingRates";
  const { data: response, isLoading } = useQuery({
    queryKey: [chartId, params],
    queryFn: () => getData(params),
  });

  if (isLoading || !response) return <DefaultSkeleton />;

  const data = response.data ?? [];

  // Tri selon l'indicateur (demandés / obtenus), puis ajout du pays sélectionné s'il n'est pas dans le top 10
  const prepareData = (data) => {
    const { evaluated, successful } = INDICATORS[displayType];
    const sortKey = sortBy === "evaluated" ? evaluated : successful;
    // Copie avant tri pour ne pas modifier le cache de react-query
    const sortedData = [...data].sort((a, b) => b[sortKey] - a[sortKey]);
    const dataToReturn = sortedData.slice(0, 10);
    const selectedCountry = searchParams.get("country_code");
    if (selectedCountry) {
      const pos = sortedData.findIndex((item) => item.id === selectedCountry);
      if (pos >= 10) {
        dataToReturn.pop();
        dataToReturn.push(sortedData[pos]);
      }
    }
    return dataToReturn;
  };

  const chartData = prepareData(data);

  const configChartFundingRankingSubRates = {
    id: chartId,
    title: {
      fr: getLabel(displayType, "title", "fr"),
      en: getLabel(displayType, "title", "en"),
    },
    comment: comment(response, displayType),
    readingKey: readingKey(response, chartData, displayType),
    sources: EPChartsSources,
    integrationURL: `/integration?chart_id=${chartId}&${params}`,
  };

  return (
    <Container fluid className="fr-mt-5w">
      {/* <Row>
        <Col>
          <Title as="h2" look="h4">
            {getI18nLabel(i18nLocal, "title", currentLang)}
          </Title>
          <Callout className="callout-style">{getI18nLabel(i18nLocal, "callout", currentLang)}</Callout>
        </Col>
      </Row> */}
      <Row>
        <Col>
          <fieldset className="fr-mb-2w">
            <legend>{getI18nLabel(i18nLocal, "sort-by", currentLang)}</legend>
            <Radio
              checked={sortBy === "evaluated"}
              className="fr-mb-1w"
              defaultValue="evaluated"
              label={getLabel(displayType, "sort-by-evaluated", currentLang)}
              name="FundingRankingRates-radio"
              onChange={(e) => {
                setSortBy((e.target as HTMLInputElement).value);
              }}
            />
            <Radio
              checked={sortBy === "successful"}
              className="fr-mb-1w"
              defaultValue="successful"
              label={getLabel(displayType, "sort-by-successful", currentLang)}
              name="FundingRankingRates-radio"
              onChange={(e) => {
                setSortBy((e.target as HTMLInputElement).value);
              }}
            />
          </fieldset>
        </Col>
      </Row>
      <Row>
        <Col className="chart-container chart-container--default">
          <ChartWrapper
            config={configChartFundingRankingSubRates}
            options={optionsSubRates(chartData, currentLang, displayType)}
            renderData={() => renderDataTable(chartData, currentLang, searchParams.get("country_code") ?? null, displayType)}
          />
        </Col>
      </Row>
    </Container>
  );
}
