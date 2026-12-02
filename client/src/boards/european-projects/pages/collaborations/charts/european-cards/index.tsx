import { Badge, Col, Row, Text } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { formatNumberLang } from "../../../../../../utils/format";
import { isAnEuropeanUnionCountry, getEuropeanUnionCountriesIso3 } from "../../../../../../utils/countries";
import { fillPlaceholders } from "../../../../utils/levelsGet";
import { CollaborationData, getEuropeanCollaborations, getEuropeanCollaborationsTotal } from "./query";
import { useGetParams } from "./utils";
import i18n from "./i18n.json";

import "../../../../../../components/charts-skeletons/styles.scss";
import "./styles.scss";

export default function EuropeanCards() {
  const [searchParams] = useSearchParams();
  const params = useGetParams();

  const currentLang: "fr" | "en" = searchParams.get("language") === "en" ? "en" : "fr";
  const countryCode = searchParams.get("country_code") || "FRA";

  const getI18nLabel = (key: string) => i18n[key][currentLang];

  const { data, isLoading } = useQuery<CollaborationData[]>({
    queryKey: ["getEuropeanCollaborations", params],
    queryFn: () => getEuropeanCollaborations(params),
  });

  // Pays UE et associés, sans le pays sélectionné, triés par nombre de projets communs
  const euData =
    data
      ?.filter((item) => isAnEuropeanUnionCountry(item.country_code) && item.country_code !== countryCode)
      .sort((a, b) => b.total_collaborations - a.total_collaborations) || [];

  // Nombre de projets distincts avec au moins un partenaire UE
  // (les pays UE sans projet commun n'ajoutent rien : on passe uniquement les partenaires présents)
  const euCountryCodes = euData.map((item) => item.country_code);
  const { data: dataTotal, isLoading: isLoadingTotal } = useQuery({
    queryKey: ["getEuropeanCollaborationsTotal", params, euCountryCodes],
    queryFn: () => getEuropeanCollaborationsTotal(params, euCountryCodes),
    enabled: euCountryCodes.length > 0,
  });
  const totalProjects = dataTotal?.total_projects ?? 0;

  const totalCountries = euData.length;
  const top5Countries = euData.slice(0, 5);

  // Moyenne des projets communs par pays partenaire (somme des projets par pays / nombre de pays)
  const sumByCountry = euData.reduce((acc, item) => acc + item.total_collaborations, 0);
  const avgCollaborations = totalCountries > 0 ? Math.round(sumByCountry / totalCountries) : 0;

  // Partenaires possibles : tous les pays UE et associés, sauf le pays sélectionné s'il en fait partie
  const nbEuPartners = getEuropeanUnionCountriesIso3().length - (isAnEuropeanUnionCountry(countryCode) ? 1 : 0);

  if (isLoading || isLoadingTotal) {
    return (
      <Row gutters>
        <Col xs={12}>
          <div className="default-skeleton european-cards__skeleton" />
        </Col>
        {[1, 2, 3].map((i) => (
          <Col key={i} xs={12} md={4}>
            <div className="default-skeleton european-cards__skeleton--card" />
          </Col>
        ))}
      </Row>
    );
  }

  return (
    <Row gutters>
      {/* Reading key */}
      <Col xs={12}>
        <div className="fr-card european-cards__reading-key">
          <div className="fr-card__body">
            <div className="fr-card__content">
              <span className="fr-icon-information-fill european-cards__reading-key-icon" aria-hidden="true" />
              <div>
                <Text size="sm" className="fr-mb-0">
                  {getI18nLabel("reading-key")}
                </Text>
              </div>
            </div>
          </div>
        </div>
      </Col>

      {/* Total collaborations */}
      <Col xs={12} md={4}>
        <div className="fr-card european-cards__stat-card">
          <div className="fr-card__body">
            <div className="fr-card__content">
              <div className="european-cards__stat-header">
                <span className="fr-icon-team-fill european-cards__stat-icon" aria-hidden="true" />
                <Text size="sm" className="fr-mb-0 european-cards__text-grey">
                  {getI18nLabel("eu-projects")}
                </Text>
              </div>
              <div className="european-cards__stat-number">{formatNumberLang(totalProjects, currentLang)}</div>
              <Text size="xs" className="fr-mt-1w fr-mb-0 european-cards__text-grey">
                {fillPlaceholders(getI18nLabel("average"), { value: formatNumberLang(avgCollaborations, currentLang) })}
              </Text>
            </div>
          </div>
        </div>
      </Col>

      {/* Countries count */}
      <Col xs={12} md={4}>
        <div className="fr-card european-cards__stat-card">
          <div className="fr-card__body">
            <div className="fr-card__content">
              <div className="european-cards__stat-header">
                <span className="fr-icon-earth-fill european-cards__stat-icon" aria-hidden="true" />
                <Text size="sm" className="fr-mb-0 european-cards__text-grey">
                  {getI18nLabel("partner-countries")}
                </Text>
              </div>
              <div className="european-cards__stat-number">{totalCountries}</div>
              <Text size="xs" className="fr-mt-1w fr-mb-0 european-cards__text-grey">
                {fillPlaceholders(getI18nLabel("out-of-eu-countries"), { value: nbEuPartners })}
              </Text>
            </div>
          </div>
        </div>
      </Col>

      {/* Top 5 partners */}
      <Col xs={12} md={4}>
        <div className="fr-card european-cards__stat-card">
          <div className="fr-card__body">
            <div className="fr-card__content">
              <div className="european-cards__stat-header european-cards__stat-header--top5">
                <span className="fr-icon-trophy-fill european-cards__stat-icon" aria-hidden="true" />
                <Text size="sm" className="fr-mb-0 european-cards__text-grey">
                  {getI18nLabel("top-5-partners")}
                </Text>
              </div>
              <div className="european-cards__top5-list">
                {top5Countries.map((country, index) => (
                  <div key={country.country_code} className="european-cards__top5-item">
                    <div className="european-cards__top5-item-left">
                      <Badge
                        size="sm"
                        color={
                          index === 0 ? "yellow-tournesol" : index === 1 ? "beige-gris-galet" : index === 2 ? "orange-terre-battue" : "blue-ecume"
                        }
                      >
                        {index + 1}
                      </Badge>
                      <Text size="sm" className="fr-mb-0" bold={index === 0}>
                        {country[`country_name_${currentLang}`]}
                      </Text>
                    </div>
                    <Text size="sm" className="fr-mb-0 european-cards__text-grey">
                      {formatNumberLang(country.total_collaborations, currentLang)}
                    </Text>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Col>
    </Row>
  );
}