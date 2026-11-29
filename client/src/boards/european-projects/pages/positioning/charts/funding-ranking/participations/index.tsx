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
import optionsNumberInvolved from "./options-number_involved";
import optionNumberInvolvedSuccessRate from "./options-number_involved-succes-rate";
import { getData } from "./query";
import { comment, readingKey, renderDataTableParticipations, renderDataTableParticipationsSuccessRate, useGetParams } from "./utils";

export default function FundingRankingParticipations() {
  const [searchParams] = useSearchParams();
  const currentLang = searchParams.get("language") || "fr";
  const [sortBy, setSortBy] = useState("participants");
  const params = useGetParams();

  const i18n = { ...i18nGlobal, ...i18nLocal };
  function getI18nLabel(key) {
    return i18n[key][currentLang];
  }

  const configChart3a = {
    id: "fundingRankingInvolved",
    integrationURL: `/integration?chart_id=FundingRankingParticipations&${params}`,
    title: getI18nLabel("configChart3a-title"),
  };

  const configChart3b = {
    id: "fundingRankingInvolvedSuccessRate",
    integrationURL: `/integration?chart_id=FundingRankingParticipations&${params}`,
    title: getI18nLabel("configChart3b-title"),
  };

  // response : { data: [...pays], level }
  const { data: response, isLoading } = useQuery({
    queryKey: ["fundingRankingParticipations", params],
    queryFn: () => getData(params),
  });

  if (isLoading || !response) return <DefaultSkeleton />;

  const data = response.data ?? [];

  const prepareData = (data) => {
    const sortKey = sortBy === "candidates" ? "total_number_involved_evaluated" : "total_number_involved_successful";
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
            Ce graphique illustre le positionnement du pays sélectionné par rapport aux autres pays en fonction du nombre de participants impliqués dans les projets évalués et réussis (lauréats). La barre bleue représente le nombre de participants
            dans les projets évalués, tandis que la barre verte indique le nombre de participants dans les projets réussis. Le classement est basé sur ces deux critères, offrant une perspective comparative sur l'engagement des pays dans les projets
            européens.
            <br />
            Le second graphique présente le taux de succès des participants du pays sélectionné par rapport à la moyenne européenne, fournissant ainsi une évaluation de l'efficacité des participations nationales dans les projets financés.
          </Callout> */}
        </Col>
      </Row>
      <Row>
        <Col>
          <fieldset className="fr-mb-2w">
            <legend>{getI18nLabel("sort-by")}</legend>
            <Radio
              checked={sortBy === "candidates"}
              className="fr-mb-1w"
              defaultValue="candidates"
              label={getI18nLabel("sort-by-candidates")}
              name="FundingRankingParticipations-radio"
              onChange={(e) => {
                setSortBy((e.target as HTMLInputElement).value);
              }}
            />
            <Radio
              checked={sortBy === "participants"}
              className="fr-mb-1w"
              defaultValue="participants"
              label={getI18nLabel("sort-by-participants")}
              name="FundingRankingParticipations-radio"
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
            config={configChart3a}
            options={optionsNumberInvolved(prepareData(data), currentLang)}
            renderData={() => renderDataTableParticipations(prepareData(data), currentLang, searchParams.get("country_code") ?? null)}
          />
        </Col>
        <Col xs={12}>
          <ChartWrapper
            config={configChart3b}
            options={optionNumberInvolvedSuccessRate(prepareData(data), currentLang)}
            renderData={() => renderDataTableParticipationsSuccessRate(prepareData(data), currentLang, searchParams.get("country_code") ?? null)}
          />
        </Col>
        <Col xs={12} md={12} className="chart-footer">
          <ChartFooter comment={comment(response)} readingKey={readingKey(response)} sources={EPChartsSources} />
        </Col>
      </Row>
    </Container>
  );
}
