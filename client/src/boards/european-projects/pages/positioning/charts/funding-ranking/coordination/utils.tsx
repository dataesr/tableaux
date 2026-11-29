import { useSearchParams } from "react-router-dom";

import { getI18nLabel } from "../../../../../../../utils";
import { formatNumberLang } from "../../../../../../../utils/format";
import i18n from "../../../../../i18n-global.json";
import { fillPlaceholders, renderBold } from "../../../../../utils/levelsGet";
import { isEjoParam } from "../../../../../utils/params";
import i18nLocal from "./i18n.json";
// levels-text.tsx est dans pages/positioning (ce graph est rangé dans charts/<dossier>/<graph>)
import { getLevelFromResponse, getLevelText, getSelectedText } from "../../../levels-text";
import { getCountryNameWithArticle } from "../../../../../utils/country-mapping";

type Lang = "fr" | "en";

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

  return params.filter((item) => !!item).join("&");
}

const upperFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// Début de phrase avec le niveau : "Dans le pilier Excellence scientifique," (rien si aucun niveau)
function getLevelPrefix(response, lang: Lang): string {
  const { level, name, count } = getLevelFromResponse(response);
  if (!level) return "";
  return `${upperFirst(getLevelText({ level, lang, name, count }))},`;
}

// Commentaire du graph : "Ce graphique compare, pour le pilier sélectionné, …"
// response : réponse de l'API { data, level }
export function comment(response) {
  const { level, count } = getLevelFromResponse(response);
  const build = (lang: Lang) => <>{fillPlaceholders(i18nLocal.comment[lang], { selectedText: getSelectedText(level, lang, count) })}</>;
  return { fr: build("fr"), en: build("en") };
}

// Suffixe ordinal : 1ère / 2ème (fr), 1st / 2nd / 3rd / 4th (en)
const getOrdinal = (rank: number, lang: Lang) => {
  if (lang === "fr") return rank === 1 ? "ère" : "ème";
  if (rank === 1) return "st";
  if (rank === 2) return "nd";
  if (rank === 3) return "rd";
  return "th";
};

// response : réponse de l'API { data, level }
export function readingKey(response) {
  const data = response?.data;
  if (!data || data.length === 0) {
    return {
      fr: <></>,
      en: <></>,
    };
  }

  // Premier pays de la liste
  const firstCountry = data[0];
  const key = firstCountry.rank_coordination_number_evaluated === firstCountry.rank_coordination_number_successful ? "sameRank" : "differentRank";

  const build = (lang: Lang) => {
    // "Dans le pilier XXX," ou "" si aucun niveau
    const levelPrefix = getLevelPrefix(response, lang);

    // Nom du pays avec article : "L'Allemagne"
    let country = getCountryNameWithArticle(firstCountry.id, lang);
    if (levelPrefix) {
      // Article en minuscule en milieu de phrase ("Dans le pilier XXX, l'Allemagne…")
      country = country.replace(/^(Le |La |Les |L')/, (m) => m.toLowerCase());
    }

    const text = fillPlaceholders(i18nLocal.readingKey[key][lang], {
      levelPrefix,
      country,
      rankEvaluated: `${firstCountry.rank_coordination_number_evaluated}${getOrdinal(firstCountry.rank_coordination_number_evaluated, lang)}`,
      rankSuccessful: `${firstCountry.rank_coordination_number_successful}${getOrdinal(firstCountry.rank_coordination_number_successful, lang)}`,
      evaluated: formatNumberLang(firstCountry.total_coordination_number_evaluated, lang),
      successful: formatNumberLang(firstCountry.total_coordination_number_successful, lang),
      rate: `${(firstCountry.ratio_coordination_number ?? 0).toFixed(1)}${lang === "fr" ? " %" : "%"}`,
    });
    // trim : retire l'espace de début quand il n'y a pas de niveau
    return renderBold(upperFirst(text.trim()));
  };

  return { fr: build("fr"), en: build("en") };
}

export function renderDataTableCoordination(data, currentLang, selectedCountryCode) {
  if (!data || data.length === 0) return null;

  const labels = {
    caption: getI18nLabel(i18n, "caption-funding-ranking-subsidies"),
    position: getI18nLabel(i18n, "position"),
    country: getI18nLabel(i18n, "country"),
    coordEvaluated: getI18nLabel(i18n, "submitted-coordinations"),
    rankEvaluated: getI18nLabel(i18n, "rank-requested"),
    coordSuccessful: getI18nLabel(i18n, "coordinations-coordinator"),
    rankSuccessful: getI18nLabel(i18n, "rank-obtained"),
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
                    {labels.coordEvaluated}
                  </th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    {labels.rankEvaluated}
                  </th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    {labels.coordSuccessful}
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
                      <td style={{ textAlign: "right" }}>{formatNumberLang(item.total_coordination_number_evaluated, currentLang)}</td>
                      <td style={{ textAlign: "right" }}>{item.rank_coordination_number_evaluated}e</td>
                      <td style={{ textAlign: "right" }}>{formatNumberLang(item.total_coordination_number_successful, currentLang)}</td>
                      <td style={{ textAlign: "right" }}>{item.rank_coordination_number_successful}e</td>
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

export function renderDataTableCoordinationSuccessRate(data, currentLang, selectedCountryCode) {
  if (!data || data.length === 0) return null;

  // Calculer le taux moyen
  const total = data.reduce((acc, el) => acc + el.ratio_coordination_number, 0);
  const average = total / data.length;

  const labels = {
    caption: getI18nLabel(i18n, "caption-success-rate-by-country"),
    position: getI18nLabel(i18n, "position"),
    country: getI18nLabel(i18n, "country"),
    successRate: getI18nLabel(i18n, "success-rate-percent"),
    vsAverage: getI18nLabel(i18n, "vs-average"),
    average: currentLang === "fr" ? `Moyenne : ${average.toFixed(1)} %` : `Average: ${average.toFixed(1)} %`,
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
                    {labels.successRate}
                  </th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    {labels.vsAverage}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((item, index) => {
                  const countryName = currentLang === "fr" ? item.name_fr : item.name_en;
                  const isSelectedCountry = item.id === selectedCountryCode;
                  const diff = item.ratio_coordination_number - average;
                  const diffSign = diff >= 0 ? "+" : "";

                  return (
                    <tr key={item.id} style={isSelectedCountry ? { fontWeight: "bold" } : undefined} aria-current={isSelectedCountry ? "true" : undefined}>
                      <th scope="row">{index + 1}</th>
                      <td>{countryName}</td>
                      <td style={{ textAlign: "right" }}>{item.ratio_coordination_number.toFixed(1)} %</td>
                      <td style={{ textAlign: "right" }}>
                        {diffSign}
                        {diff.toFixed(1)} %
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", fontStyle: "italic" }}>
                    {labels.average}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
