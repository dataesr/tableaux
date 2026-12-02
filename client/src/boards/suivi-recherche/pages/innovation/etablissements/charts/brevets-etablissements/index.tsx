import { Alert, SegmentedControl, SegmentedElement, Select, SelectOption } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useId, useMemo, useState } from "react";

import { createChartOptions } from "../../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../../utils/colors";
import { useBrevetsEtablissements } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { getTexteComposantes } from "../../../../../components/matrice/utils.tsx";
import { getChartSources } from "../../../../../components/sources.tsx";
import TableauDonnees from "../../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre, formatPart } from "../../../../../utils";
import { useInnovation } from "../../../context.ts";

type Indicateur = "taux_science" | "noai";
type Point = NonNullable<ReturnType<typeof useBrevetsEtablissements>["data"]>["points"][number];
type ExclusDetail = NonNullable<ReturnType<typeof useBrevetsEtablissements>["data"]>["exclus_details"][number];

function getOptions(data: NonNullable<ReturnType<typeof useBrevetsEtablissements>["data"]>) {
  const points = data.points;
  const options: HighchartsInstance.Options = {
    chart: { height: 500 },
    xAxis: {
      type: "logarithmic",
      min: data.bornes.x[0] ?? 0.1,
      max: data.bornes.x[1] ?? undefined,
      title: { text: data.indicateur === "noai" ? "NOAI, période d’arrivée" : "Taux de lien scientifique, période d’arrivée" },
      plotLines: data.references.niveau.valeur === null
        ? []
        : [{ value: data.references.niveau.valeur, color: getCssColor("border-default-grey"), width: 2, zIndex: 3 }],
    },
    yAxis: {
      min: data.bornes.y[0],
      max: data.bornes.y[1],
      title: { text: "Évolution entre les périodes (%)" },
      plotLines: data.references.dynamique.valeur === null
        ? []
        : [{ value: data.references.dynamique.valeur, color: getCssColor("border-default-grey"), width: 2, zIndex: 3 }],
    },
    tooltip: {
      formatter: function () {
        const row = points.find(({ nom }) => nom === String(this.key));
        if (!row) return false;
        const value = row.niveau.valeur === null
          ? "indisponible"
          : data.indicateur === "noai"
            ? new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(row.niveau.valeur)
            : formatPart(row.niveau.valeur);
        const detail = data.indicateur === "noai"
          ? `taux observé ${formatPart(row.niveau.numerateur)} / taux de référence ${formatPart(row.niveau.denominateur)}`
          : `${formatNombre(row.niveau.numerateur)} familles avec lien / ${formatNombre(row.niveau.denominateur)} familles`;
        return `<b>${row.nom}</b><br/>${row.avec_composantes ? "Avec ses établissements composantes · " : ""}${row.focus ? "Établissement sélectionné · " : ""}Niveau : ${value} (${detail})<br/>Évolution : ${row.dynamique === null ? "indisponible" : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(row.dynamique)} %`}<br/>Effectif : ${formatNombre(row.taille)}<br/>${row.fiable ? "Fiable" : "Peu fiable : effectif inférieur au seuil."}`;
      },
    },
    series: [{
      type: "scatter",
      name: "Établissements",
      data: points.map((point) => ({
        x: point.niveau.valeur ?? 0,
        y: point.dynamique ?? 0,
        name: point.nom,
        color: point.focus ? getCssColor("sr-etablissement-selectionne") : getCssColor("sr-etablissement"),
        marker: { radius: point.focus ? 8 : 5, symbol: point.fiable ? "circle" : "triangle" },
      })),
    }],
  };
  return createChartOptions("scatter", options);
}

function getTexteExclus(exclus: ExclusDetail[]) {
  if (exclus.length === 0) return "";
  const selection = exclus.find(({ focus }) => focus);
  const autres = exclus.filter(({ focus }) => !focus).map(({ nom }) => nom);
  return [
    selection && `${selection.nom}, l’établissement sélectionné, n’est pas représenté : sans valeur sur la période de départ ou d’arrivée, son évolution n’est pas calculable.`,
    autres.length > 0 && `Autres établissements non représentés pour la même raison : ${autres.join(", ")}.`,
  ].filter(Boolean).join(" ");
}

function formatNiveau(point: Point, indicateur: Indicateur) {
  if (point.niveau.valeur === null) return "Indisponible";
  if (indicateur === "noai") {
    return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(point.niveau.valeur)} (taux OA ${formatPart(point.niveau.numerateur)} / référence ${formatPart(point.niveau.denominateur)})`;
  }
  return `${formatPart(point.niveau.valeur)} (${formatNombre(point.niveau.numerateur)} familles avec lien / ${formatNombre(point.niveau.denominateur)} familles)`;
}

function renderTable(points: Point[], caption: string, indicateur: Indicateur) {
  return (
    <TableauDonnees caption={caption}>
      <thead>
        <tr>
          <th scope="col">Établissement</th>
          <th scope="col">Niveau</th>
          <th scope="col">Évolution</th>
          <th scope="col">Effectif</th>
          <th scope="col">Fiabilité</th>
        </tr>
      </thead>
      <tbody>
        {points.map((point) => (
          <tr key={point.entite_id}>
            <th scope="row">{point.nom}{point.avec_composantes ? " · avec ses établissements composantes" : ""}{point.focus ? " · sélection" : ""}</th>
            <td>{formatNiveau(point, indicateur)}</td>
            <td>{point.dynamique === null ? "Indisponible" : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(point.dynamique)} %`}</td>
            <td>{formatNombre(point.taille)}</td>
            <td>{point.fiable ? "Fiable" : "Peu fiable : effectif sous le seuil"}</td>
          </tr>
        ))}
      </tbody>
    </TableauDonnees>
  );
}

export default function BrevetsEtablissementsChart() {
  const { entiteNom, selection } = useInnovation();
  const [indicateur, setIndicateur] = useState<Indicateur>("taux_science");
  const [groupe, setGroupe] = useState<string>();
  const controlId = useId();
  const query = useBrevetsEtablissements(selection, indicateur, groupe);
  const demande = useMemo(
    () => (query.data ? { data: query.data, entiteNom, indicateur } : null),
    [entiteNom, indicateur, query.data],
  );
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(
    () => (applied?.data.points.length ? getOptions(applied.data) : null),
    [applied],
  );

  if (query.isError) {
    return <Alert description="La comparaison des établissements pour les brevets n’a pas pu être chargée." title="Erreur de chargement" variant="error" />;
  }
  if (query.isLoading || !applied) return <DefaultSkeleton label="Chargement de la comparaison des établissements" />;
  if (!applied.data.periodes) return <p>Choisissez une période couvrant au moins deux années pour comparer les établissements.</p>;
  if (!options) return <p>Aucun établissement avec des données comparables pour cette sélection.</p>;

  const titre = `${applied.indicateur === "noai" ? "NOAI" : "Taux de lien scientifique"} par établissement · ${applied.data.groupe}`;
  const pointSelectionne = applied.data.points.find(({ focus }) => focus);
  const readingKey = pointSelectionne
    ? `${pointSelectionne.nom}${pointSelectionne.avec_composantes ? " (avec ses établissements composantes)" : ""} : ${formatNiveau(pointSelectionne, applied.indicateur)}, évolution ${pointSelectionne.dynamique === null ? "indisponible" : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(pointSelectionne.dynamique)} %`}.`
    : undefined;

  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      <div className="fr-mb-2w">
        <SegmentedControl label="Indicateur comparé" name={controlId}>
          <SegmentedElement checked={applied.indicateur === "taux_science"} label="Taux de lien scientifique" onClick={() => setIndicateur("taux_science")} value="taux_science" />
          <SegmentedElement checked={applied.indicateur === "noai"} label="NOAI" onClick={() => setIndicateur("noai")} value="noai" />
        </SegmentedControl>
      </div>
      {applied.data.groupes.length > 0 && (
        <div className="fr-mb-2w">
          <Select label="Groupe d’établissements" onChange={(value) => setGroupe(String(value))} value={applied.data.groupe}>
            {applied.data.groupes.map(({ code, libelle, nb }) => (
              <SelectOption key={code}>{`${libelle} (${nb})`}</SelectOption>
            ))}
          </Select>
        </div>
      )}
      <ChartWrapper
        config={{
          id: "suivi-recherche-innovation-brevets-etablissements",
          title: { fr: titre, look: "h5" },
          comment: {
            fr: <>Chaque point représente un établissement du groupe sélectionné. {getTexteComposantes(applied.data.points, (point) => point.nom)}Les périodes de départ ({applied.data.periodes.depart.join("–")}) et d’arrivée ({applied.data.periodes.arrivee.join("–")}) sont comparées ; l’évolution est relative à la valeur de départ. Le niveau et l’évolution peu fiables sont signalés en toutes lettres. Les familles et les établissements peuvent se recouper et ne sont pas additifs.{" "}{getTexteExclus(applied.data.exclus_details)}</>,
          },
          ...(readingKey && { readingKey: { fr: <>{readingKey}</> } }),
          sources: getChartSources(applied.data.sources),
        }}
        options={options}
        renderData={() => renderTable(applied.data.points, titre, applied.indicateur)}
      />
    </ChartBusy>
  );
}
