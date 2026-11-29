import { Col, Container, Radio, Row, Title } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useSearchParams } from "react-router-dom";
import Callout from "../../../../../../../components/callout.js";
import ChartFooter from "../../../../../../../components/chart-footer/index.js";
import ChartWrapper from "../../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default";
import { EPChartsSources } from "../../../../../config.js";
import i18nGlobal from "../../../../../i18n-global.json";
import i18nLocal from "./i18n.json";
import optionsProjects from "./options-projects";
import optionProjectsSuccessRate from "./options-projects-succes-rate";
import { getData } from "./query";
import { comment, readingKey, renderDataTableProjects, renderDataTableProjectsSuccessRate, useGetParams } from "./utils";

export default function FundingRankingProjects() {
  const [searchParams] = useSearchParams();
  const currentLang = searchParams.get("language") || "fr";
  const [sortBy, setSortBy] = useState("successful");
  const params = useGetParams();

  const i18n = { ...i18nGlobal, ...i18nLocal };
  function getI18nLabel(key) {
    return i18n[key][currentLang];
  }

  const configChart4a = {
    id: "fundingRankingProjects",
    integrationURL: `/integration?chart_id=FundingRankingProjects&${params}`,
    title: getI18nLabel("configChart4a-title"),
  };

  const configChart4b = {
    id: "fundingRankingProjectsSuccessRate",
    integrationURL: `/integration?chart_id=FundingRankingProjects&${params}`,
    title: getI18nLabel("configChart4b-title"),
  };

  // response : { data: [...pays], level }
  const { data: response, isLoading } = useQuery({
    queryKey: ["fundingRankingProjects", params],
    queryFn: () => getData(params),
  });

  if (isLoading || !response) return <DefaultSkeleton />;

  const data = response.data ?? [];

  const prepareData = (data) => {
    const sortKey = sortBy === "evaluated" ? "total_projects_evaluated" : "total_projects_successful";
    data.sort((a, b) => b[sortKey] - a[sortKey]);
    // Add selected country if it is not in the top 10
    const dataToReturn = data.slice(0, 10);
    const selectedCountry = searchParams.get("country_code");
    if (selectedCountry) {
      const pos = data.findIndex((item) => item.id === selectedCountry);
      if (pos >= 10 && pos !== -1) {
        dataToReturn.pop();
        const countryData = data[pos];
        dataToReturn.push(countryData);
      }
    }
    return dataToReturn;
  };

  return (
    <Container fluid className="fr-mt-5w">
      <Row>
        <Col>
          <Title as="h2" look="h4">
            {getI18nLabel("title")}
          </Title>
          <Callout className="callout-style">
            Ce graphique illustre le positionnement du pays sélectionné par rapport aux autres pays en fonction du nombre de projets évalués et lauréats. Le second graphique présente le taux de succès du pays sélectionné par rapport à la
            moyenne des pays affichés.
          </Callout>
        </Col>
      </Row>
      <Row>
        <Col>
          <fieldset className="fr-mb-2w">
            <legend>{getI18nLabel("sort-by")}</legend>
            <Radio
              checked={sortBy === "evaluated"}
              className="fr-mb-1w"
              defaultValue="evaluated"
              label={getI18nLabel("sort-by-evaluated-project")}
              name="FundingRankingProjects-radio"
              onChange={(e) => {
                setSortBy((e.target as HTMLInputElement).value);
              }}
            />
            <Radio
              checked={sortBy === "successful"}
              className="fr-mb-1w"
              defaultValue="successful"
              label={getI18nLabel("sort-by-successful-project")}
              name="FundingRankingProjects-radio"
              onChange={(e) => {
                setSortBy((e.target as HTMLInputElement).value);
              }}
            />
          </fieldset>
        </Col>
      </Row>
      <Row className="chart-container chart-container--default">
        <Col xs={12}>
          <ChartWrapper
            config={configChart4a}
            options={optionsProjects(prepareData(data), currentLang)}
            renderData={() => renderDataTableProjects(prepareData(data), currentLang, searchParams.get("country_code") ?? null)}
          />
        </Col>
        <Col xs={12}>
          <ChartWrapper
            config={configChart4b}
            options={optionProjectsSuccessRate(prepareData(data), currentLang)}
            renderData={() => renderDataTableProjectsSuccessRate(prepareData(data), currentLang, searchParams.get("country_code") ?? null)}
          />
        </Col>
        <Col xs={12} md={12} className="chart-footer">
          <ChartFooter comment={comment(response)} readingKey={readingKey(response)} sources={EPChartsSources} />
        </Col>
      </Row>
    </Container>
  );
}