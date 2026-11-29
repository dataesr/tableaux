import { Col, Container, Radio, Row, Title } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useSearchParams } from "react-router-dom";
import ChartFooter from "../../../../../../../components/chart-footer/index.js";
import ChartWrapper from "../../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default";
import { EPChartsSources } from "../../../../../config.js";
import i18nGlobal from "../../../../../i18n-global.json";
import i18nLocal from "./i18n.json";
import optionsCoordinationNumber from "./options-coordination_number";
import optionCoordinationNumberSuccessRate from "./options-coordination_number-succes-rate";
import { getData } from "./query";
import { comment, readingKey, renderDataTableCoordination, renderDataTableCoordinationSuccessRate, useGetParams } from "./utils";

export default function FundingRankingCoordination() {
  const [searchParams] = useSearchParams();
  const currentLang = searchParams.get("language") || "fr";
  const [sortBy, setSortBy] = useState("winning");
  const params = useGetParams();

  const i18n = { ...i18nGlobal, ...i18nLocal };
  function getI18nLabel(key) {
    return i18n[key][currentLang];
  }

  const configChart2a = {
    id: "fundingRankingCoordination",
    integrationURL: `/integration?chart_id=FundingRankingCoordination&${params}`,
    title: getI18nLabel("configChart2a-title"),
  };

  const configChart2b = {
    id: "fundingRankingCoordinationSuccessRate",
    integrationURL: `/integration?chart_id=FundingRankingCoordination&${params}`,
    title: getI18nLabel("configChart2b-title"),
  };

  // response : { data: [...pays], level }
  const { data: response, isLoading } = useQuery({
    queryKey: ["fundingRankingCoordination", params],
    queryFn: () => getData(params),
  });

  if (isLoading || !response) return <DefaultSkeleton />;

  const data = response.data ?? [];

  const prepareData = (data) => {
    const sortKey = sortBy === "submitted" ? "total_coordination_number_evaluated" : "total_coordination_number_successful";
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
          {/* <Callout className="callout-style">
            Ce graphique présente le classement des pays en fonction du nombre de coordinations de projets européens déposés et lauréats. Les coordinations représentent le rôle principal dans un projet européen. La barre bleue indique le nombre de
            coordinations de projets déposés (évalués), tandis que la barre verte indique le nombre de coordinations de projets lauréats.
            <br />
            Le second graphique illustre le taux de succès des coordinations de projets pour chaque pays, comparant le pays sélectionné à la moyenne européenne.
          </Callout> */}
        </Col>
      </Row>
      <Row>
        <Col>
          <fieldset className="fr-mb-2w">
            <legend>{getI18nLabel("sort-by")}</legend>
            <Radio
              checked={sortBy === "submitted"}
              className="fr-mb-1w"
              defaultValue="submitted"
              label={getI18nLabel("sort-by-submitted-projects")}
              name="FundingRankingCoordination-radio"
              onChange={(e) => {
                setSortBy((e.target as HTMLInputElement).value);
              }}
            />
            <Radio
              checked={sortBy === "winning"}
              className="fr-mb-1w"
              defaultValue="winning"
              label={getI18nLabel("sort-by-winning-projects")}
              name="FundingRankingCoordination-radio"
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
            config={configChart2a}
            options={optionsCoordinationNumber(prepareData(data), currentLang)}
            renderData={() => renderDataTableCoordination(prepareData(data), currentLang, searchParams.get("country_code") ?? null)}
          />
        </Col>
        <Col xs={12}>
          <ChartWrapper
            config={configChart2b}
            options={optionCoordinationNumberSuccessRate(prepareData(data), currentLang)}
            renderData={() => renderDataTableCoordinationSuccessRate(prepareData(data), currentLang, searchParams.get("country_code") ?? null)}
          />
        </Col>
        <Col xs={12} md={12} className="chart-footer">
          <ChartFooter comment={comment(response)} readingKey={readingKey(response)} sources={EPChartsSources} />
        </Col>
      </Row>
    </Container>
  );
}