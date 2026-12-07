import { Col, Row } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { useSearchParams } from "react-router-dom";

import { getI18nLabel } from "../../../../../utils";
import { formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../utils/format";
import { getCountryAdjectives } from "../../../../../components/country-selector/utils";
import { getMscaSynthesis, MscaSynthesisResponse } from "../../../api/msca";
import { getCountryNameWithDe } from "../../../utils/country-mapping";
import { fillPlaceholders } from "../../../utils/levelsGet";
import i18n from "./i18n.json";

import "./styles.scss";

interface MscaSynthesisCardsProps {
  countryCode?: string;
  callYear?: string;
}

export default function MscaSynthesisCards({ countryCode = "FRA", callYear }: MscaSynthesisCardsProps) {
  const [searchParams] = useSearchParams();
  const lang: "fr" | "en" = searchParams.get("language") === "en" ? "en" : "fr";

  const { data, isLoading } = useQuery<MscaSynthesisResponse>({
    queryKey: ["msca-synthesis", countryCode, callYear],
    queryFn: () => getMscaSynthesis({ country_code: countryCode, call_year: callYear }),
  });

  // Adjectifs du pays : m ou f, au pluriel seulement en français
  const countryAdj = getCountryAdjectives(countryCode, lang);
  const adjFemPlural = lang === "fr" && !countryAdj.f.endsWith("s") ? `${countryAdj.f}s` : countryAdj.f;
  const adjMascPlural = lang === "fr" && !countryAdj.m.endsWith("s") ? `${countryAdj.m}s` : countryAdj.m;

  const placeholders = {
    adjM: adjMascPlural,
    adjF: adjFemPlural,
    countryOf: getCountryNameWithDe(countryCode),
  };
  const label = (key: string) => fillPlaceholders(getI18nLabel(i18n, key, lang), placeholders);

  // Totaux globaux
  const totalFundingSuccessful = data?.successful?.total_funding_project || 0;
  const totalProjectsSuccessful = data?.successful?.total_projects || 0;
  // const totalFundingEvaluated = data?.evaluated?.total_funding_project || 0;
  // const totalProjectsEvaluated = data?.evaluated?.total_projects || 0;
  const totalCandidats = data?.evaluated?.total_involved || 0;

  // Données du pays
  const country = data?.successful?.countries?.[0];
  const countryEval = data?.evaluated?.countries?.[0];

  const countryFunding = country?.total_funding_project || 0;
  const countryFundingEvaluated = countryEval?.total_funding_project || 0;

  const countryParticipants = country?.total_involved || 0;
  const countryCandidats = countryEval?.total_involved || 0;

  const countryProjects = country?.total_projects || 0;
  const countryProjectsEvaluated = countryEval?.total_projects || 0;

  // Parts et taux
  const fundingShare = totalFundingSuccessful > 0 ? countryFunding / totalFundingSuccessful : 0;
  const candidatShare = totalCandidats > 0 ? countryCandidats / totalCandidats : 0;
  const projectsShare = totalProjectsSuccessful > 0 ? countryProjects / totalProjectsSuccessful : 0;

  const succesRateFunding = countryFundingEvaluated > 0 ? countryFunding / countryFundingEvaluated : 0;
  const countrySuccessRate = countryCandidats > 0 ? countryParticipants / countryCandidats : 0;
  const successRateProjects = countryProjectsEvaluated > 0 ? countryProjects / countryProjectsEvaluated : 0;

  return (
    <Row className="msca-synthesis-cards" gutters>
      <Col xs={12} md={4}>
        <MscaCard
          label={label("funding-share-label")}
          value={formatToPercentLang(fundingShare * 100, lang)}
          secondaryValue={formatToMillionsLang(countryFunding, lang)}
          secondaryLabel={label("funding-share-secondary")}
          progressValue={fundingShare}
          loading={isLoading}
          variant="funding-card"
          tooltipText={label("funding-share-tooltip")}
        />
      </Col>
      <Col xs={12} md={4}>
        <MscaCard
          label={label("candidates-share-label")}
          value={formatToPercentLang(candidatShare * 100, lang)}
          secondaryValue={formatNumberLang(countryCandidats, lang)}
          secondaryLabel={label("candidates-share-secondary")}
          progressValue={candidatShare}
          loading={isLoading}
          variant="candidats-card"
          tooltipText={label("candidates-share-tooltip")}
        />
      </Col>
      <Col xs={12} md={4}>
        <MscaCard
          label={label("projects-share-label")}
          value={formatToPercentLang(projectsShare * 100, lang)}
          secondaryValue={formatNumberLang(countryProjects, lang)}
          secondaryLabel={label("projects-share-secondary")}
          progressValue={projectsShare}
          loading={isLoading}
          variant="projects-card"
          tooltipText={label("projects-share-tooltip")}
        />
      </Col>
      <Col xs={12} md={4}>
        <MscaCard
          label={label("funding-rate-label")}
          value={formatToPercentLang(succesRateFunding * 100, lang)}
          progressValue={succesRateFunding}
          loading={isLoading}
          variant="rate-card"
          tooltipText={label("funding-rate-tooltip")}
        />
      </Col>
      <Col xs={12} md={4}>
        <MscaCard
          label={label("individual-rate-label")}
          value={formatToPercentLang(countrySuccessRate * 100, lang)}
          secondaryValue={fillPlaceholders(getI18nLabel(i18n, "individual-rate-secondary", lang), {
            participants: formatNumberLang(countryParticipants, lang),
            candidates: formatNumberLang(countryCandidats, lang),
          })}
          progressValue={countrySuccessRate}
          loading={isLoading}
          variant="rate-card"
          tooltipText={label("individual-rate-tooltip")}
        />
      </Col>
      <Col xs={12} md={4}>
        <MscaCard
          label={label("projects-rate-label")}
          value={formatToPercentLang(successRateProjects * 100, lang)}
          progressValue={successRateProjects}
          loading={isLoading}
          variant="rate-card"
          tooltipText={label("projects-rate-tooltip")}
        />
      </Col>

    </Row>
  );
}

// ─── Composant de carte interne ───────────────────────────────────────────────

interface MscaCardProps {
  label: string;
  value: string;
  secondaryValue?: string;
  secondaryLabel?: string;
  progressValue?: number;
  loading: boolean;
  variant?: string;
  tooltipText?: string;
}

function MscaCard({ label, value, secondaryValue, secondaryLabel, progressValue = 0, loading, variant = "", tooltipText }: MscaCardProps) {
  const tooltipId = useId();

  return (
    <div className={`msca-synthesis-card ${variant}`}>
      {loading ? (
        <>
          <div className="loader-skeleton loader-label"></div>
          <div className="loader-skeleton loader-number"></div>
          {secondaryValue && <div className="loader-skeleton loader-secondary"></div>}
          <div className="loader-skeleton loader-bottom-bar"></div>
        </>
      ) : (
        <>
          <div className="card-content">
            <div className="card-header">
              <p className="label">{label}</p>
              {tooltipText && (
                <div className="fr-tooltip__container">
                  <button className="info-button" aria-describedby={tooltipId} type="button">
                    <span className="fr-icon-information-line" aria-hidden="true"></span>
                  </button>
                  <span className="fr-tooltip fr-placement" id={tooltipId} role="tooltip" aria-hidden="true">
                    {tooltipText}
                  </span>
                </div>
              )}
            </div>
            <p className="nb">{value}</p>
            {secondaryValue && (
              <p className="secondary-value">
                {secondaryValue}
                {secondaryLabel && <span className="secondary-label">{secondaryLabel}</span>}
              </p>
            )}
          </div>
          <div className="bottom-progress-bar">
            <div className="progress-fill" style={{ width: `${Math.min(progressValue * 100, 100)}%` }}></div>
          </div>
        </>
      )}
    </div>
  );
}