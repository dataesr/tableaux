import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { getData } from "./query.js";
import options from "./options.js";
import { useGetParams, readingKey, renderDataTable } from "./utils.js";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { useChartColor } from "../../../../../../hooks/useChartColor";
import { getI18nLabel } from "../../../../../../utils";
import { renderBold } from "../../../../utils/levelsGet";

import { EPChartsSources } from "../../../../config.js";

import i18n from "./i18n.json";

export default function SuccessRateEvolution() {
  const [searchParams] = useSearchParams();
  const currentLang = searchParams.get("language") || "fr";
  const params = useGetParams();
  const color = useChartColor();

  const { data, isLoading } = useQuery({
    queryKey: ["successRateEvolution", params],
    queryFn: () => getData(params),
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const chartReadingKey = readingKey(data);

  const chartId = "successRateEvolution";
  const config = {
    id: chartId,
    title: {
      fr: getI18nLabel(i18n, "title", "fr"),
      en: getI18nLabel(i18n, "title", "en"),
      className: "fr-pt-2w fr-pl-1w",
    },
    comment: {
      fr: renderBold(getI18nLabel(i18n, "comment", "fr")),
      en: renderBold(getI18nLabel(i18n, "comment", "en")),
    },
    ...(chartReadingKey ? { readingKey: chartReadingKey } : {}),
    sources: EPChartsSources,
    integrationURL: `/integration?chart_id=${chartId}&${params}`,
  };

  return (
    <div className={`chart-container chart-container--${color}`}>
      <span className="chart-badge">Global</span>
      <ChartWrapper config={config} options={options(data, currentLang)} renderData={() => renderDataTable(data, currentLang)} />
    </div>
  );
}