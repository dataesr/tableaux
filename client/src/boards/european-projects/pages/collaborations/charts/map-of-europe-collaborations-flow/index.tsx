import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { CreateChartOptions } from "../../../../components/chart-ep";
import { fillPlaceholders } from "../../../../utils/levelsGet"
import { getCollaborations } from "../countries-collaborations-table/query";
import { getCountryInfo } from "../../../../../../components/country-selector/utils"
import { getCountryNameWithArticle, getCountryNameWithDe } from "../../../../utils/country-mapping"
import { getI18nLabel } from "../../../../../../utils"
import { useGetParams } from "../countries-collaborations-table/utils";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import i18n from "./i18n.json"
import MapSkeleton from "../../../../../../components/charts-skeletons/map";
import Options from "./options"

function renderDataTable(data, currentLang, nbToShow) {
  if (!data) return null
  data = data.slice(0, nbToShow)
  return (
    <div className="fr-table fr-table--sm fr-table--bordered fr-p-1w">
      <div className="fr-table__wrapper">
        <div className="fr-table__container">
          <div className="fr-table__content">
            <table>
              <caption className="fr-sr-only">{getI18nLabel(i18n, "table-caption", currentLang)}</caption>
              <thead>
                <tr>
                  <th>{getI18nLabel(i18n, "header-from", currentLang)}</th>
                  <th>{getI18nLabel(i18n, "header-to", currentLang)}</th>
                  <th>{getI18nLabel(i18n, "number-of-common-projects", currentLang)}</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d, i) => (
                  <tr key={i}>
                    <td>{getCountryInfo(d.from)[`name_${currentLang}`]}</td>
                    <td>{getCountryInfo(d.to)[`name_${currentLang}`]}</td>
                    <td>{d.weight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function MapOfEuropeCollaborationsFlow({ nbToShow }) {
  const [searchParams] = useSearchParams();
  const params = useGetParams();
  const countryCode = searchParams.get("country_code") || "FRA";
  const currentLang = searchParams.get("language") === "en" ? "en" : "fr";

  // {countryOf} : "de la France" (fr) / "France" (en)
  const countryOf = {
    fr: getCountryNameWithDe(countryCode),
    en: getCountryNameWithArticle(countryCode, "en"),
  };

  const { data, isLoading } = useQuery({
    queryKey: ["CountriesCollaborationsTable", params],
    queryFn: () => getCollaborations(params),
  });

  const dataMap = isLoading || !data ? [] : data.map((item) => ({
    from: countryCode,
    to: item.country_code,
    weight: item?.total_collaborations ?? 0,
    toName: item?.[`country_name_${currentLang}`] ?? item.country_code,
  }));

  const config = {
    id: "map-of-europe-collaborations-flow",
    title: {
      fr: fillPlaceholders(i18n.title.fr, { countryOf: countryOf.fr }),
      en: fillPlaceholders(i18n.title.en, { countryOf: countryOf.en }),
    },
  };

  const options = CreateChartOptions("packedbubble", Options({ countryCode, dataMap, nbToShow, currentLang }));

  if (isLoading) {
    return <MapSkeleton />;
  }

  return <ChartWrapper config={config} options={options} constructorType={"mapChart"} renderData={() => renderDataTable(dataMap, currentLang, nbToShow)} />
}