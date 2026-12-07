import { Alert, SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useMemo, useState } from "react";

import { createChartOptions } from "../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../utils/colors";
import type { Selection } from "../../../../api";
import { useAnrEvolution } from "../../../../api/anr.ts";
import type { AnrEvolution, AnrMeta } from "../../../../api/anr.ts";
import ChartBusy from "../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../components/sources.tsx";
import TableauDonnees from "../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../hooks/use-render-transition";
import { ENTITE_NATIONALE } from "../../../../hooks/use-selection";
import { formatNombre, formatPart } from "../../../../utils";
import { formatCoordination, formatPartTotalAnr, getComposanteLibelle } from "../../anr.ts";

type Vue = "nombre" | "part";
const VUES: { key: Vue; label: string }[] = [
  { key: "nombre", label: "Projets financés" },
  { key: "part", label: "Part du total" },
];

type Annee = AnrEvolution["annees"][number];

const categorie = (d: Annee) => (d.provisoire ? `${d.annee} (provisoire)` : String(d.annee));

// Établissement : projets coordonnés et projets où il n'est que partenaire, empilés ; France : projets financés (elle
// coordonne presque tous les projets, la distinction n'apprend rien)
function getSeries(annees: Annee[], etablissement: boolean): HighchartsInstance.SeriesColumnOptions[] {
  if (!etablissement) {
    return [{ type: "column", name: "Projets financés", color: getCssColor("sr-poids"), data: annees.map((d) => d.nb_laureats) }];
  }
  return [
    {
      type: "column",
      name: "Partenaire seulement",
      color: getCssColor("sr-influence"),
      data: annees.map((d) => d.nb_laureats - d.coordination.numerateur),
    },
    { type: "column", name: "Coordonnés", color: getCssColor("sr-poids"), data: annees.map((d) => d.coordination.numerateur) },
  ];
}

// Projets par année d'appel, ou part du total France de l'établissement (avec son calcul dans l'infobulle).
// Changer de vue met à jour le graphique sans le recréer : Highcharts garde toute option que la nouvelle vue ne redonne
// pas. Les deux vues fixent donc les mêmes options d'axe et d'infobulle (graduations, décimales, infobulle partagée) :
// sinon l'axe des projets reste en % après la vue part, et l'axe de la part n'a que 0 % et 100 %.
function getOptions(annees: Annee[], vue: Vue, entiteNom: string, etablissement: boolean) {
  const xAxis = { categories: annees.map(categorie), title: { text: "Année de l'appel" } };
  const options: HighchartsInstance.Options = vue === "nombre"
    ? {
      chart: { height: 400 },
      legend: { enabled: etablissement },
      xAxis,
      yAxis: {
        min: 0,
        allowDecimals: false,
        title: { text: "Projets financés" },
        labels: { formatter: function () { return formatNombre(Number(this.value)); } },
        stackLabels: { enabled: false },
      },
      plotOptions: { column: { stacking: "normal" } },
      tooltip: {
        shared: true,
        formatter: function () {
          const d = annees[this.points?.[0]?.index ?? 0];
          const lignes = (this.points ?? []).map((point) => `<span style="color:${point.color}">●</span> ${point.series.name} : <b>${formatNombre(point.y ?? 0)}</b>`);
          return [
            `<b>${this.key}</b>`,
            ...(etablissement ? lignes : []),
            `Projets financés : <b>${formatNombre(d.nb_laureats)}</b>`,
            ...(etablissement ? [formatCoordination(d.coordination)] : []),
          ].join("<br/>");
        },
      },
      series: getSeries(annees, etablissement),
    }
    : {
      chart: { height: 400 },
      legend: { enabled: false },
      xAxis,
      yAxis: {
        min: 0,
        allowDecimals: true,
        title: { text: "Part des projets français" },
        labels: { formatter: function () { return formatPart(Number(this.value)); } },
      },
      tooltip: {
        shared: false,
        formatter: function () {
          const { texte } = (this as unknown as HighchartsInstance.Point).options.custom ?? {};
          return `<b>${this.key}</b><br/>${entiteNom} : <b>${texte}</b>`;
        },
      },
      series: [{
        type: "line",
        name: entiteNom,
        color: getCssColor("sr-etablissement-selectionne"),
        data: annees.map((d) => ({ y: d.part?.valeur ?? null, custom: { texte: d.part ? formatPartTotalAnr(d.part) : "—" } })),
      }],
    };
  return createChartOptions(vue === "nombre" ? "column" : "line", options);
}

// Exemple de lecture : dernière année complète (sinon la dernière), projets et, pour un établissement, coordination ou
// part du total
function getLecture(annees: Annee[], vue: Vue, entiteNom: string, etablissement: boolean): string | null {
  const completes = annees.filter((d) => !d.provisoire);
  const retenues = completes.length > 0 ? completes : annees;
  const d = retenues[retenues.length - 1];
  if (!d) return null;
  const projets = `${formatNombre(d.nb_laureats)} projet${d.nb_laureats > 1 ? "s" : ""}`;
  if (!etablissement) return `Pour l'appel ${d.annee}, l'ANR a financé ${projets}.`;
  const precision = vue === "part" && d.part ? `, soit ${formatPartTotalAnr(d.part)}` : `, dont ${formatCoordination(d.coordination)}`;
  return `Pour l'appel ${d.annee}, ${entiteNom} participe à ${projets} financés par l'ANR${precision}.`;
}

function renderTable(annees: Annee[], vue: Vue, caption: string, etablissement: boolean) {
  return (
    <TableauDonnees caption={caption}>
      <thead>
        <tr>
          <th scope="col">Année de l'appel</th>
          <th scope="col">Projets financés</th>
          {etablissement && <th scope="col">Projets coordonnés</th>}
          {etablissement && vue === "part" && <th scope="col">Part du total France</th>}
        </tr>
      </thead>
      <tbody>
        {annees.map((d) => (
          <tr key={d.annee}>
            <th scope="row">{categorie(d)}</th>
            <td>{formatNombre(d.nb_laureats)}</td>
            {etablissement && <td>{formatCoordination(d.coordination)}</td>}
            {etablissement && vue === "part" && <td>{d.part ? formatPartTotalAnr(d.part) : "—"}</td>}
          </tr>
        ))}
      </tbody>
    </TableauDonnees>
  );
}

type AnrEvolutionProps = {
  composante: string | null;
  entiteNom: string;
  meta: AnrMeta;
  selection: Selection;
  selectionLabel: string;
};

// « Combien de projets financés, appel après appel ? » dans la composante choisie
export default function AnrEvolutionChart({ composante, entiteNom, meta, selection, selectionLabel }: AnrEvolutionProps) {
  const [choixVue, setVue] = useState<Vue>("nombre");
  // La France est le total : pas de part du total
  const etablissement = selection.entiteId !== ENTITE_NATIONALE;
  const vue = etablissement ? choixVue : "nombre";
  const { data, isError, isLoading, isPlaceholderData } = useAnrEvolution(selection, composante);
  const demande = useMemo(() => (data ? { data, etablissement, vue } : null), [data, etablissement, vue]);
  const { applied, busy } = useRenderTransition(demande);
  const chartOptions = useMemo(
    () => (applied?.data.periode ? getOptions(applied.data.annees, applied.vue, entiteNom, applied.etablissement) : null),
    [applied, entiteNom],
  );

  if (isError) return <Alert description="L'évolution des projets ANR n'a pas pu être chargée." title="Erreur de chargement" variant="error" />;
  if (isLoading || !applied) return <DefaultSkeleton />;
  if (!applied.data.periode || !chartOptions) {
    return <p className="fr-text--sm">Aucun appel de cette composante dans la période choisie.</p>;
  }

  const libelle = getComposanteLibelle(meta, applied.data.composante);
  const titre = `${applied.vue === "part" ? "Part du total des projets ANR" : "Projets ANR financés"} par année · ${libelle} · ${selectionLabel}`;
  const provisoires = applied.data.annees.filter((d) => d.provisoire).map((d) => d.annee);
  const lecture = getLecture(applied.data.annees, applied.vue, entiteNom, applied.etablissement);

  return (
    <>
      {etablissement && (
        <SegmentedControl className="fr-segmented--sm fr-mb-2w" label="Indicateur" name="sr-anr-evolution-vue">
          {VUES.map(({ key, label }) => (
            <SegmentedElement checked={vue === key} key={key} label={label} onClick={() => setVue(key)} value={key} />
          ))}
        </SegmentedControl>
      )}
      <ChartBusy busy={isPlaceholderData || busy}>
        <ChartWrapper
          config={{
            id: "suivi-recherche-financements-anr-evolution",
            title: { fr: titre, look: "h5" as const },
            comment: {
              fr: (
                <>
                  {"Projets financés par année de l'appel à projets, sans les candidatures (pas de taux de succès). "}
                  {applied.etablissement
                    ? "Un projet compte pour chaque établissement de ses partenaires, tutelles comprises ; il est « coordonné » quand l'établissement en porte la coordination. "
                    : `France : tous les projets financés${applied.data.composante ? " de la composante" : " par l'ANR"}. `}
                  {!applied.etablissement && applied.data.composante === "aapg" && "Comparables aux bilans annuels de l'appel à projets générique publiés par l'ANR. "}
                  {applied.vue === "part" && "Part du total : projets de l'établissement / projets français ; les parts ne s'additionnent pas. "}
                  {provisoires.length > 0 && `${provisoires.join(", ")} : résultats des appels pas tous publiés.`}
                </>
              ),
            },
            ...(lecture && { readingKey: { fr: <>{lecture}</> } }),
            sources: getChartSources(meta.sources),
          }}
          options={chartOptions}
          renderData={() => renderTable(applied.data.annees, applied.vue, titre, applied.etablissement)}
        />
      </ChartBusy>
    </>
  );
}
