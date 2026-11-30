import { useQuery } from "@tanstack/react-query";

import { useSearchParams } from "react-router-dom";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import i18nLocal from "./i18n.json";
import options from "./options";
import { getData } from "./query";
import { useGetParams } from "./utils";
import { fillPlaceholders } from "../../../../utils/levelsGet";
import { getCountryNameWithArticle, getCountryNameWithDe } from "../../../../utils/country-mapping";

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
      fr: `Top ${nbToShow} ${fillPlaceholders(i18nLocal["countries-collaborated"].fr, { countryOf: countryOf.fr })}`,
      en: `Top ${nbToShow} ${fillPlaceholders(i18nLocal["countries-collaborated"].en, { countryOf: countryOf.en })}`,
    },
    integrationURL: `/integration?chart_id=${chartId}&${params}`,
  };

  const { data, isLoading } = useQuery({
    queryKey: [configChart.id, params],
    queryFn: () => getData(params),
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  return <ChartWrapper config={configChart} options={options(data, currentLang, nbToShow)} />;
}
