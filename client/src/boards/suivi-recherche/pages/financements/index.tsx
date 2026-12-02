import { Alert, Container, Notice, Tab, Tabs, Title } from "@dataesr/dsfr-plus";
import type { ComponentType } from "react";

import DefaultSkeleton from "../../../../components/charts-skeletons/default.tsx";
import { useTitle } from "../../../../hooks/usePageTitle.tsx";
import { getI18nLabel } from "../../../../utils";
import { useBiblioDisciplines, useBiblioEntites, useBiblioMeta } from "../../api";
import { useAnrMeta } from "../../api/anr.ts";
import { useErcMeta } from "../../api/erc.ts";
import { usePrixMeta } from "../../api/prix.ts";
import { useSelection } from "../../hooks/use-selection";
import i18n from "../../title-i18n.json";
import { FinancementsProvider } from "./context.ts";
import { estVisible } from "./dispositifs.ts";
import EtablissementsSection from "./etablissements/index.tsx";
import InternationalSection from "./international/index.tsx";
import ProfilSection from "./profil/index.tsx";
import { SECTIONS, useSection } from "./sections.ts";

// Phrase d'introduction limitée aux dispositifs visibles
const INTRODUCTION = `Candidatures et lauréats des appels à projets compétitifs (${estVisible("anr") ? "ERC, puis ANR" : "ERC"})`
  + `${estVisible("prix") ? ", nominations à l'IUF et médailles du CNRS" : ""}.`;

// Onglets dont le contenu est prêt ; les autres annoncent qu'ils sont en préparation
const CONTENUS: Partial<Record<(typeof SECTIONS)[number]["id"], ComponentType>> = {
  profil: ProfilSection,
  etablissements: EtablissementsSection,
  international: InternationalSection,
};

// Un onglet par question, choisi par le paramètre `section`, sur le modèle de la page Bibliométrie ;
// la sélection (barre commune) suit d'un onglet à l'autre
export default function FinancementsPage() {
  const courante = useSection();
  useTitle(getI18nLabel(i18n, courante.titleKey));
  const meta = useBiblioMeta();
  const disciplines = useBiblioDisciplines();
  const entites = useBiblioEntites();
  const ercMeta = useErcMeta();
  const prixMeta = usePrixMeta(estVisible("prix"));
  const anrMeta = useAnrMeta(estVisible("anr"));
  const { selection, setParams } = useSelection(meta.data, entites.data, { pays: courante.id === "international" });

  const isLoading = meta.isLoading || disciplines.isLoading || entites.isLoading || ercMeta.isLoading;
  const isError = meta.isError || disciplines.isError || entites.isError || ercMeta.isError;
  const nom = entites.data?.find((entite) => entite.entite_id === selection?.entiteId)?.nom ?? selection?.entiteId ?? "";
  // Vue avec composantes : le nom le dit dans tous les titres, chiffres clés et exemples de lecture
  const entiteNom = selection?.avecComposantes ? `${nom} (avec ses établissements composantes)` : nom;
  const Contenu = CONTENUS[courante.id];

  return (
    <Container className="fr-my-4w">
      <Title as="h1" look="h3">Financements et distinctions</Title>
      <p className="fr-text--lead fr-mb-2w">{INTRODUCTION}</p>

      {isLoading && <DefaultSkeleton height="200px" label="Chargement des données" />}
      {isError && (
        <Alert
          description="Les données de financement ne sont pas disponibles pour le moment. Réessayez plus tard."
          title="Erreur de chargement"
          variant="error"
        />
      )}

      {disciplines.data && ercMeta.data && selection && (
        // Onglet courant lu dans `section` ; `key` resynchronise les onglets quand l'URL change (précédent, lien)
        <Tabs
          defaultActiveIndex={SECTIONS.findIndex(({ id }) => id === courante.id)}
          key={courante.id}
          onTabChange={(index) => setParams({ section: index === 0 ? null : SECTIONS[index].id })}
        >
          {SECTIONS.map((section) => (
            <Tab key={section.id} label={section.label}>
              {/* Seul l'onglet affiché est rendu : les autres ne lancent pas leurs requêtes */}
              {section.id === courante.id && (
                <>
                  <p className="fr-text-mention--grey fr-mb-3w">{section.question}</p>
                  <FinancementsProvider
                    value={{
                      anrMeta: anrMeta.data,
                      anrMetaError: anrMeta.isError,
                      disciplines: disciplines.data,
                      entiteNom,
                      ercMeta: ercMeta.data,
                      prixMeta: prixMeta.data,
                      prixMetaError: prixMeta.isError,
                      selection,
                    }}
                  >
                    {Contenu ? <Contenu /> : (
                      <Notice closeMode="disallow" type="info">
                        Cet onglet est en préparation : les indicateurs de financement y seront ajoutés prochainement.
                      </Notice>
                    )}
                  </FinancementsProvider>
                </>
              )}
            </Tab>
          ))}
        </Tabs>
      )}
    </Container>
  );
}
