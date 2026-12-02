import { Alert } from "@dataesr/dsfr-plus";
import { useMemo } from "react";

import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import type { BrevetsIndicateurs } from "../../../../../api/brevets.ts";
import { useBrevetsIndicateurs } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre, formatPart } from "../../../../../utils";
import Cartes from "../../../../financements/components/cartes/index.tsx";
import type { Carte } from "../../../../financements/components/cartes/index.tsx";
import { useInnovation } from "../../../context.ts";

function formatNoai(noai: NonNullable<BrevetsIndicateurs["noai"]>) {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(noai.valeur);
}

export default function BrevetsChiffresCles() {
  const { entiteNom, selection, brevetsMeta } = useInnovation();
  const query = useBrevetsIndicateurs(selection);
  const demande = useMemo(
    () => (query.data ? { data: query.data, entiteNom } : null),
    [entiteNom, query.data],
  );
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);

  if (query.isError) {
    return <Alert description="Les indicateurs clés des brevets n’ont pas pu être chargés." title="Erreur de chargement" variant="error" />;
  }
  if (query.isLoading || !applied) return <DefaultSkeleton height="160px" label="Chargement des indicateurs de brevets" />;
  if (!applied.data.periode) {
    return <p>Aucune donnée de brevet pour cette période. Modifiez les bornes d’années dans la barre de sélection.</p>;
  }
  if (!applied.data.disponible) {
    return (
      <ChartBusy busy={query.isPlaceholderData || busy}>
        <p role="status">Aucune donnée de brevet pour cet établissement sur la période sélectionnée.</p>
      </ChartBusy>
    );
  }

  const { data } = applied;
  if (!data.periode) return <p>Aucune donnée de brevet pour cette période. Modifiez les bornes d’années dans la barre de sélection.</p>;
  const periode = `${data.periode[0]}–${data.periode[1]}`;
  const cartes: Carte[] = [
    {
      titre: "Familles de brevets",
      valeur: formatNombre(data.nb_familles),
      detail: `Familles ayant au moins un déposant français ; ${applied.entiteNom}, ${periode}.`,
      fiable: true,
      provisoire: false,
    },
    {
      titre: "Taux de lien scientifique",
      valeur: formatPart(data.taux_science.valeur),
      detail: `${formatNombre(data.taux_science.numerateur)} familles avec lien / ${formatNombre(data.taux_science.denominateur)} familles`,
      fiable: data.fiable,
      provisoire: false,
    },
    {
      titre: "Intensité des liens NPR",
      valeur: data.intensite_npr.valeur === null
        ? "—"
        : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(data.intensite_npr.valeur)} DOI / famille liée`,
      detail: `${formatNombre(data.intensite_npr.numerateur)} DOI / ${formatNombre(data.intensite_npr.denominateur)} familles avec lien`,
      fiable: data.fiable,
      provisoire: false,
    },
    {
      titre: "NOAI",
      valeur: data.noai ? formatNoai(data.noai) : "—",
      detail: data.noai
        ? `${formatPart(data.noai.numerateur)} de taux OA observé / ${formatPart(data.noai.denominateur)} de référence ; ${formatNombre(data.taux_oa_noai.numerateur)} DOI OA / ${formatNombre(data.taux_oa_noai.denominateur)} DOI éligibles en ${data.annee_noai}`
        : "Indice indisponible : référence OA manquante pour les DOI classés de cette sélection.",
      fiable: data.fiable_noai && data.noai !== null,
      provisoire: data.provisoire_noai,
    },
  ];
  const notes = [
    !data.fiable && `Peu fiable : moins de ${brevetsMeta?.seuils.familles ?? 20} familles de brevets.`,
    data.noai && !data.fiable_noai && `NOAI peu fiable : moins de ${brevetsMeta?.seuils.dois ?? 20} DOI éligibles.`,
    data.filtre_discipline_applique
      ? "Le filtre ERC s’applique aux publications citées et au NOAI ; les familles et les sous-classes CPC couvrent toutes les disciplines."
      : null,
  ].filter((note): note is string => Boolean(note));

  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      <Cartes cartes={cartes} notes={notes} sousTitre="Familles déposées et liens scientifiques" titre={`${applied.entiteNom} · ${periode}`} titreAs="h3" />
    </ChartBusy>
  );
}
