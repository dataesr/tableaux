import { useQuery } from "@tanstack/react-query";

import { useSearchParams } from "react-router-dom";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import options from "./options";
import { getData } from "./query";
import { useGetParams } from "./utils";
import { fillPlaceholders } from "../../../../utils/levelsGet";
import { getCountryInfo } from "../../../../../../components/country-selector/utils"
import { getCountryNameWithArticle, getCountryNameWithDe } from "../../../../utils/country-mapping";
import { getI18nLabel } from "../../../../../../utils"
import i18n from "./i18n.json";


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



export default function CountriesCollaborationsBubble({ nbToShow = 5 }) {
  const [searchParams] = useSearchParams();
  const params = useGetParams();
  const countryCode = searchParams.get("country_code") || "FRA";
  const currentLang = searchParams.get("language") || "fr";

  // {countryOf} : "de la France" (fr) / "France" (en)
  const countryOf = {
    fr: getCountryNameWithDe(countryCode),
    en: getCountryNameWithArticle(countryCode, "en"),
  };

  const chartId = "CountriesCollaborationsBubble";
  const configChart = {
    id: chartId,
    queryId: "CountriesCollaborations",
    title: {
      fr: `Top ${nbToShow} ${fillPlaceholders(i18n["countries-collaborated"].fr, { countryOf: countryOf.fr })}`,
      en: `Top ${nbToShow} ${fillPlaceholders(i18n["countries-collaborated"].en, { countryOf: countryOf.en })}`,
    },
    integrationURL: `/integration?chart_id=${chartId}&${params}`,
  };

  const { data, isLoading } = useQuery({
    queryKey: [configChart.id, params],
    queryFn: () => getData(params),
  });

  const dataMap = isLoading || !data ? [] : data.map((item) => ({
    from: countryCode,
    to: item.country_code,
    weight: item?.total_collaborations ?? 0,
    toName: item?.[`country_name_${currentLang}`] ?? item.country_code,
  }));


  if (isLoading || !data) return <DefaultSkeleton />;

  return <ChartWrapper config={configChart} options={options(data, currentLang, nbToShow)} renderData={() => renderDataTable(dataMap, currentLang, nbToShow)}/>;
}
