import { Container, Row, Col, Title } from "@dataesr/dsfr-plus";
import { useSearchParams } from "react-router-dom";
import FundingByCountry from "./charts/funding-by-country";
import FundingStackedArea from "./charts/funding-stacked-area";
import CountriesHeatmap from "./charts/countries-heatmap";
import CountriesRanking from "./charts/countries-ranking";
// import EfficiencyScatter from "./charts/efficiency-scatter";
import SuccessRateEvolution from "./charts/success-rate-evolution";
import Callout from "../../../../components/callout";
import { getI18nLabel } from "../../../../utils";
import { renderBold } from "../../utils/levelsGet";

import i18n from "./i18n.json";

export default function EvolutionPcri() {
  const [searchParams] = useSearchParams();
  const currentLang = searchParams.get("language") || "fr";

  return (
    <Container as="section" className="fr-mt-2w">
      <Row>
        <Col>
          <Title as="h2">
            {getI18nLabel(i18n, "title-line1", currentLang)} <br />
            {getI18nLabel(i18n, "title-line2", currentLang)}
          </Title>
        </Col>
      </Row>
      <Row>
        <Col>
          <Callout className="callout-style">{renderBold(getI18nLabel(i18n, "callout", currentLang))}</Callout>
        </Col>
      </Row>
      <Row className="fr-my-3w">
        <Col>
          <FundingStackedArea />
        </Col>
      </Row>
      <Row className="fr-my-5w">
        <Col>
          <SuccessRateEvolution />
        </Col>
      </Row>
      <Row className="fr-my-5w">
        <Col>
          <CountriesHeatmap />
        </Col>
      </Row>
      <Row className="fr-my-5w">
        <Col>
          <CountriesRanking />
        </Col>
      </Row>
      {/* <Row className="fr-my-5w">
        <Col>
          <EfficiencyScatter />
        </Col>
      </Row> */}
      <Row className="fr-my-5w">
        <Col>
          <FundingByCountry />
        </Col>
      </Row>
    </Container>
  );
}