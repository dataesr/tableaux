import { Alert } from "@dataesr/dsfr-plus";
import { useSearchParams } from "react-router-dom";
import { useEffect } from "react"

import CallsContent from "./tabs/calls";
import EntitiesContent from "./tabs/entities";
import EvolutionContent from "./tabs/evolution";
import PiContent from "./tabs/pi";
import PositionnementContent from "./tabs/positioning";
import SyntheseContent from "./tabs/synthesis";
import { getI18nLabel } from "../../../../../utils";

import i18n from "../../../i18n-global.json";

export default function TabsContent() {
  const [searchParams, setSearchParams] = useSearchParams()
  const currentLang = searchParams.get("language") || "fr"
  const activeTab = searchParams.get("section") || "synthesis"
  // Données H2020 (avant 2021) pas encore disponibles pour les établissements
  const hasH2020 = (searchParams.get("range_of_years") || "").split("|").some((year) => Number(year) < 2021)

  // Fonction pour changer d'onglet
  const handleTabChange = (newTab: "synthesis" | "positioning" | "evolution" | "entities" | "pi" | "calls") => {
    const newParams = new URLSearchParams(searchParams)
    newParams.set("section", newTab)
    setSearchParams(newParams)
  }

  // En cas de changement de page, on met synthesis par défaut
  useEffect(() => {
    handleTabChange("synthesis")
  }, [])

  return (
    <div>
      {activeTab === "pi" && hasH2020 && <Alert className="fr-my-4w" variant="info" description={getI18nLabel(i18n, "erc-pi-h2020-soon", currentLang)} />}
      <nav className="fr-nav" aria-label="Menu principal de sélection des sous-parties">
        <ul className="fr-nav__list">
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("synthesis")
              }}
              aria-current={activeTab === "synthesis" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "synthesis", currentLang)}
            </button>
          </li>
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("positioning")
              }}
              aria-current={activeTab === "positioning" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "positioning", currentLang)}
            </button>
          </li>
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("entities")
              }}
              aria-current={activeTab === "entities" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "entities", currentLang)}
            </button>
          </li>
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("pi")
              }}
              aria-current={activeTab === "pi" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "pi", currentLang)}
            </button>
          </li>
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("evolution")
              }}
              aria-current={activeTab === "evolution" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "evolution", currentLang)}
            </button>
          </li>
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("calls")
              }}
              aria-current={activeTab === "calls" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "calls", currentLang)}
            </button>
          </li>
        </ul>
      </nav>
      <div className="fr-mt-3w">
        {activeTab === "synthesis" && <SyntheseContent />}
        {activeTab === "positioning" && <PositionnementContent />}
        {activeTab === "entities" && <EntitiesContent />}
        {activeTab === "pi" && <PiContent />}
        {activeTab === "evolution" && <EvolutionContent />}
        {activeTab === "calls" && <CallsContent />}
      </div>
    </div>
  )
}