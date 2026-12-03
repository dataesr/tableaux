import { Button, Col, Row, Title } from "@dataesr/dsfr-plus";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import BoardsSuggestComponent from "../../../../../../components/boards-suggest-component";
import Callout from "../../../../../../components/callout";
import { getI18nLabel } from "../../../../../../utils";
import { isAnEuropeanUnionCountry } from "../../../../../../utils/countries";
// import CollaborationsByContinent from "../../../collaborations/charts/collaborations-by-continent";
import CountriesCollaborationsBubble from "../../../collaborations/charts/countries-collaborations-bubble";
import CountriesCollaborationsTable from "../../../collaborations/charts/countries-collaborations-table";
// import CountryNeighbourgs from "../../../collaborations/charts/country-neighbourgs";
// import EntityVariablePie from "../../../collaborations/charts/entity-variable-pie";
import EuropeanCards from "../../../collaborations/charts/european-cards";
import EuropeanMap from "../../../collaborations/charts/european-map";
import MapOfEuropeCollaborationsFlow from "../../../collaborations/charts/map-of-europe-collaborations-flow";

const i18n = {
  "collaboration-title": {
    fr: "Les collaborations",
    en: "All collaborations",
  },
  "collaboration-callout": {
    fr: "Cette page présente les collaborations entre les participants du pays sélectionné et ceux des autres pays au sein des consortiums des projets lauréats. Vous pouvez augmenter ou réduire le nombre de pays affichés avec les boutons « Afficher 5 pays de plus » et « Afficher 5 pays de moins ».",
    en: "This page shows the collaborations between participants from the selected country and those from other countries within the consortia of successful projects. You can increase or decrease the number of countries displayed using the “Show 5 more countries” and “Show 5 fewer countries” buttons.",
  },
  "collaborations-by-entity-title": {
    fr: "Répartition des collaborations par entité",
    en: "Collaboration distribution by entity",
  },
  "collaborations-by-entity-callout": {
    fr: "Visualisez la répartition des collaborations du pilier/programme/thématique/destination sélectionné(e) par entité. Vous pouvez rechercher une entité spécifique pour voir ses collaborations. Par exemple, si vous recherchez une université, vous verrez la part des collaborations impliquant cette université par rapport au total des collaborations du pilier/programme/thématique/destination. Toujours dans l'écosystème du pays sélectionné. Cela vous permet d'identifier les entités les plus actives et de comprendre leur rôle dans les collaborations au sein du pays. Attention, seules les entités du pays apparaissent dans la recherche.",
    en: "Visualize the collaboration distribution of the selected pillar/program/topic/destination by entity. You can search for a specific entity to see its collaborations. For example, if you search for a university, you will see the share of collaborations involving that university compared to the total collaborations of the pillar/program/topic/destination. Always within the selected country's ecosystem. This allows you to identify the most active entities and understand their role in collaborations within the country. Note that only entities from the country appear in the search.",
  },
  "focus-on-europe-title": {
    fr: "Focus sur les pays européens et pays associés",
    en: "Focus on European countries and associated countries",
  },
  "more-5": {
    fr: "Afficher plus de pays, triés par nombre de collaborations croissant",
    en: "Show more countries, order by number of collaboration ascending",
  },
  "less-5": {
    fr: "Afficher moins de pays",
    en: "Show fewer countries",
  },
  "more-5-button": {
    fr: "Voir 5 pays de plus",
    en: "Show 5 more countries",
  },
  "less-5-button": {
    fr: "Voir 5 pays de moins",
    en: "Show 5 fewer countries",
  },
};

export default function CollaborationsContent() {
  const [nbToShow, setNbToShow] = useState(10); // Default number of countries to show

  const [searchParams] = useSearchParams();
  const currentLang = searchParams.get("language") || "fr";

  return (
    <>
      <Row gutters className="fr-mt-5w">
        <Col md={6}>
          <Title as="h2" look="h4">
            {getI18nLabel(i18n, "collaboration-title", currentLang)}
          </Title>
        </Col>
        <Col md={6} className="text-right">
          <Button disabled={nbToShow <= 10} onClick={() => setNbToShow((prev) => prev - 5)} size="sm" variant="secondary" title={getI18nLabel(i18n, "less-5", currentLang)}>
            {getI18nLabel(i18n, "less-5-button", currentLang)}
          </Button>
          <Button onClick={() => setNbToShow((prev) => prev + 5)} size="sm" variant="secondary" title={getI18nLabel(i18n, "more-5", currentLang)}>
            {getI18nLabel(i18n, "more-5-button", currentLang)}
          </Button>
        </Col>
      </Row>
      <Row>
        <Col>
          <Callout className="callout-style">{getI18nLabel(i18n, "collaboration-callout", currentLang)}</Callout>
        </Col>
      </Row>
      <Row>
        <Col xs={12} md={6}>
          <MapOfEuropeCollaborationsFlow nbToShow={nbToShow} />
        </Col>
        <Col xs={12} md={6}>
          <CountriesCollaborationsBubble nbToShow={nbToShow} />
        </Col>
      </Row>
      <Row gutters>
        <Col xs={12} md={12} style={{ minWidth: 0, overflowX: "auto" }}>
          <CountriesCollaborationsTable />
        </Col>
        {/* <Col xs={12} lg={5}>
          <CollaborationsByContinent />
        </Col> */}
      </Row>
      {isAnEuropeanUnionCountry(searchParams.get("country_code") || "") && (
        <Row gutters>
          <Col xs={12}>
            <Title as="h2" look="h4" className="fr-mt-5w">
              {getI18nLabel(i18n, "focus-on-europe-title", currentLang)}
            </Title>
          </Col>
          <Col xs={12}>
            <EuropeanCards />
          </Col>
          <Col xs={12}>
            <EuropeanMap />
          </Col>
        </Row>
      )}
      {/* <Row gutters>
        <Col xs={12}>
          <CountryNeighbourgs />
        </Col>
      </Row> */}
      {/* <Row className="fr-mt-5w">
        <Col>
          <Title as="h2" look="h4">
            {getI18nLabel(i18n, "collaborations-by-entity-title", currentLang)}
          </Title>
          <Callout className="callout-style">{getI18nLabel(i18n, "collaborations-by-entity-callout", currentLang)}</Callout>
        </Col>
      </Row>
      <Row>
        <Col>
          <EntityVariablePie />
        </Col>
      </Row> */}
      <Row className="fr-my-5w">
        <Col>
          <BoardsSuggestComponent />
        </Col>
      </Row>
    </>
  );
}
