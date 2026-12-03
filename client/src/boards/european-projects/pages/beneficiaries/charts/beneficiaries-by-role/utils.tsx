import { getI18nLabel } from "../../../../../../utils";
import { formatToMillionsLang } from "../../../../../../utils/format";
import { isEjoParam } from "../../../../utils/params";
import i18n from "./i18n.json";

export function getDefaultParams(searchParams) {
  const params: string[] = [];

  const countryCode = searchParams.get("country_code");
  if (countryCode) params.push(`country_code=${countryCode}`);

  const pillarId = searchParams.get("pillarId");
  if (pillarId) params.push(`pillars=${pillarId}`);

  const programId = searchParams.get("programId");
  if (programId) params.push(`programs=${programId}`);

  const thematicIds = searchParams.get("thematicIds");
  if (thematicIds) params.push(`thematics=${thematicIds}`);

  const destinationIds = searchParams.get("destinationIds");
  if (destinationIds) params.push(`destinations=${destinationIds}`);

  const rangeOfYears = searchParams.get("range_of_years");
  if (rangeOfYears) params.push(`years=${rangeOfYears}`);

  if (searchParams.has("isEjo")) params.push(isEjoParam());

  params.push("stage=successful");

  return params.filter((item) => !!item).join("&");
}

// Nom affiché d'un participant : acronyme, sinon nom complet
export function getParticipantName(item) {
  return item?.acronym || item?.entity_name || "";
}

// "CNRS (Centre national de la recherche scientifique)", ou le nom seul si pas d'acronyme distinct
export function getParticipantLabel(item) {
  return item?.acronym && item?.entity_name && item.acronym !== item.entity_name ? `${item.acronym} (${item.entity_name})` : getParticipantName(item);
}

// Participants triés par financement total décroissant
export function sortByTotal(items) {
  return [...(items || [])].sort((a, b) => (b.total_fund_eur || 0) - (a.total_fund_eur || 0));
}

// Tableau accessible : participant, coordinateur, partenaire, total
export function renderDataTable(data, currentLang) {
  const items = sortByTotal(data?.data);
  if (items.length === 0) {
    return <div className="fr-text--center fr-py-3w">{getI18nLabel(i18n, "no-data-table", currentLang)}</div>;
  }

  return (
    <div className="fr-table fr-table--sm fr-table--bordered">
      <div className="fr-table__wrapper">
        <div className="fr-table__container">
          <div className="fr-table__content">
            <table>
              <caption className="fr-sr-only">{getI18nLabel(i18n, "table-caption", currentLang)}</caption>
              <thead>
                <tr>
                  <th scope="col">{getI18nLabel(i18n, "participant", currentLang)}</th>
                  <th scope="col">{getI18nLabel(i18n, "coordinator-amount", currentLang)}</th>
                  <th scope="col">{getI18nLabel(i18n, "partner-amount", currentLang)}</th>
                  <th scope="col">{getI18nLabel(i18n, "total", currentLang)}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={item.entity_id || index}>
                    <th scope="row">{getParticipantLabel(item)}</th>
                    <td>{formatToMillionsLang(item.total_fund_eur_coordination || 0, currentLang, 1)}</td>
                    <td>{formatToMillionsLang(item.total_fund_eur_partner || 0, currentLang, 1)}</td>
                    <td>
                      <strong>{formatToMillionsLang(item.total_fund_eur || 0, currentLang, 1)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}