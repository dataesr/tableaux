import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { CreateChartOptions } from "../../../../components/chart-ep";
import { getCollaborations } from "../countries-collaborations-table/query";
import { useGetParams } from "../countries-collaborations-table/utils";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import MapSkeleton from "../../../../../../components/charts-skeletons/map";
import { fillPlaceholders } from "../../../../utils/levelsGet";
import { getCountryNameWithArticle, getCountryNameWithDe } from "../../../../utils/country-mapping";

import Options from "./options";
import i18n from "./i18n.json";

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

  return <ChartWrapper config={config} options={options} constructorType={"mapChart"} />;
}