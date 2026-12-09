import { Alert } from "@dataesr/dsfr-plus";
import { useMemo } from "react";

import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import { useBrevetsIndicateurs } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre, formatPart } from "../../../../../utils";
import Cartes from "../../../../financements/components/cartes/index.tsx";
import type { Carte } from "../../../../financements/components/cartes/index.tsx";
import { useInnovation } from "../../../context.ts";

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
      valeur: data.intensite_npr?.valeur == null
        ? "—"
        : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(data.intensite_npr.valeur)} DOI / famille liée`,
      detail: data.intensite_npr
        ? `${formatNombre(data.intensite_npr.numerateur)} DOI / ${formatNombre(data.intensite_npr.denominateur)} familles avec lien`
        : "Indisponible : les DOI distincts ne peuvent pas être dédoublonnés sur cette sélection.",
      fiable: data.fiable,
      provisoire: false,
    },
  ];
  const notes = [
    !data.fiable && `Peu fiable : moins de ${brevetsMeta?.seuils.familles ?? 20} familles de brevets.`,
  ].filter((note): note is string => Boolean(note));

  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      <Cartes cartes={cartes} notes={notes} sousTitre="Familles déposées et liens scientifiques" titre={`${applied.entiteNom} · ${periode}`} titreAs="h3" />
    </ChartBusy>
  );
}
