import { Alert } from "@dataesr/dsfr-plus";

import DefaultSkeleton from "../../../../../components/charts-skeletons/default.tsx";
import { useAnrIndicateurs } from "../../../api/anr.ts";
import type { AnrIndicateursPeriode, AnrMeta } from "../../../api/anr.ts";
import ChartBusy from "../../../components/chart-busy/index.tsx";
import { ENTITE_NATIONALE, useAnrComposante } from "../../../hooks/use-selection";
import { formatNombre, formatPeriode, getDisciplineLabel } from "../../../utils";
import { formatCoordination, formatPartTotalAnr, getComposanteLibelle } from "../anr.ts";
import AnrEvolutionChart from "../charts/anr-evolution/index.tsx";
import Cartes from "../components/cartes/index.tsx";
import type { Carte } from "../components/cartes/index.tsx";
import MethodeAnr from "../components/methode-anr/index.tsx";
import ParametresAnr from "../components/parametres-anr/index.tsx";
import { useFinancements } from "../context.ts";

type Periode = Extract<AnrIndicateursPeriode, { periode: [number, number] }>;

// Projets financés ; pour un établissement, part du total France et part des projets qu'il coordonne
function getCartes(data: Periode, meta: AnrMeta, etablissement: boolean): Carte[] {
  const provisoire = data.annees_provisoires.length > 0;
  const projets: Carte = {
    titre: "Projets financés",
    valeur: formatNombre(data.nb_laureats),
    detail: data.part ? formatPartTotalAnr(data.part) : getComposanteLibelle(meta, data.composante),
    fiable: true,
    provisoire,
  };
  if (!etablissement) return [projets];
  return [
    projets,
    {
      titre: "Projets coordonnés",
      valeur: formatNombre(data.coordination.numerateur),
      detail: formatCoordination(data.coordination),
      fiable: data.nb_laureats >= meta.seuil_fiabilite,
      provisoire,
    },
  ];
}

// Bloc « Projets ANR » du profil (en-tête : BlocDispositif) : composante, chiffres clés, projets par année, méthode
export default function AnrProfil() {
  const { anrMeta, anrMetaError, disciplines, entiteNom, selection } = useFinancements();
  const composante = useAnrComposante(anrMeta);

  if (anrMetaError) return <Alert description="Les projets ANR n'ont pas pu être chargés." title="Erreur de chargement" variant="error" />;
  if (!anrMeta) return <DefaultSkeleton height="160px" label="Chargement des projets ANR" />;
  return <AnrProfilContenu composante={composante} disciplineLabel={getDisciplineLabel(selection, disciplines)} entiteNom={entiteNom} meta={anrMeta} />;
}

type AnrProfilContenuProps = {
  composante: string | null;
  disciplineLabel: string;
  entiteNom: string;
  meta: AnrMeta;
};

function AnrProfilContenu({ composante, disciplineLabel, entiteNom, meta }: AnrProfilContenuProps) {
  const { selection } = useFinancements();
  const indicateurs = useAnrIndicateurs(selection, composante);
  const etablissement = selection.entiteId !== ENTITE_NATIONALE;
  const data = indicateurs.data?.periode ? indicateurs.data as Periode : null;
  const selectionLabel = data ? [entiteNom, formatPeriode(data.periode), disciplineLabel].join(" · ") : "";
  const cartes = data ? getCartes(data, meta, etablissement) : [];
  const notes = [
    ...(cartes.some(({ fiable }) => !fiable) ? [`Peu fiable : moins de ${meta.seuil_fiabilite} projets.`] : []),
    ...(data && data.annees_provisoires.length > 0 ? [`${data.annees_provisoires.join(", ")} : résultats des appels pas tous publiés.`] : []),
  ];

  return (
    <>
      <ParametresAnr composante={composante} meta={meta} />
      {indicateurs.isError && <Alert description="Les chiffres clés ANR n'ont pas pu être chargés." title="Erreur de chargement" variant="error" />}
      {indicateurs.isLoading && <DefaultSkeleton height="160px" label="Chargement des projets ANR" />}
      {indicateurs.data && !indicateurs.data.periode && (
        <p className="fr-text--sm">Aucun appel de cette composante dans la période choisie.</p>
      )}
      {data && (
        <>
          <ChartBusy busy={indicateurs.isPlaceholderData}>
            <Cartes
              cartes={cartes}
              notes={notes}
              sousTitre={etablissement
                ? `${getComposanteLibelle(meta, data.composante)} · projets financés par année d'appel · part du total France · un projet compte pour toutes les tutelles de ses partenaires`
                : `${getComposanteLibelle(meta, data.composante)} · projets financés par année d'appel`}
              titre={selectionLabel}
              titreAs="h3"
            />
          </ChartBusy>
          <AnrEvolutionChart composante={composante} entiteNom={entiteNom} meta={meta} selection={selection} selectionLabel={selectionLabel} />
        </>
      )}
      <MethodeAnr meta={meta} />
    </>
  );
}
