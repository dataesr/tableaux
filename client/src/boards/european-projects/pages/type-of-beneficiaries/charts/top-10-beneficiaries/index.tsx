import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getCountryNameWithArticle } from "../../../../utils/country-mapping";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { useChartColor } from "../../../../../../hooks/useChartColor";
import { getI18nLabel } from "../../../../../../utils";
import { formatToMillionsLang, formatToPercentLang } from "../../../../../../utils/format";
import { EPChartsSources } from "../../../../config";
import { getLevelFromResponse, getLevelText, getSelectedText } from "../../../../utils/levelsGet";
import i18n from "./i18n.json";
import options from "./options";
import { getData } from "./query";
import { RenderData } from "./render-data";
import { useGetParams } from "./utils";

// Remplace les {placeholders} par leur valeur (texte brut)
function fillTemplate(tpl, vars) {
  return tpl.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "");
}

// Idem + transforme les **texte** en <strong>texte</strong>
function renderTemplate(tpl, vars) {
  const parts = fillTemplate(tpl, vars).split(/\*\*(.+?)\*\*/g);
  return <>{parts.map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}</>;
}

export default function Top10CountriesByTypeOfBeneficiaries() {
  const [searchParams] = useSearchParams();
  const currentLang = (searchParams.get("language") === "en" ? "en" : "fr") as "fr" | "en";
  const params = useGetParams(searchParams);
  const color = useChartColor();

  const { data, isLoading } = useQuery({
    queryKey: ["top10CountriesByTypeOfBeneficiaries", params],
    queryFn: () => getData(params),
    enabled: !!params,
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const countryCode = data?.data?.[0]?.country_code || searchParams.get("country_code") || "";

  // Nom avec article en français ("La France"), nom seul en anglais ("France")
  const countryN = getCountryNameWithArticle(countryCode, currentLang).replace(/^(Le |La |Les |L')/, (m) => m.toLowerCase());

  // Adjectif au masculin pluriel en français ("français", "allemands"), invariable en anglais ("French")
  const countryAdj = getCountryAdjectives(countryCode, currentLang);

  // Pluriel seulement en français
  const adjMascPlural =
  currentLang === "fr" && !countryAdj.m.endsWith("s") ? `${countryAdj.m}s` : countryAdj.m;

  // Niveau sélectionné dans les filtres (champ "level" de la réponse), comme les autres graphs de positioning
  // {levelText}    : "dans Horizon Europe" / "dans le pilier XXX" / "dans les thématiques sélectionnées"
  // {selectedText} : "pour l'ensemble d'Horizon Europe" / "pour le pilier sélectionné"
  const { level, name: levelName, count: levelCount } = getLevelFromResponse(data);

  // Clé de lecture : type dominant
  const types = data?.data?.[0]?.types || [];
  const dominant = types.reduce((max, t) => (t.total_fund_eur > (max?.total_fund_eur ?? 0) ? t : max), null);
  const countryTotal = data?.data?.[0]?.total_fund_eur || 0;

  const getVars = (lang) => ({
    country: countryN,
    adj: adjMascPlural,
    levelText: getLevelText({ level, lang, name: levelName, count: levelCount }),
    selectedText: getSelectedText(level, lang, levelCount),
    type: dominant ? getI18nLabel(i18n, `${dominant.cordis_type_entity_code}-lower`, lang) : "",
    amount: dominant ? formatToMillionsLang(dominant.total_fund_eur, lang) : "",
    share: dominant && countryTotal ? formatToPercentLang((dominant.total_fund_eur / countryTotal) * 100, lang) : "",
  });

  const config = {
    id: "top10beneficiaries",
    title: fillTemplate(getI18nLabel(i18n, "title", currentLang), getVars(currentLang)),
    comment: {
      fr: renderTemplate(getI18nLabel(i18n, "comment", "fr"), getVars("fr")),
      en: renderTemplate(getI18nLabel(i18n, "comment", "en"), getVars("en")),
    },
    readingKey: dominant
      ? {
          fr: renderTemplate(getI18nLabel(i18n, "readingKey", "fr"), getVars("fr")),
          en: renderTemplate(getI18nLabel(i18n, "readingKey", "en"), getVars("en")),
        }
      : undefined,
    sources: EPChartsSources,
    integrationURL: "",
  };

  return (
    <div className={`chart-container chart-container--${color}`}>
      <ChartWrapper config={config} options={options(data, currentLang)} renderData={() => RenderData(data, currentLang)} />
    </div>
  );
}