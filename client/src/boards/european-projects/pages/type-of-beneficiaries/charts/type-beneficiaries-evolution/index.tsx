import { Col, Row } from "@dataesr/dsfr-plus";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import ChartWrapper from "../../../../../../components/chart-wrapper";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default";
import { getCountryAdjectives } from "../../../../../../components/country-selector/utils";
import { useChartColor } from "../../../../../../hooks/useChartColor";
import { getI18nLabel } from "../../../../../../utils";
import { formatToMillionsLang } from "../../../../../../utils/format";
import { EPChartsSources } from "../../../../config";
import i18n from "../../../../i18n-global.json";
import { getCountryNameWithArticle } from "../../../../utils/country-mapping";
import { fillPlaceholders, getLevelFromResponse, getLevelText, getSelectedText, renderBold } from "../../../../utils/levelsGet";
import i18nLocal from "./i18n.json";
import getOptions from "./options";
import { getData } from "./query";
import { RenderData } from "./render-data";
import { useGetParams } from "./utils";

// Majuscule initiale pour les fragments placés en début de phrase ({LevelText})
const upperFirst = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

export default function TypeOfBeneficiariesEvolution() {
  const [searchParams] = useSearchParams();
  const currentLang = (searchParams.get("language") === "en" ? "en" : "fr") as "fr" | "en";
  const selectedCountry = searchParams.get("country_code") || undefined;
  const [selectedEntityType, setSelectedEntityType] = useState("REC");
  const params = useGetParams(searchParams);
  const color = useChartColor();

  // Même ordre que le graphique des types d'entités
  const entityTypes = ["REC", "HES", "PUB", "PRC", "OTH"]
    .map((value) => ({ label: getI18nLabel(i18n, value), value }))

  const config = {
    id: "typeBeneficiariesEvolution",
    sources: EPChartsSources,
    integrationURL: "/european-projects/components/pages/analysis/positioning/charts/type-beneficiaries-evolution",
  };

  const { data, isLoading } = useQuery({
    queryKey: [config.id, params, selectedEntityType],
    queryFn: () => getData(params, selectedEntityType),
    enabled: !!params,
  });

  if (isLoading || !data) return <DefaultSkeleton />;

  const countryCode = selectedCountry || "FRA";

  // Nom avec article en français ("la France"), nom seul en anglais ("France")
  const countryN = getCountryNameWithArticle(countryCode, currentLang).replace(/^(Le |La |Les |L')/, (m) => m.toLowerCase());

  // Adjectif au masculin pluriel en français ("français", "allemands"), invariable en anglais ("French")
  const countryAdj = getCountryAdjectives(countryCode, currentLang);

  // Pluriel seulement en français
  const adjMascPlural =
  currentLang === "fr" && !countryAdj.m.endsWith("s") ? `${countryAdj.m}s` : countryAdj.m;

  // Niveau sélectionné dans les filtres (champ "level" de la réponse), textes lus dans i18n-levels.json
  const { level, name: levelName, count: levelCount } = getLevelFromResponse(data);

  // Texte précis (titre, clé de lecture) : "dans Horizon Europe" / "dans le pilier XXX"
  // Plusieurs éléments : montants cumulés sur la sélection -> texte général ("pour les thématiques sélectionnées")
  const getPreciseLevelText = (lang) =>
    levelCount > 1 ? getSelectedText(level, lang, levelCount) : getLevelText({ level, lang, name: levelName, count: levelCount });

  // Clé de lecture : pays sélectionné, première et dernière année affichées
  const years = data?.years || [];
  const firstYear = years[0];
  const lastYear = years[years.length - 1];
  const country = (data?.countries || []).find((c) => c.country_code === countryCode);
  const getAmount = (year) => country?.evolution?.find((e) => String(e.year) === String(year))?.total_fund_eur ?? 0;

  const getVars = (lang) => ({
    countryName: countryN,
    adj: adjMascPlural,
    type: getI18nLabel(i18nLocal, `${selectedEntityType}-lower`, lang),
    levelText: getPreciseLevelText(lang),
    LevelText: upperFirst(getPreciseLevelText(lang)),
    selectedText: getSelectedText(level, lang, levelCount),
    firstYear,
    lastYear,
    firstAmount: formatToMillionsLang(getAmount(firstYear), lang),
    lastAmount: formatToMillionsLang(getAmount(lastYear), lang),
  });

  const texts = {
    title: fillPlaceholders(getI18nLabel(i18nLocal, "title", currentLang), getVars(currentLang)),
    description: {
      fr: getI18nLabel(i18nLocal, "description", "fr"),
      en: getI18nLabel(i18nLocal, "description", "en"),
    },
    comment: {
      fr: renderBold(fillPlaceholders(getI18nLabel(i18nLocal, "comment", "fr"), getVars("fr"))),
      en: renderBold(fillPlaceholders(getI18nLabel(i18nLocal, "comment", "en"), getVars("en"))),
    },
    readingKey:
      country && years.length > 1
        ? {
            fr: renderBold(fillPlaceholders(getI18nLabel(i18nLocal, "readingKey", "fr"), getVars("fr"))),
            en: renderBold(fillPlaceholders(getI18nLabel(i18nLocal, "readingKey", "en"), getVars("en"))),
          }
        : undefined,
  };

  return (
    <div className={`fr-mt-5w chart-container chart-container--${color}`}>
      <Row className="fr-my-1w">
        <Col className="fr-px-1w">
          <div className="fr-select-group">
            <label className="fr-label" htmlFor="entity-type-select-evolution">
              {getI18nLabel(i18nLocal, "entity_type", currentLang)}
            </label>
            <select className="fr-select" id="entity-type-select-evolution" name="entity-type-select-evolution" value={selectedEntityType} onChange={(e) => setSelectedEntityType(e.target.value)}>
              {entityTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>
        </Col>
      </Row>
      <ChartWrapper config={{ ...config, ...texts, sources: EPChartsSources }} options={getOptions(data, currentLang, selectedCountry)} renderData={() => RenderData(data, currentLang)} />
    </div>
  );
}