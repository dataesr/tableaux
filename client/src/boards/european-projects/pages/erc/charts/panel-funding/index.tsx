import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { getData, PanelFundingItem } from "./query";
import Options, { aggregateByDomainDestination, getLegendItems } from "./options";
import { useGetParams, renderDataTable } from "./utils";
import { getI18nLabel } from "../../../../../../utils";
import { formatNumberLang, formatToMillionsLang } from "../../../../../../utils/format";

import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { EPChartsSources } from "../../../../config.js";

import i18n from "./i18n.json";
import "./styles.scss";
import { Title } from "@dataesr/dsfr-plus";

interface PanelFundingChartProps {
  countryAdjective?: string;
  currentLang?: string;
}

type Stage = "successful" | "evaluated";

const config = {
  id: "ercPanelFunding",
  idQuery: "ercPanelFunding",
  comment: {
    fr: <>{i18n["comment"].fr}</>,
    en: <>{i18n["comment"].en}</>,
  },
  sources: EPChartsSources,
  integrationURL: "/european-projects/components/pages/erc/charts/panel-funding",
};

// Remplace les placeholders {xxx} et met en gras les **xxx**
function renderReadingKey(template: string, values: Record<string, string>) {
  const text = template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "").replace(/\s+/g, " ");
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}</>;
}

// Adjectif du pays (masculin singulier : "un établissement français")
function getAdjMasc(countryCode: string, lang: "fr" | "en") {
  if (!countryCode) return "";
  return getCountryAdjectives(countryCode, lang).m;
}

// Clé de lecture décrite à partir du croisement domaine / type de financement le plus financé
function readingKey(data: PanelFundingItem[], stage: Stage, countryCode: string) {
  const item = aggregateByDomainDestination(data).reduce<ReturnType<typeof aggregateByDomainDestination>[number] | undefined>(
    (best, d) => (!best || d.totalFunding > best.totalFunding ? d : best),
    undefined,
  );
  if (!item || item.totalFunding <= 0) return { fr: <></>, en: <></> };

  const build = (lang: "fr" | "en") =>
    renderReadingKey(i18n[`readingKey-${stage}`][lang], {
      domain: item.domainName || item.domain,
      destination: item.destinationName || item.destination,
      adj: getAdjMasc(countryCode, lang),
      pi: formatNumberLang(item.totalPi, lang),
      funding: formatToMillionsLang(item.totalFunding, lang),
    });

  return { fr: build("fr"), en: build("en") };
}

export default function PanelFundingChart({ currentLang: propLang }: PanelFundingChartProps) {
  const [stage, setStage] = useState<Stage>("successful");
  const { params, currentLang: urlLang, countryCode } = useGetParams(stage);
  const currentLang: "fr" | "en" = (propLang || urlLang) === "en" ? "en" : "fr";

  const stageOptions = [
    { value: "successful", label: getI18nLabel(i18n, "stage-successful", currentLang) },
    { value: "evaluated", label: getI18nLabel(i18n, "stage-evaluated", currentLang) },
  ];

  const { data, isLoading } = useQuery({
    queryKey: [config.idQuery, params],
    queryFn: () => getData(params),
    enabled: params !== "",
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const options = Options({ data, currentLang });
  const { domainItems, destinationItems } = getLegendItems(data);

  const chartConfig = {
    ...config,
    title: i18n[`title-${stage}`],
    readingKey: readingKey(data, stage, countryCode),
  };

  return (
    <div className="panel-funding-chart fr-my-5w">
      <div className="panel-funding-chart__header">
        <Title as="h4">{getI18nLabel(i18n, "section-title", currentLang)}</Title>
        <div className="panel-funding-chart__filter">
          <div className="fr-select-group">
            <label className="fr-label" htmlFor="stage-select">
              {getI18nLabel(i18n, "project-status", currentLang)}
            </label>
            <select className="fr-select" id="stage-select" value={stage} onChange={(e) => setStage(e.target.value as Stage)}>
              {stageOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="chart-container chart-container--default">
        <ChartWrapper key={stage} config={chartConfig} options={options} renderData={() => renderDataTable(data, currentLang)} />
      </div>

      {/* Légende personnalisée */}
      <div className="panel-funding-chart__legend">
        <div className="panel-funding-chart__legend-section">
          <span className="panel-funding-chart__legend-title">{getI18nLabel(i18n, "scientific-domain", currentLang)}</span>
          <div className="panel-funding-chart__legend-items">
            {domainItems.map((item) => (
              <span key={item.key} className="panel-funding-chart__legend-item">
                <span className="panel-funding-chart__legend-color" style={{ backgroundColor: item.color }} />
                {item.label}
              </span>
            ))}
          </div>
        </div>
        <div className="panel-funding-chart__legend-section">
          <span className="panel-funding-chart__legend-title">{getI18nLabel(i18n, "funding-type", currentLang)}</span>
          <div className="panel-funding-chart__legend-items">
            {destinationItems.map((item) => (
              <span key={item.key} className="panel-funding-chart__legend-item">
                <span className={`panel-funding-chart__legend-marker panel-funding-chart__legend-marker--${item.marker}`} />
                {item.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}