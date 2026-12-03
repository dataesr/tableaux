import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { useChartColor } from "../../../../../../hooks/useChartColor";
import { getI18nLabel } from "../../../../../../utils";
import { formatToMillionsLang } from "../../../../../../utils/format";
import { EPChartsSources } from "../../../../config";
import { getLevelFromResponse, getLevelText, getSelectedText } from "../../../../utils/levelsGet";
import i18n from "./i18n.json";
import getOptions from "./options";
import { getData } from "./query";
import { getDefaultParams, getParticipantLabel, renderDataTable } from "./utils";

// Remplace les {placeholders} par leur valeur (texte brut)
function fillTemplate(tpl, vars) {
  return tpl.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "");
}

// Idem + transforme les **texte** en <strong>texte</strong>
function renderTemplate(tpl, vars) {
  const parts = fillTemplate(tpl, vars).split(/\*\*(.+?)\*\*/g);
  return <>{parts.map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}</>;
}

// Majuscule initiale pour les fragments placés en début de phrase ({LevelText})
const upperFirst = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

export default function BeneficiariesByRole() {
  const [searchParams] = useSearchParams();
  const params = getDefaultParams(searchParams);
  const currentLang = (searchParams.get("language") === "en" ? "en" : "fr") as "fr" | "en";
  const color = useChartColor();

  const { data, isLoading } = useQuery({
    queryKey: ["beneficiariesByRole", params],
    queryFn: () => getData(params),
    enabled: !!params,
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const countryCode = searchParams.get("country_code") || "FRA";

  // Adjectif : masculin pluriel en français ("français", "allemands"), invariable en anglais ("French")
  const countryAdj = getCountryAdjectives(countryCode, currentLang);

  // Pluriel seulement en français
  const adjMascPlural =
  currentLang === "fr" && !countryAdj.m.endsWith("s") ? `${countryAdj.m}s` : countryAdj.m;

  // Niveau sélectionné dans les filtres (champ "level" de la réponse), textes lus dans i18n-levels.json
  const { level, name: levelName, count: levelCount } = getLevelFromResponse(data);

  // Texte précis (titre, clé de lecture) : "dans Horizon Europe" / "dans le pilier XXX"
  // Plusieurs éléments : montant cumulé sur la sélection -> texte général ("pour les thématiques sélectionnées")
  const getPreciseLevelText = (lang) =>
    levelCount > 1 ? getSelectedText(level, lang, levelCount) : getLevelText({ level, lang, name: levelName, count: levelCount });

  // Clé de lecture : participant au financement total le plus élevé
  const top = (data?.data || []).reduce((max, item) => ((item.total_fund_eur || 0) > (max?.total_fund_eur || 0) ? item : max), null);

  const getVars = (lang) => ({
    adj: adjMascPlural,
    adjSingular: countryAdj.m,
    levelText: getPreciseLevelText(lang),
    LevelText: upperFirst(getPreciseLevelText(lang)),
    selectedText: getSelectedText(level, lang, levelCount),
    participant: getParticipantLabel(top),
    amount: top ? formatToMillionsLang(top.total_fund_eur || 0, lang) : "",
    coordination: top ? formatToMillionsLang(top.total_fund_eur_coordination || 0, lang) : "",
    partnership: top ? formatToMillionsLang(top.total_fund_eur_partner || 0, lang) : "",
  });

  const config = {
    id: "beneficiariesByRole",
    title: fillTemplate(getI18nLabel(i18n, "title", currentLang), getVars(currentLang)),
    comment: {
      fr: renderTemplate(getI18nLabel(i18n, "comment", "fr"), getVars("fr")),
      en: renderTemplate(getI18nLabel(i18n, "comment", "en"), getVars("en")),
    },
    readingKey: top
      ? {
          fr: renderTemplate(getI18nLabel(i18n, "readingKey", "fr"), getVars("fr")),
          en: renderTemplate(getI18nLabel(i18n, "readingKey", "en"), getVars("en")),
        }
      : undefined,
    sources: EPChartsSources,
    integrationURL: "/european-projects/components/pages/analysis/beneficiaries/charts/beneficiaries-by-role",
  };

  return (
    <div className={`fr-mt-5w chart-container chart-container--${color}`}>
      <ChartWrapper config={config} options={getOptions(data, currentLang)} renderData={() => renderDataTable(data, currentLang)} />
    </div>
  );
}