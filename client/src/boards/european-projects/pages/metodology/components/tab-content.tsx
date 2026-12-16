import { useEffect } from "react"
import { useSearchParams } from "react-router-dom"

import Scope from "./tabs/scope"
import Architecture from "./tabs/architecture"
import Entity_process from "./tabs/entity_process"
import Data_process from "./tabs/data_process"
import Glossary from "./tabs/glossary"

import { getI18nLabel } from "../../../../../utils"

import i18n from "../../../i18n-global.json"

export default function TabsContent() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get("section") || "scope"
  const currentLang = searchParams.get("language") || "en"

  // Fonction pour changer d'onglet
  const handleTabChange = (newTab: "scope" | "architecture" | "entity_process" | "data_process" | "glossary") => {
    const newParams = new URLSearchParams(searchParams)
    newParams.set("section", newTab)
    setSearchParams(newParams)
  }

  // En cas de changement de page, on met scope par défaut
  useEffect(() => {
    handleTabChange("scope")
  }, [])

  return (
    <div>
      <nav className="fr-nav" role="navigation" aria-label="Menu principal">
        <ul className="fr-nav__list">
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("scope")
              }}
              aria-current={activeTab === "scope" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "scope", currentLang)}
            </button>
          </li>
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("architecture")
              }}
              aria-current={activeTab === "architecture" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "architecture", currentLang)}
            </button>
          </li>
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("entity_process")
              }}
              aria-current={activeTab === "entity_process" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "entity_process", currentLang)}
            </button>
          </li>
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("data_process")
              }}
              aria-current={activeTab === "data_process" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "data_process", currentLang)}
            </button>
          </li>
          <li className="fr-nav__item">
            <button
              className="fr-nav__link"
              onClick={(e) => {
                e.preventDefault()
                handleTabChange("glossary")
              }}
              aria-current={activeTab === "glossary" ? "page" : undefined}
            >
              {getI18nLabel(i18n, "glossary", currentLang)}
            </button>
          </li>
        </ul>
      </nav>
      <div className="fr-mt-3w">
        {activeTab === "scope" && <Scope />}
        {activeTab === "architecture" && <Architecture />}
        {activeTab === "entity_process" && <Entity_process />}
        {activeTab === "data_process" && <Data_process />}
        {activeTab === "glossary" && <Glossary />}
      </div>
    </div>
  )
}