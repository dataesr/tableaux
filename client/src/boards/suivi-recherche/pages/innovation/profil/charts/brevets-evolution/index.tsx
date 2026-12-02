import { Alert, SegmentedControl, SegmentedElement } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useId, useMemo, useState } from "react";

import { createChartOptions } from "../../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../../utils/colors";
import type { BrevetsEvolution } from "../../../../../api/brevets.ts";
import { useBrevetsEvolution } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../../components/sources.tsx";
import TableauDonnees from "../../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre, formatPart } from "../../../../../utils";
import { useInnovation } from "../../../context.ts";

type Mode = "familles" | "noai";
type Annee = BrevetsEvolution["annees"][number];

function formatYear({ annee, provisoire }: Annee) {
  return provisoire ? `${annee} (provisoire)` : String(annee);
}

function getOptions(data: Annee[], mode: Mode) {
  const options: HighchartsInstance.Options = {
    chart: { height: 380 },
    xAxis: { categories: data.map(formatYear), title: { text: "Année de dépôt" } },
    yAxis: {
      min: 0,
      title: { text: mode === "noai" ? "Indice NOAI" : "Familles de brevets" },
    },
    tooltip: {
      formatter: function () {
        const row = data.find((item) => formatYear(item) === String(this.key));
        if (!row) return false;
        if (mode === "noai") {
          const index = row.noai?.valeur;
          return `<b>${formatYear(row)}</b><br/>NOAI : <b>${index === undefined || index === null ? "indisponible" : new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(index)}</b><br/>Taux OA observé : ${row.taux_oa ? formatPart(row.taux_oa.valeur) : "—"} (${formatNombre(row.taux_oa?.numerateur ?? 0)} DOI OA / ${formatNombre(row.taux_oa?.denominateur ?? 0)} DOI éligibles)<br/>Indice = taux OA observé / taux OA de référence`;
        }
        return `<b>${formatYear(row)}</b><br/>${this.series.name} : <b>${formatNombre(Number(this.y ?? 0))}</b><br/>Taux de lien scientifique : ${row.taux_science ? formatPart(row.taux_science.valeur) : "—"} (${formatNombre(row.taux_science?.numerateur ?? 0)} familles avec lien / ${formatNombre(row.taux_science?.denominateur ?? 0)} familles)`;
      },
    },
    series: mode === "noai"
      ? [{
        type: "line",
        name: "NOAI",
        color: getCssColor("sr-brevets-noai"),
        data: data.map(({ noai }) => noai?.valeur ?? null),
      }]
      : [
        {
          type: "line",
          name: "Familles de brevets",
          color: getCssColor("sr-brevets-sans-science"),
          data: data.map(({ nb_familles }) => nb_familles),
        },
        {
          type: "line",
          name: "Familles avec lien scientifique",
          color: getCssColor("sr-brevets-science"),
          data: data.map(({ nb_familles_avec_science }) => nb_familles_avec_science),
        },
      ],
  };
  return createChartOptions("line", options);
}

function renderTable(data: Annee[], caption: string, mode: Mode) {
  return (
    <TableauDonnees caption={caption}>
      <thead>
        <tr>
          <th scope="col">Année de dépôt</th>
          {mode === "familles" ? (
            <>
              <th scope="col">Familles de brevets</th>
              <th scope="col">Familles avec lien scientifique</th>
              <th scope="col">Taux de lien scientifique</th>
            </>
          ) : (
            <>
              <th scope="col">NOAI</th>
              <th scope="col">Taux OA observé</th>
              <th scope="col">DOI OA / DOI éligibles</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {data.map((row) => (
          <tr key={row.annee}>
            <th scope="row">{formatYear(row)}</th>
            {mode === "familles" ? (
              <>
                <td>{row.nb_familles === null ? "—" : formatNombre(row.nb_familles)}</td>
                <td>{row.nb_familles_avec_science === null ? "—" : formatNombre(row.nb_familles_avec_science)}</td>
                <td>
                  {row.taux_science
                    ? `${formatPart(row.taux_science.valeur)} (${formatNombre(row.taux_science.numerateur)} / ${formatNombre(row.taux_science.denominateur)})`
                    : "—"}
                </td>
              </>
            ) : (
              <>
                <td>{row.noai ? new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(row.noai.valeur) : "Indisponible"}</td>
                <td>{row.taux_oa ? formatPart(row.taux_oa.valeur) : "—"}</td>
                <td>{row.taux_oa ? `${formatNombre(row.taux_oa.numerateur)} / ${formatNombre(row.taux_oa.denominateur)}` : "—"}</td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </TableauDonnees>
  );
}

export default function BrevetsEvolutionChart() {
  const { entiteNom, selection } = useInnovation();
  const query = useBrevetsEvolution(selection);
  const [mode, setMode] = useState<Mode>("familles");
  const selectionId = useId();
  const demande = useMemo(
    () => (query.data ? { data: query.data, entiteNom, mode } : null),
    [entiteNom, mode, query.data],
  );
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(
    () => (applied?.data.annees.length ? getOptions(applied.data.annees, applied.mode) : null),
    [applied],
  );

  if (query.isError) {
    return <Alert description="L’évolution annuelle des indicateurs de brevets n’a pas pu être chargée." title="Erreur de chargement" variant="error" />;
  }
  if (query.isLoading || !applied) return <DefaultSkeleton label="Chargement de l’évolution des brevets" />;
  if (!options || !applied.data.annees.length) return <p>Aucune donnée d’évolution pour cette sélection.</p>;
  if (applied.data.annees.every(({ nb_familles, noai }) => nb_familles === null && noai === null)) {
    return (
      <ChartBusy busy={query.isPlaceholderData || busy}>
        <p role="status">Aucune donnée d’évolution des brevets pour cette sélection.</p>
      </ChartBusy>
    );
  }

  const label = applied.mode === "noai" ? "NOAI, calculé comme taux OA observé / taux de référence" : "Familles et familles avec lien scientifique";
  const titre = `${label} · ${applied.entiteNom}`;
  const lecture = applied.mode === "familles"
    ? [...applied.data.annees.filter(({ nb_familles }) => nb_familles !== null)].pop()
    : [...applied.data.annees.filter(({ noai }) => noai !== null)].pop();
  const readingKey = lecture
    ? applied.mode === "noai"
      ? `En ${lecture.annee}, le NOAI vaut ${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(lecture.noai!.valeur)} ; il rapporte le taux OA observé de ${formatPart(lecture.noai!.numerateur)} au taux de référence de ${formatPart(lecture.noai!.denominateur)}.`
      : `En ${lecture.annee}, ${applied.entiteNom} compte ${formatNombre(lecture.nb_familles ?? 0)} familles, dont ${formatNombre(lecture.nb_familles_avec_science ?? 0)} avec un lien scientifique.`
    : null;

  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      <div className="fr-mb-2w">
        <SegmentedControl label="Indicateur d’évolution" name={selectionId}>
          <SegmentedElement checked={applied.mode === "familles"} label="Familles et lien scientifique" onClick={() => setMode("familles")} value="familles" />
          <SegmentedElement checked={applied.mode === "noai"} label="NOAI" onClick={() => setMode("noai")} value="noai" />
        </SegmentedControl>
      </div>
      <ChartWrapper
        config={{
          id: "suivi-recherche-innovation-brevets-evolution",
          title: { fr: titre, look: "h5" },
          comment: {
            fr: applied.mode === "noai"
              ? <>Le NOAI est calculé sans moyenne des années : pour chaque année de dépôt, le taux d’accès ouvert des DOI cités est rapporté au taux OpenAlex de référence, pondéré par année de publication et panel ERC. Les lignes sans référence complète sont indisponibles.</>
              : <>Les familles sont comptées selon l’année minimale de dépôt observée ; les familles avec lien ont au moins un DOI associé dans l’export scanR. Les familles et les établissements ne sont pas additifs. Les années provisoires sont signalées dans l’axe.</>,
          },
          ...(readingKey && { readingKey: { fr: <>{readingKey}</> } }),
          sources: getChartSources(applied.data.sources),
        }}
        options={options}
        renderData={() => renderTable(applied.data.annees, titre, applied.mode)}
      />
    </ChartBusy>
  );
}
