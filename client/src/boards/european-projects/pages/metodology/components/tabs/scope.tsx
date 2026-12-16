import { Button, Modal, ModalContent, ModalTitle, Title, Text, Badge } from "@dataesr/dsfr-plus"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
const { VITE_APP_SERVER_URL } = import.meta.env

import "./scope.scss"

interface Entity {
  _id: string
  entities_name: string
  entities_acronym?: string | null
}

interface Country {
  country_code: string
  country_name_fr: string
  entities: Entity[]
}

function entityLabel(entity: Entity) {
  if (!entity || !entity.entities_name) return ""
  if (!entity.entities_acronym) return entity.entities_name
  return `${entity.entities_name} (${entity.entities_acronym})`
}

function EntitiesList({ country }: { country: Country }) {
  const labels = country.entities.map(entityLabel).join(", ")
  return <div className="ep-methodology-entities-preview">{labels}</div>
}

export default function Scope() {
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null)
  const { data: entitiesByCountry, isLoading } = useQuery({
    queryKey: ["isEjo entities"],
    queryFn: () => fetch(`${VITE_APP_SERVER_URL}/european-projects/methodology/entities`).then((res) => res.json()),
  })
  return (
    <>
      <Title as="h2" look="h4" className="fr-mb-2w">
        Le périmètre des données retenues pour l'analyse
      </Title>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>Projets évalués</strong>
            <br />
            Ensemble des propositions déposées et évaluées, hors propositions inadmissibles, inéligibles, retirées ou sans information sur leur état d’évaluation.
          </li>
          <li className="fr-mb-2w">
            <strong>Projets lauréats</strong>
            <br />
            Ensemble des projets lauréats, hors projets rejetés lors de la négociation. Sont pris en compte les projets signés, suspendus, terminés, clôturés et en cours de négociation.
          </li>
          <li className="fr-mb-2w">
            <strong>Programmes</strong>
            <br />
            Le programme EURATOM n'est pas intégré aux données eCorda pour Horizon Europe (2021-2027). Il est donc exclu des calculs pour les PCRI précédents.
            <br />
            Pour les évolutions, l'analyse couvre l'ensemble des PCRI depuis le FP6 (2002-2006). Pour le FP6 sont uniquement disponibles les projets lauréats.
          </li>
          <li className="fr-mb-2w">
            <strong>Pays</strong>
            <br />
            Les territoires d'outre-mer sont rattachés au pays dont ils dépendent, qu'il s'agisse d'un État membre ou non (par exemple, Porto Rico et Guam sont comptabilisés avec les États-Unis). Le périmètre « France » inclut donc l'ensemble des
            territoires ultramarins : les départements et régions d'outre-mer (Guadeloupe, Guyane, Martinique, Mayotte, La Réunion), les collectivités d'outre-mer (Polynésie française, Saint-Barthélemy, Saint-Martin, Saint-Pierre-et-Miquelon,
            Wallis-et-Futuna), la Nouvelle-Calédonie, les Terres australes et antarctiques françaises et Clipperton. Il comprend également les écoles françaises à l'étranger : l'École française d'Athènes, l'École française de Rome, la Casa de
            Velázquez (Madrid), l'Institut français d'archéologie orientale (Le Caire) et l'École française d'Extrême-Orient.
          </li>
          <li className="fr-mb-2w">
            <strong>Entités européennes et internationales</strong>
            <br />
            Ces entités ne sont rattachées à aucun pays mais à une zone spécifique (zone européenne ou zone internationale). Leur repérage permet de proposer deux visions de la participation au programme-cadre : une vision proche de celle de la
            Commission européenne, qui les conserve dans le calcul des indicateurs, ou une vision plus nationale, qui les exclut.
            <br />
            Elles comprennent :
            <ul style={{ listStyle: "circle", paddingLeft: "1.2rem" }}>
              <li>les organisations internationales et intergouvernementales (CERN, ESA, EMBL, ESO, OCDE…),</li>
              <li>les institutions et agences de l'Union européenne, y compris le Centre commun de recherche (JRC),</li>
              <li>les réseaux et associations européens : communautés de la connaissance et de l'innovation de l'EIT, GÉANT, association COST.</li>
            </ul>
            Ces entités sont repérées manuellement. La liste n'est pas exhaustive et peut évoluer en fonction des échanges entre les services.
            <div className="fr-table">
              <div className="fr-table__wrapper">
                <div className="fr-table__container">
                  <div className="fr-table__content">
                    <table id="table-0" className="ep-methodology-entities-table">
                      <caption className="fr-sr-only">Entités par pays</caption>
                      <colgroup>
                        <col />
                        <col />
                        <col />
                      </colgroup>
                      <thead>
                        <tr>
                          <th>Pays</th>
                          <th>Entités</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {isLoading ? (
                          <tr>
                            <td>Loading...</td>
                          </tr>
                        ) : (
                          entitiesByCountry?.map((country: Country) => (
                            <tr key={country.country_code}>
                              <td>
                                {country.country_name_fr} <Badge>{country.entities.length}</Badge>
                              </td>
                              <td>
                                <EntitiesList country={country} />
                              </td>
                              <td>
                                <Button type="button" title="Voir les entités du pays" size="sm" variant="secondary" onClick={() => setSelectedCountry(country)}>
                                  Voir
                                </Button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <Modal isOpen={selectedCountry !== null} hide={() => setSelectedCountry(null)} size="lg">
                  <ModalTitle>{selectedCountry?.country_name_fr} - liste des entités</ModalTitle>
                  <ModalContent>
                    <ul className="ep-methodology-entities-list">
                      {selectedCountry?.entities.map((entity) => (
                        <li key={entity._id}>{entityLabel(entity)}</li>
                      ))}
                    </ul>
                  </ModalContent>
                </Modal>
              </div>
            </div>
          </li>
        </ul>
      </div>
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Les 4 indicateurs de base
      </Title>
      <Text>
        Chaque indicateur peut être mesuré à deux stades : sur les <strong>projets évalués</strong> (ce qui a été demandé) et sur les <strong>projets lauréats</strong> (ce qui a été obtenu).
      </Text>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>Nombre de projets</strong>
            <br />
            Un projet est soit un projet lauréat, soit une proposition évaluée (dite projet évalué). Pour un pays, on compte les projets (ou propositions) dans lesquels au moins une de ses entités participe (trois institutions françaises dans un même
            projet = un seul projet pour la France).
          </li>
          <li className="fr-mb-2w">
            <strong>Nombre de participants et de candidats</strong>
            <br />
            Un <em>candidat</em> est une organisation disposant de la personnalité juridique qui peut déposer une proposition auprès de la Commission européenne, seule ou au sein d’un consortium selon les critères de sélection des appels à projets.
            Elle devient <em>participant</em> lorsque le projet est lauréat.
            <br />
            Pour un pays, on compte le nombre d’entités indépendantes qui participent à un projet donné (trois institutions françaises dans un même projet = trois participants pour la France).
          </li>
          <li className="fr-mb-2w">
            <strong>Nombre de projets coordonnés (ou coordinations)</strong>
            <br />
            Dans la plupart des projets du PCRI, les candidats constituent un consortium composé d’un coordinateur et de participants. Le coordinateur est l'interlocuteur privilégié de la Commission en particulier pendant la négociation, puis tout au
            long du projet. Si le projet est coordonné par une institution française, la France compte une coordination.
            <br />
            <em>Périmètre des coordinations :</em>
            <br />
            La notion de « coordination » s'applique ici strictement aux projets de recherche collaboratifs nécessitant la constitution et l'animation d'un consortium multi-partenaires. Par conséquent, les indicateurs présentés excluent les
            financements à bénéficiaire unique :
            <ul style={{ listStyle: "circle", paddingLeft: "1.2rem" }}>
              <li>ERC (STG, COG, ADG, POC, SyG),</li>
              <li>MSCA (Postdoctoral Fellowships, COFUND),</li>
              <li>EIC Accelerator,</li>
            </ul>
            ainsi que les programmes de réseaux et d'infrastructures spécifiques tels que les actions COST et le projet GEANT, dont les modes de gouvernance et de gestion financière diffèrent des instruments collaboratifs classiques.
          </li>
          <li className="fr-mb-2w">
            <strong>Financements demandés ou obtenus</strong>
            <br />
            Chaque participant déclare le coût total qu’il doit assumer dans un projet et sollicite une aide de l’Union européenne. C’est ce montant, demandé (projets évalués) ou obtenu (projets lauréats), qui est repris dans les analyses.
            <br />
            Un financement obtenu correspond au financement alloué par la Commission européenne pour une participation à un projet donné. Il s'agit d'un engagement, et non de sommes effectivement versées.
          </li>
        </ul>
      </div>
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Des indicateurs de base aux indicateurs dérivés
      </Title>
      <Text>Tous les autres indicateurs du site sont calculés à partir de ces quatre mesures.</Text>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>Parts</strong>
            <br />
            Une part rapporte la valeur d’un pays à celle d’un ensemble de référence (l'ensemble des pays, par exemple), pour chacun des quatre indicateurs, au stade évalué comme au stade lauréat.
            <br />
            <em>Part des financements obtenus par la France = financements obtenus par la France / ensemble des financements obtenus tous pays confondus</em>
          </li>
          <li className="fr-mb-2w">
            <strong>Taux de succès</strong>
            <br />
            Un taux de succès compare ce qui a été obtenu à ce qui a été évalué, pour chacun des quatre indicateurs.
            <br />
            <em>Taux de succès des projets = projets lauréats / projets évalués</em>
            <br />
            <em>Taux de succès des financements = financements obtenus / financements demandés</em>
          </li>
          <li className="fr-mb-2w">
            <strong>Collaborations</strong>
            <br />
            Les collaborations se déduisent des projets et des participations : deux pays collaborent lorsqu'au moins un participant de chaque pays figure dans un même projet. Le nombre de projets en commun mesure l’intensité de la collaboration, et
            la répartition des coordinations au sein des consortiums en précise la nature.
          </li>
        </ul>
      </div>
    </>
  )
}