import { Alert, Container, Tab, Tabs, Title } from "@dataesr/dsfr-plus";

import DefaultSkeleton from "../../../../components/charts-skeletons/default.tsx";
import { useTitle } from "../../../../hooks/usePageTitle.tsx";
import { getI18nLabel } from "../../../../utils";
import { useInnovationEntites, useInnovationMeta } from "../../api/innovation.ts";
import { useSelection, useSetParams } from "../../hooks/use-selection";
import i18n from "../../title-i18n.json";
import StartupsEvolutionChart from "./charts/startups-evolution/index.tsx";
import StartupsProfilCharts from "./charts/startups-profil/index.tsx"
import { SECTIONS, useSection } from "./sections.ts";

const TBD_DESCRIPTIONS = {
  etablissements: "Les indicateurs et le mode de comparaison entre établissements restent à définir.",
  international: "Les indicateurs et la source de comparaison internationale restent à définir.",
} as const;

export default function InnovationPage() {
  const courante = useSection();
  useTitle(getI18nLabel(i18n, courante.titleKey));
  const meta = useInnovationMeta();
  const entites = useInnovationEntites();
  const { selection } = useSelection(meta.data, entites.data);
  const setParams = useSetParams();

  const isLoading = meta.isLoading || entites.isLoading;
  const isError = meta.isError || entites.isError;

  return (
    <Container className="fr-my-4w">
      <Title as="h1" look="h3">
        Innovation
      </Title>
      <p className="fr-text--lead fr-mb-2w">
        Créations annuelles de start-ups liées à l’enseignement supérieur et à la recherche.
      </p>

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
                <Title as="h2" look="h4">
                  {section.id === "profil" ? "Startups" : section.label}
                </Title>
                {section.id === "profil" ? (
                  <>
                    {isLoading && <DefaultSkeleton height="200px" label="Chargement des données" />}
                    {isError && (
                      <Alert
                        description="Les données du pilote startups ne sont pas disponibles. Vérifiez que les collections Innovation sont publiées et activées pour ce tableau."
                        title="Erreur de chargement"
                        variant="error"
                      />
                    )}
                    {!isLoading && !isError && meta.data && entites.data && selection && (
                      <>
                        <StartupsEvolutionChart entites={entites.data} meta={meta.data} selection={selection} />
                        <StartupsProfilCharts entites={entites.data} selection={selection} />
                      </>
                    )}
                  </>
                ) : (
                  <Alert description={TBD_DESCRIPTIONS[section.id]} title="Données à définir" variant="info" />
                )}
              </>
            )}
          </Tab>
        ))}
      </Tabs>
    </Container>
  )
}
