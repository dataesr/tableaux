import { useSearchParams } from "react-router-dom";

import { isEjoParam } from "../../../../../utils/params";
import { getI18nLabel } from "../../../../../../../utils";

import { getCountryNameWithArticle } from "../../../../../utils/country-mapping";
import { fillPlaceholders, renderBold, type Lang } from "../../../../../utils/levelsGet";
import i18n from "../../../../../i18n-global.json";
import { formatToPercentLang } from "../../../../../../../utils/format";
import { getLevelFromResponse, getLevelText, getSelectedText } from "../../../levels-text";
import i18nLocal from "./i18n.json";

export function useGetParams() {
  const [searchParams] = useSearchParams();

  const params: string[] = [];

  // Récupérer le paramètre country_code s'il existe
  const countryCode = searchParams.get("country_code");
  if (countryCode) {
    params.push(`country_code=${countryCode}`);
  }

  // Récupérer le paramètre pillarId et l'ajouter comme pillars s'il existe
  const pillarId = searchParams.get("pillarId");
  if (pillarId) {
    params.push(`pillars=${pillarId}`);
  }

  // Récupérer le paramètre programId et l'ajouter comme programs s'il existe
  const programId = searchParams.get("programId");
  if (programId) {
    params.push(`programs=${programId}`);
  }

  // Récupérer le paramètre thematicIds et l'ajouter comme thematics s'il existe
  const thematicIds = searchParams.get("thematicIds");
  if (thematicIds) {
    params.push(`thematics=${thematicIds}`);
  }

  // Récupérer le paramètre destinationIds et l'ajouter comme destinations s'il existe
  const destinationIds = searchParams.get("destinationIds");
  if (destinationIds) {
    params.push(`destinations=${destinationIds}`);
  }

  // Récupérer le paramètre range_of_years et le convertir en call_year pour l'API
  const rangeOfYears = searchParams.get("range_of_years");
  if (rangeOfYears) {
    params.push(`range_of_years=${rangeOfYears}`);
  }

  if (searchParams.has("isEjo")) {
    params.push(isEjoParam());
  }

  const currentLang = (searchParams.get("language") === "en" ? "en" : "fr") as "fr" | "en";

  return { currentLang, params: params.filter((item) => !!item).join("&") };
}

// Champs renvoyés par la route top-10-funding-ranking pour chaque indicateur
// `${evaluated}_ratio` / `${successful}_ratio` : part du pays dans le total de tous les pays (%)
export const INDICATORS: Record<string, { evaluated: string; successful: string; rankEvaluated: string; rankSuccessful: string }> = {
  total_fund_eur: {
    evaluated: "total_evaluated",
    successful: "total_successful",
    rankEvaluated: "rank_evaluated",
    rankSuccessful: "rank_successful",
  },
  total_coordination_number: {
    evaluated: "total_coordination_number_evaluated",
    successful: "total_coordination_number_successful",
    rankEvaluated: "rank_coordination_number_evaluated",
    rankSuccessful: "rank_coordination_number_successful",
  },
  total_number_involved: {
    evaluated: "total_number_involved_evaluated",
    successful: "total_number_involved_successful",
    rankEvaluated: "rank_involved_evaluated",
    rankSuccessful: "rank_involved_successful",
  },
  total_projects: {
    evaluated: "total_projects_evaluated",
    successful: "total_projects_successful",
    rankEvaluated: "rank_projects_evaluated",
    rankSuccessful: "rank_projects_successful",
  },
};

// Indicateur affiché : financements par défaut tant que ses textes ne sont pas dans i18n.json (charts.<displayType>)
export const getDisplayType = (displayType: string) =>
  INDICATORS[displayType] && displayType in i18nLocal.charts ? displayType : "total_fund_eur";

// Libellé propre à l'indicateur, lu dans i18n.json : charts.<displayType>.<key>
export const getLabel = (displayType: string, key: string, lang: Lang): string =>
  getI18nLabel(i18nLocal, `charts.${getDisplayType(displayType)}.${key}`, lang);

// Rang : "1er", "2e" (fr) / "1st", "2nd", "3rd", "11th" (en)
export function getRankLabel(rank: number, lang: Lang) {
  if (!rank) return "";
  if (lang === "fr") return rank === 1 ? "1er" : `${rank}e`;
  const mod10 = rank % 10;
  const mod100 = rank % 100;
  if (mod10 === 1 && mod100 !== 11) return `${rank}st`;
  if (mod10 === 2 && mod100 !== 12) return `${rank}nd`;
  if (mod10 === 3 && mod100 !== 13) return `${rank}rd`;
  return `${rank}th`;
}

const upperFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// Début de phrase avec le niveau : "Dans le pilier Excellence scientifique," (rien si aucun niveau)
function getLevelPrefix(response, lang: Lang): string {
  const { level, name, count } = getLevelFromResponse(response);
  if (!level) return "";
  return `${upperFirst(getLevelText({ level, lang, name, count }))},`;
}

// Commentaire du graph : "Ce graphique présente, pour le pilier sélectionné, …"
// response : réponse de l'API { data, level }
export function comment(response, displayType: string) {
  const { level, count } = getLevelFromResponse(response);
  const build = (lang: Lang) => <>{fillPlaceholders(getLabel(displayType, "comment", lang), { selectedText: getSelectedText(level, lang, count) })}</>;
  return { fr: build("fr"), en: build("en") };
}

// response : réponse de l'API { data, level }, pour le niveau
// data : données triées du graph, la clé de lecture porte sur le premier pays
export function readingKey(response, data, displayType: string) {
  if (!data || data.length === 0) {
    return {
      fr: <></>,
      en: <></>,
    };
  }

  const { evaluated, successful } = INDICATORS[getDisplayType(displayType)];
  const firstCountry = data[0];

  const build = (lang: Lang) => {
    // "Dans le pilier XXX," ou "" si aucun niveau
    const levelPrefix = getLevelPrefix(response, lang);

    // Nom du pays avec article : "L'Allemagne"
    let country = getCountryNameWithArticle(firstCountry.id, lang);
    if (levelPrefix) {
      // Article en minuscule en milieu de phrase ("Dans le pilier XXX, l'Allemagne…")
      country = country.replace(/^(Le |La |Les |L'|The )/, (m) => m.toLowerCase());
    }

    const text = fillPlaceholders(getLabel(displayType, "readingKey", lang), {
      levelPrefix,
      country,
      ratioEvaluated: formatToPercentLang(firstCountry[`${evaluated}_ratio`] ?? 0, lang),
      ratioSuccessful: formatToPercentLang(firstCountry[`${successful}_ratio`] ?? 0, lang),
    });
    // trim : retire l'espace de début quand il n'y a pas de niveau
    return renderBold(upperFirst(text.trim()));
  };

  return { fr: build("fr"), en: build("en") };
}

export function renderDataTable(data, currentLang: Lang, selectedCountryCode, displayType: string) {
  if (!data || data.length === 0) return null;

  const { evaluated, successful, rankEvaluated, rankSuccessful } = INDICATORS[getDisplayType(displayType)];

  const labels = {
    caption: getLabel(displayType, "caption", currentLang),
    position: getI18nLabel(i18n, "position", currentLang),
    country: getI18nLabel(i18n, "country", currentLang),
    ratioEvaluated: getLabel(displayType, "share-evaluated", currentLang),
    rankEvaluated: getLabel(displayType, "rank-evaluated", currentLang),
    ratioSuccessful: getLabel(displayType, "share-successful", currentLang),
    rankSuccessful: getLabel(displayType, "rank-successful", currentLang),
  };

  return (
    <div className="fr-table fr-table--bordered fr-table--sm">
      <div className="fr-table__wrapper">
        <div className="fr-table__container">
          <div className="fr-table__content">
            <table>
              <caption className="fr-sr-only">{labels.caption}</caption>
              <thead>
                <tr>
                  <th scope="col">{labels.position}</th>
                  <th scope="col">{labels.country}</th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    {labels.ratioEvaluated}
                  </th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    {labels.rankEvaluated}
                  </th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    {labels.ratioSuccessful}
                  </th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    {labels.rankSuccessful}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((item, index) => {
                  const countryName = currentLang === "fr" ? item.name_fr : item.name_en;
                  const isSelectedCountry = item.id === selectedCountryCode;

                  return (
                    <tr
                      key={item.id}
                      style={isSelectedCountry ? { fontWeight: "bold" } : undefined}
                      aria-current={isSelectedCountry ? "true" : undefined}
                    >
                      <th scope="row">{index + 1}</th>
                      <td>{countryName}</td>
                      <td style={{ textAlign: "right" }}>{formatToPercentLang(item[`${evaluated}_ratio`] ?? 0, currentLang)}</td>
                      <td style={{ textAlign: "right" }}>{getRankLabel(item[rankEvaluated], currentLang)}</td>
                      <td style={{ textAlign: "right" }}>{formatToPercentLang(item[`${successful}_ratio`] ?? 0, currentLang)}</td>
                      <td style={{ textAlign: "right" }}>{getRankLabel(item[rankSuccessful], currentLang)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
