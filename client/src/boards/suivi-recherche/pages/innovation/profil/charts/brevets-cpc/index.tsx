import { Alert } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useMemo } from "react";

import { createChartOptions } from "../../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../../utils/colors";
import { useBrevetsProfil } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../../components/sources.tsx";
import TableauDonnees from "../../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre, formatPart } from "../../../../../utils";
import { useInnovation } from "../../../context.ts";

const CPC_SECTIONS: Record<string, string> = {
  A: "Nécessités courantes de la vie",
  B: "Techniques industrielles et transports",
  C: "Chimie et métallurgie",
  D: "Textiles et papier",
  E: "Constructions fixes",
  F: "Mécanique, éclairage, chauffage et armement",
  G: "Physique",
  H: "Électricité",
  Y: "Nouveaux développements technologiques",
};

function cpcLabel(code: string) {
  const section = CPC_SECTIONS[code[0]];
  return section ? `${code} · ${section}` : code;
}

function getOptions(rows: NonNullable<ReturnType<typeof useBrevetsProfil>["data"]>["cpc"]) {
  const options: HighchartsInstance.Options = {
    chart: { height: 420 },
    xAxis: {
      categories: rows.map(({ cpc_code }) => cpcLabel(cpc_code)),
      labels: { rotation: -45 },
      title: { text: "Sous-classe CPC" },
    },
    yAxis: { min: 0, title: { text: "Familles de brevets" } },
    tooltip: {
      formatter: function () {
        const row = rows.find(({ cpc_code }) => cpcLabel(cpc_code) === String(this.key));
        if (!row) return false;
        return `<b>${cpcLabel(row.cpc_code)}</b><br/>Familles : ${formatNombre(row.nb_familles)}<br/>Taux de lien scientifique : ${formatPart(row.taux_science.valeur)} (${formatNombre(row.taux_science.numerateur)} / ${formatNombre(row.taux_science.denominateur)} familles)<br/>RSI : ${row.rsi.valeur === null ? "indisponible" : new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(row.rsi.valeur)} (taux CPC ${formatPart(row.rsi.numerateur)} / taux France ${formatPart(row.rsi.denominateur)}, soit ${formatNombre(row.taux_science_reference.numerateur)} / ${formatNombre(row.taux_science_reference.denominateur)} familles françaises)${row.fiable ? "" : "<br/>Peu fiable : effectif inférieur au seuil."}`;
      },
    },
    series: [{
      type: "column",
      name: "Familles de brevets",
      color: getCssColor("sr-brevets-science"),
      data: rows.map(({ nb_familles }) => nb_familles),
    }],
  };
  return createChartOptions("column", options);
}

function renderTable(rows: NonNullable<ReturnType<typeof useBrevetsProfil>["data"]>["cpc"], caption: string) {
  return (
    <TableauDonnees caption={caption}>
      <thead>
        <tr>
          <th scope="col">Sous-classe CPC</th>
          <th scope="col">Familles de brevets</th>
          <th scope="col">Taux de lien scientifique</th>
          <th scope="col">RSI</th>
          <th scope="col">Fiabilité</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.cpc_code}>
            <th scope="row">{cpcLabel(row.cpc_code)}</th>
            <td>{formatNombre(row.nb_familles)}</td>
            <td>{`${formatPart(row.taux_science.valeur)} (${formatNombre(row.taux_science.numerateur)} / ${formatNombre(row.taux_science.denominateur)})`}</td>
            <td>
              {row.rsi.valeur === null
                ? "Indisponible"
                : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(row.rsi.valeur)} (taux CPC ${formatPart(row.rsi.numerateur)}, ${formatNombre(row.taux_science.numerateur)} / ${formatNombre(row.taux_science.denominateur)} familles ; taux France ${formatPart(row.rsi.denominateur)}, ${formatNombre(row.taux_science_reference.numerateur)} / ${formatNombre(row.taux_science_reference.denominateur)} familles)`}
            </td>
            <td>{row.fiable ? "Fiable" : "Peu fiable : effectif sous le seuil"}</td>
          </tr>
        ))}
      </tbody>
    </TableauDonnees>
  );
}

export default function BrevetsCpcChart() {
  const { entiteNom, selection } = useInnovation();
  const query = useBrevetsProfil(selection);
  const demande = useMemo(
    () => (query.data ? { data: query.data, entiteNom } : null),
    [entiteNom, query.data],
  );
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(
    () => (applied?.data.cpc.length ? getOptions(applied.data.cpc) : null),
    [applied],
  );

  if (query.isError) {
    return <Alert description="La répartition des brevets par sous-classe CPC n’a pas pu être chargée." title="Erreur de chargement" variant="error" />;
  }
  if (query.isLoading || !applied) return <DefaultSkeleton label="Chargement des sous-classes CPC" />;
  if (!options || !applied.data.cpc.length) return <p>Aucune sous-classe CPC renseignée pour cette sélection.</p>;

  const titre = `Principales sous-classes CPC · ${applied.entiteNom}`;
  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      <ChartWrapper
        config={{
          id: "suivi-recherche-innovation-brevets-cpc",
          title: { fr: titre, look: "h5" },
          comment: {
            fr: <>Les sous-classes sont classées par nombre de familles sur la période. Le RSI est le taux de lien scientifique de la sous-classe rapporté au taux de l’ensemble des familles françaises la même année ; les taux annuels sont agrégés par effectifs, jamais moyennés. Une famille peut figurer dans plusieurs sous-classes CPC.</>,
          },
          readingKey: { fr: <>{applied.data.cpc[0].cpc_code} compte {formatNombre(applied.data.cpc[0].nb_familles)} familles ; son taux de lien scientifique est {formatPart(applied.data.cpc[0].taux_science.valeur)} ({formatNombre(applied.data.cpc[0].taux_science.numerateur)} / {formatNombre(applied.data.cpc[0].taux_science.denominateur)}).</> },
          sources: getChartSources(applied.data.sources),
        }}
        options={options}
        renderData={() => renderTable(applied.data.cpc, titre)}
      />
    </ChartBusy>
  );
}
