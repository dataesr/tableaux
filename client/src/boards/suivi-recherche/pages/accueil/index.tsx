import { Col, Container, Row, Title } from "@dataesr/dsfr-plus"
import { Link, useLocation } from "react-router-dom"
import { isInnovationVisible } from "../../preview.ts"
import "./styles.scss"

export default function AccueilPage() {
  const { search } = useLocation()

  return (
    <div className="sr-accueil">
      <section className="sr-accueil__hero">
        <Container>
          <Row gutters>
            <Col xs="12" lg="8">
              <p className="sr-accueil__eyebrow fr-mb-1w">Données et indicateurs scientifiques</p>
              <Title as="h1" look="h1" className="fr-mb-2w">
                Suivi de la recherche française
              </Title>
              <p className="fr-text--lead fr-mb-2w">
                Explorez la production scientifique française et son positionnement dans le monde, selon les disciplines et
                les périodes.
              </p>
            </Col>
          </Row>
          <Row gutters>
            <Col xs="12" md="6" lg="4">
              <div className="fr-card fr-enlarge-link">
                <div className="fr-card__body">
                  <div className="fr-card__content">
                    <h3 className="fr-card__title">
                      <Link to="/suivi-recherche/bibliometrie">Bibliométrie</Link>
                    </h3>
                    <p className="fr-card__desc">
                      Poids, influence et prestige des publications d'un pays ou d'un établissement, par discipline et par
                      période.
                    </p>
                  </div>
                </div>
              </div>
            </Col>
            <Col xs="12" md="6" lg="4">
              <div className="fr-card fr-enlarge-link">
                <div className="fr-card__body">
                  <div className="fr-card__content">
                    <h2 className="fr-card__title">
                      <Link to="/suivi-recherche/financements">Financements et distinctions</Link>
                    </h2>
                    <p className="fr-card__desc">
                      Bourses ERC, projets ANR, nominations à l'IUF et médailles du CNRS d'un pays ou d'un établissement.
                    </p>
                  </div>
                </div>
              </div>
            </Col>
            {isInnovationVisible(search) && (
              <Col xs="12" md="6" lg="4">
                <div className="fr-card fr-enlarge-link">
                  <div className="fr-card__body">
                    <div className="fr-card__content">
                      <h2 className="fr-card__title">
                        <Link to="/suivi-recherche/innovation?preview=innovation">Innovation</Link>
                      </h2>
                      <p className="fr-card__desc">Startups, brevets, entreprises privées.</p>
                    </div>
                  </div>
                </div>
              </Col>
            )}
          </Row>
        </Container>
      </section>
    </div>
  )
}
