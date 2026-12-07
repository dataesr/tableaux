import { SegmentedControl, SegmentedElement, Title } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { getI18nLabel } from "../../../../../utils";
import { formatNumberLang, formatToMillionsLang, formatToPercentLang } from "../../../../../utils/format";
import { getMscaSynthesisByDestination, MscaDestinationData } from "../../../api/msca";
import { fillPlaceholders } from "../../../utils/levelsGet";
import i18n from "./i18n.json";

import "./styles.scss";

type ViewMode = "projects" | "funding";

interface MscaDestinationCardsProps {
  countryCode?: string;
  callYear?: string;
}

export default function MscaDestinationCards({ countryCode, callYear }: MscaDestinationCardsProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("projects");
  const [searchParams] = useSearchParams();
  const lang: "fr" | "en" = searchParams.get("language") === "en" ? "en" : "fr";

  const { data, isLoading } = useQuery<MscaDestinationData[]>({
    queryKey: ["msca-synthesis-by-destination", countryCode, callYear],
    queryFn: () => getMscaSynthesisByDestination({ country_code: countryCode, call_year: callYear }),
  });

  if (isLoading) {
    return (
      <div className="msca-destination-section">
        <h2>{getI18nLabel(i18n, "destination-title", lang)}</h2>
        <div className="msca-stat-cards">
          {[1, 2, 3, 4].map((i) => (
            <MscaStatCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) return null;

  // Trier les données selon destination_sort
  const sortedData = [...data].sort((a, b) => String(a.destination_sort).localeCompare(String(b.destination_sort), undefined, { numeric: true }));

  return (
    <div className="msca-destination-section">
      <div className="section-header">
        <Title as="h2" look="h5">
          {getI18nLabel(i18n, "destination-title", lang)}
        </Title>
        <SegmentedControl className="fr-segmented--sm" name="msca-destination-view-mode">
          <SegmentedElement checked={viewMode === "projects"} label={getI18nLabel(i18n, "view-projects", lang)} onClick={() => setViewMode("projects")} value="projects" />
          <SegmentedElement checked={viewMode === "funding"} label={getI18nLabel(i18n, "view-funding", lang)} onClick={() => setViewMode("funding")} value="funding" />
        </SegmentedControl>
      </div>
      <div className="msca-stat-cards">
        {sortedData.map((dest) => (
          <MscaStatCard key={dest.destination_code} data={dest} viewMode={viewMode} lang={lang} />
        ))}
      </div>
    </div>
  );
}

// ─── MscaStatCard ─────────────────────────────────────────────────────────────

function MscaStatCard({ data, viewMode, lang }: { data: MscaDestinationData; viewMode: ViewMode; lang: "fr" | "en" }) {
  const tooltipId = useId();
  const fullLabel = data.destination_name_en || data.destination_code;
  // Libellé trop long : on affiche le code, le nom complet reste au survol
  const isTooLong = fullLabel.length > 40;
  const label = isTooLong ? data.destination_code : fullLabel;
  const evaluatedProjects = data.evaluated?.total_projects || 0;
  const successfulProjects = data.successful?.total_projects || 0;
  const successRate = evaluatedProjects > 0 ? (successfulProjects / evaluatedProjects) * 100 : 0;

  return (
    <div className="msca-stat-card">
      <div className="stat-card-header">
        <Title as="h3" className="stat-card-title">
          <span title={fullLabel}>{label}</span>
        </Title>
        {!isTooLong && <span className="stat-card-code">{data.destination_code}</span>}
      </div>

      {viewMode === "projects" ? (
        <>
          <div className="stat-card-stats">
            <div className="stat-group">
              <div className="stat-label">{getI18nLabel(i18n, "evaluated-projects", lang)}</div>
              <div className="stat-value">{formatNumberLang(evaluatedProjects, lang)}</div>
            </div>
            <div className="stat-group">
              <div className="stat-label">{getI18nLabel(i18n, "successful-projects", lang)}</div>
              <div className="stat-value">{formatNumberLang(successfulProjects, lang)}</div>
            </div>
          </div>
          <div className="success-rate">
            <span className="rate-label">
              {getI18nLabel(i18n, "success-rate", lang)}
              <button className="info-button" aria-describedby={tooltipId} type="button">
                <span className="fr-icon-information-line" aria-hidden="true"></span>
              </button>
              <span className="fr-tooltip fr-placement" id={tooltipId} role="tooltip" aria-hidden="true">
                {fillPlaceholders(getI18nLabel(i18n, "tooltip-success-rate", lang), {
                  successful: formatNumberLang(successfulProjects, lang),
                  evaluated: formatNumberLang(evaluatedProjects, lang),
                })}
              </span>
            </span>
            <span className="rate-value">{formatToPercentLang(successRate, lang)}</span>
          </div>
        </>
      ) : (
        <div className="stat-card-stats">
          <div className="stat-group">
            <div className="stat-label">{getI18nLabel(i18n, "participants", lang)}</div>
            <div className="stat-value">{formatNumberLang(data.successful?.total_involved || 0, lang)}</div>
          </div>
          <div className="stat-group">
            <div className="stat-label">{getI18nLabel(i18n, "obtained-funding", lang)}</div>
            <div className="stat-value funding">{formatToMillionsLang(data.successful?.total_funding_project || 0, lang)}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function MscaStatCardSkeleton() {
  return (
    <div className="msca-stat-card">
      <div className="stat-card-header">
        <div style={{ width: "60%", height: "1rem", background: "rgba(0,0,0,.08)", borderRadius: 4 }}></div>
        <div style={{ width: "3rem", height: "1.5rem", background: "rgba(0,0,0,.08)", borderRadius: 4 }}></div>
      </div>
      <div className="stat-card-stats">
        <div className="stat-group">
          <div style={{ width: "80%", height: "0.75rem", background: "rgba(0,0,0,.06)", borderRadius: 4, marginBottom: 4 }}></div>
          <div style={{ width: "50%", height: "1.1rem", background: "rgba(0,0,0,.08)", borderRadius: 4 }}></div>
        </div>
        <div className="stat-group">
          <div style={{ width: "80%", height: "0.75rem", background: "rgba(0,0,0,.06)", borderRadius: 4, marginBottom: 4 }}></div>
          <div style={{ width: "50%", height: "1.1rem", background: "rgba(0,0,0,.08)", borderRadius: 4 }}></div>
        </div>
      </div>
    </div>
  );
}