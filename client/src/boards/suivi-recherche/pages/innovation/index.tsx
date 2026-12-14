import { Alert, Container, Notice, Tab, Tabs, Title } from "@dataesr/dsfr-plus";

import DefaultSkeleton from "../../../../components/charts-skeletons/default.tsx";
import { useTitle } from "../../../../hooks/usePageTitle.tsx";
import { getI18nLabel } from "../../../../utils";
import { useBiblioEntites, useBiblioMeta } from "../../api/index.ts";
import { useBrevetsMeta } from "../../api/brevets.ts";
import { useInnovationMeta } from "../../api/innovation.ts";
import { useStartupsMeta } from "../../api/startups.ts";
import { useSelection } from "../../hooks/use-selection";
import i18n from "../../title-i18n.json";
import { InnovationProvider } from "./context.ts";
import EtablissementsSection from "./etablissements/index.tsx";
import InternationalSection from "./international/index.tsx";
import ProfilSection from "./profil/index.tsx";
import { SECTIONS, useSection } from "./sections.ts";

const CONTENUS = {
  profil: ProfilSection,
  etablissements: EtablissementsSection,
  international: InternationalSection,
} as const;

export default function InnovationPage() {
  const courante = useSection();
  useTitle(getI18nLabel(i18n, courante.titleKey));
  const meta = useInnovationMeta();
  const biblioMeta = useBiblioMeta();
  const entites = useBiblioEntites();
  const brevetsMeta = useBrevetsMeta(meta.data?.brevets_actif ?? false);
  const startupsMeta = useStartupsMeta(meta.data?.startups_actif ?? false);
  const { selection, setParams } = useSelection(
    biblioMeta.data,
    entites.data,
    { pays: courante.id === "international" },
  );
  const chargementDonnees = Boolean(
    (meta.data?.brevets_actif && brevetsMeta.isLoading)
    || (meta.data?.startups_actif && startupsMeta.isLoading),
  );
  const isLoading = meta.isLoading || biblioMeta.isLoading || entites.isLoading || chargementDonnees;
  const isError = meta.isError || biblioMeta.isError || entites.isError;

  if (isLoading) return <DefaultSkeleton height="200px" label="Chargement des données d’innovation" />;
  if (isError || !meta.data || !biblioMeta.data || !entites.data) {
    return (
      <Container className="fr-my-4w">
        <Alert
          description="Les données d’innovation ne sont pas disponibles. Vérifiez que les collections sont publiées et activées pour ce tableau."
          title="Erreur de chargement"
          variant="error"
        />
      </Container>
    );
  }
  if (!meta.data.brevets_actif && !meta.data.startups_actif) {
    return (
      <Container className="fr-my-4w">
        <Notice closeMode="disallow" type="info">
          Les jeux Brevets et Startups ne sont pas encore activés pour ce tableau.
        </Notice>
      </Container>
    );
  }
  if (!selection) return null;

  const nom = selection.entiteId === "FR"
    ? "la France"
    : entites.data.find(({ entite_id }) => entite_id === selection.entiteId)?.nom ?? selection.entiteId;
  const entiteNom = selection.avecComposantes ? `${nom} (avec ses établissements composantes)` : nom;
  const Contenu = CONTENUS[courante.id];
  const couvertures = [
    { nom: "Brevets", annees: brevetsMeta.data?.annees },
    { nom: "Start-ups", annees: startupsMeta.data?.annees },
  ].flatMap(({ nom: sujet, annees }) => {
    if (!annees) return [];
    const disponibles = new Set(annees);
    const absentes = Array.from(
      { length: selection.anneeFin - selection.anneeDebut + 1 },
      (_, index) => selection.anneeDebut + index,
    ).filter((annee) => !disponibles.has(annee));
    return absentes.length ? [{ sujet, absentes }] : [];
  });

  return (
    <Container className="fr-my-4w">
      <Title as="h1" look="h3">Innovation</Title>
      <p className="fr-text--lead fr-mb-2w">
        Brevets et start-ups liés à l’enseignement supérieur et à la recherche.
      </p>
      {couvertures.map(({ sujet, absentes }) => (
        <Notice className="fr-mb-2w" closeMode="disallow" key={sujet} type="info">
          {`${sujet} : données indisponibles pour ${absentes.join(", ")}. Les résultats portent seulement sur les années couvertes.`}
        </Notice>
      ))}
      <InnovationProvider value={{
        selection,
        entites: entites.data,
        entiteNom,
        brevetsMeta: brevetsMeta.data ?? null,
        brevetsMetaError: brevetsMeta.isError,
        startupsMeta: startupsMeta.data ?? null,
        startupsMetaError: startupsMeta.isError,
        brevetsActif: meta.data.brevets_actif,
        startupsActif: meta.data.startups_actif,
      }}>
        <Tabs
          defaultActiveIndex={SECTIONS.findIndex(({ id }) => id === courante.id)}
          key={courante.id}
          onTabChange={(index) => setParams({ section: index === 0 ? null : SECTIONS[index].id })}
        >
          {SECTIONS.map((section) => (
            <Tab key={section.id} label={section.label}>
              {section.id === courante.id && (
                <>
                  <p className="fr-text-mention--grey fr-mb-3w">{section.question}</p>
                  <Contenu />
                </>
              )}
            </Tab>
          ))}
        </Tabs>
      </InnovationProvider>
    </Container>
  );
}
