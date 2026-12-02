import { useQuery } from "@tanstack/react-query";
import { Badge, Col, Row, Container, Title } from "@dataesr/dsfr-plus";
import { useSearchParams } from "react-router-dom";

import { getNeighbouringCountriesFromIso3 } from "../../../../../../utils";
import { formatNumberLang, formatToPercentLang } from "../../../../../../utils/format";
// import { getCountryNameWithArticle, getCountryNameWithDe } from "../../../../utils/country-mapping";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { fillPlaceholders, renderBold } from "../../../../utils/levelsGet";
import { getCollaborations, getCollaborationsTotal } from "./query";
import { useGetParams } from "./utils";
import i18nGlobal from "../../../../i18n-global.json";
import i18nLocal from "./i18n.json";

export default function CountryNeighbourgs() {
  const [searchParams] = useSearchParams();
  const currentLang: "fr" | "en" = searchParams.get("language") === "en" ? "en" : "fr";
  const country_code = searchParams.get("country_code") || "FRA";
  const params = useGetParams();

  // Requête pour récupérer les données de collaboration (projets communs par pays partenaire)
  const { data: collaborationsData, isLoading: isLoadingCollaborations } = useQuery({
    queryKey: ["CountriesCollaborations", params],
    queryFn: () => getCollaborations(params),
  });

  // Requête pour récupérer les pays frontaliers (codes ISO3)
  const { data: dataCountries, isLoading: isLoadingCountries } = useQuery({
    queryKey: ["getNeighbouringCountriesFromIso3", country_code],
    queryFn: () => getNeighbouringCountriesFromIso3(country_code),
  });

  // Nombre total de projets en collaboration (compte distinct des project_id)
  const { data: dataTotal, isLoading: isLoadingTotal } = useQuery({
    queryKey: ["getCollaborationsTotal", params],
    queryFn: () => getCollaborationsTotal(params),
  });

  // Nombre de projets distincts avec au moins un pays frontalier
  const { data: dataNeighboursTotal, isLoading: isLoadingNeighboursTotal } = useQuery({
    queryKey: ["getCollaborationsTotal", params, dataCountries],
    queryFn: () => getCollaborationsTotal(params, dataCountries),
    enabled: !!dataCountries?.length,
  });

  const i18n = { ...i18nGlobal, ...i18nLocal };
  function getI18nLabel(key: string) {
    return i18n[key]?.[currentLang] || key;
  }

  // "1 projet" / "1 234 projets"
  const projectsLabel = (count: number) => `${formatNumberLang(count, currentLang)} ${getI18nLabel(count > 1 ? "projects" : "project")}`;

  // Affichage d'un message de chargement pendant que les données se chargent
  if (isLoadingCollaborations || isLoadingCountries || isLoadingTotal || isLoadingNeighboursTotal) {
    return (
      <Row>
        <Col>
          <div className="fr-tile fr-mt-2w">
            <div className="fr-tile__body">
              <div className="fr-tile__content">
                <p>{getI18nLabel("loading")}</p>
              </div>
            </div>
          </div>
        </Col>
      </Row>
    );
  }

  if (!collaborationsData) {
    return null;
  }

  const neighbours: string[] = dataCountries ?? [];

  // Pays frontaliers avec au moins un projet commun
  const neighboursWithProjects = neighbours.filter((code) => collaborationsData.some((item) => item.country_code === code)).length;

  const totalProjects = dataTotal?.total_projects ?? 0;
  const neighboursProjects = dataNeighboursTotal?.total_projects ?? 0;
  const share = totalProjects > 0 ? (neighboursProjects / totalProjects) * 100 : 0;

  // {countryOf} : "de la France" (fr) / "France" (en)
  // const countryOf = currentLang === "fr" ? getCountryNameWithDe(country_code) : getCountryNameWithArticle(country_code, "en");
  const countryAdj = getCountryAdjectives(country_code, currentLang);

  // Pluriel seulement en français
  const adjMascPlural =
  currentLang === "fr" && !countryAdj.m.endsWith("s") ? `${countryAdj.m}s` : countryAdj.m;

  return (
    <Container fluid className="fr-mt-5w">
      <Row>
        <Col>
          <Title as="h2" look="h4" className="fr-mb-3w">
            {getI18nLabel("title")}
          </Title>
        </Col>
      </Row>
      <Row>
        <Col>
          <div className="fr-tile fr-mt-2w">
            <div className="fr-tile__body">
              <div className="fr-tile__content">
                <h3 className="fr-tile__title">
                  <span className="fr-icon-earth-fill fr-mr-1w" aria-hidden="true" />
                  <br />
                  {getI18nLabel("neighbouring-countries")}
                  <br />
                  <Badge>{fillPlaceholders(getI18nLabel("badge"), { withProjects: neighboursWithProjects, total: neighbours.length })}</Badge>
                </h3>
                <p className="fr-tile__desc">
                  {neighbours.length === 0
                    ? getI18nLabel("no-neighbours")
                    : renderBold(
                        fillPlaceholders(getI18nLabel("description"), {
                          adjMascPlural,
                          projects: projectsLabel(neighboursProjects),
                          share: formatToPercentLang(share, currentLang),
                        })
                      )}
                </p>
              </div>
            </div>
          </div>
        </Col>
      </Row>
    </Container>
  );
}