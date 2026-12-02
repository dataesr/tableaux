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

function getOptions(data: NonNullable<ReturnType<typeof useBrevetsProfil>["data"]>["domaines"]) {
  const couleurs: Record<string, string> = {
    LS: getCssColor("erc-domain-ls-color"),
    PE: getCssColor("erc-domain-pe-color"),
    SH: getCssColor("erc-domain-sh-color"),
  };
  const options: HighchartsInstance.Options = {
    chart: { height: 360 },
    xAxis: { categories: data.map(({ domaine_nom, domaine_code }) => `${domaine_nom} (${domaine_code})`) },
    yAxis: { min: 0, title: { text: "NOAI" } },
    tooltip: {
      formatter: function () {
        const row = data.find(({ domaine_nom, domaine_code }) =>
          `${domaine_nom} (${domaine_code})` === String(this.key));
        if (!row) return false;
        const noai = row.noai?.valeur;
        return `<b>${row.domaine_nom} (${row.domaine_code})</b><br/>NOAI : ${noai === undefined || noai === null ? "indisponible" : new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(noai)}<br/>Taux OA observé : ${formatPart(row.taux_oa.valeur)} (${formatNombre(row.taux_oa.numerateur)} / ${formatNombre(row.taux_oa.denominateur)})<br/>Taux de référence : ${row.taux_reference === null ? "indisponible" : formatPart(row.taux_reference)}<br/>DOI éligibles : ${formatNombre(row.nb_dois)}${row.fiable ? "" : "<br/>Peu fiable : effectif inférieur au seuil."}`;
      },
    },
    plotOptions: { column: { colorByPoint: true } },
    series: [{
      type: "column",
      name: "NOAI",
      data: data.map(({ domaine_code, noai }) => ({
        y: noai?.valeur ?? null,
        color: couleurs[domaine_code] ?? getCssColor("grey-625-425"),
      })),
    }],
  };
  return createChartOptions("column", options);
}

function renderTable(
  disciplines: NonNullable<ReturnType<typeof useBrevetsProfil>["data"]>["disciplines"],
  domaines: NonNullable<ReturnType<typeof useBrevetsProfil>["data"]>["domaines"],
  caption: string,
) {
  return (
    <TableauDonnees caption={caption}>
      <thead>
        <tr>
          <th scope="col">Panel ERC</th>
          <th scope="col">Domaine</th>
          <th scope="col">NOAI</th>
          <th scope="col">Taux OA observé</th>
          <th scope="col">DOI OA / DOI éligibles</th>
          <th scope="col">Fiabilité</th>
        </tr>
      </thead>
      <tbody>
        {disciplines.map((row) => (
          <tr key={row.discipline_code}>
            <th scope="row">{`${row.discipline_code} · ${row.discipline_nom}`}</th>
            <td>{`${row.domaine_nom} (${row.domaine_code})`}</td>
            <td>
              {row.noai
                ? `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(row.noai.valeur)} (taux OA ${formatPart(row.noai.numerateur)} / référence ${formatPart(row.noai.denominateur)})`
                : "Indisponible"}
            </td>
            <td>{formatPart(row.taux_oa.valeur)}</td>
            <td>{`${formatNombre(row.nb_dois_oa)} / ${formatNombre(row.nb_dois)}`}</td>
            <td>{row.fiable ? "Fiable" : "Peu fiable : moins de 20 DOI"}</td>
          </tr>
        ))}
        {domaines.map((row) => (
          <tr key={`domaine-${row.domaine_code}`}>
            <th scope="row">Total du domaine · {row.domaine_code}</th>
            <td>{row.domaine_nom}</td>
            <td>
              {row.noai
                ? `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(row.noai.valeur)} (taux OA ${formatPart(row.noai.numerateur)} / référence ${formatPart(row.noai.denominateur)})`
                : "Indisponible"}
            </td>
            <td>{formatPart(row.taux_oa.valeur)}</td>
            <td>{`${formatNombre(row.nb_dois_oa)} / ${formatNombre(row.nb_dois)}`}</td>
            <td>{row.fiable ? "Fiable" : "Peu fiable : moins de 20 DOI"}</td>
          </tr>
        ))}
      </tbody>
    </TableauDonnees>
  );
}

export default function BrevetsDisciplinesChart() {
  const { entiteNom, selection } = useInnovation();
  const query = useBrevetsProfil(selection);
  const demande = useMemo(
    () => (query.data ? { data: query.data, entiteNom } : null),
    [entiteNom, query.data],
  );
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(
    () => (applied?.data.domaines.length ? getOptions(applied.data.domaines) : null),
    [applied],
  );

  if (query.isError) {
    return <Alert description="La répartition des liens par panels ERC n’a pas pu être chargée." title="Erreur de chargement" variant="error" />;
  }
  if (query.isLoading || !applied) return <DefaultSkeleton label="Chargement des panels ERC" />;
  if (!options) return <p>Aucun DOI classé par panel ERC pour cette sélection.</p>;

  const titre = `NOAI par domaine ERC · ${applied.entiteNom}`;
  const domaine = applied.data.domaines[0];
  const readingKey = domaine?.noai
    ? `${domaine.domaine_nom} (${domaine.domaine_code}) : NOAI ${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(domaine.noai.valeur)}, soit un taux OA observé de ${formatPart(domaine.noai.numerateur)} rapporté à une référence de ${formatPart(domaine.noai.denominateur)}.`
    : undefined;

  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      <ChartWrapper
        config={{
          id: "suivi-recherche-innovation-brevets-disciplines",
          title: { fr: titre, look: "h5" },
          comment: {
            fr: <>Le NOAI compare le taux d’accès ouvert des DOI de publications citées au taux OpenAlex de référence, pondéré par année de publication et panel ERC. Les DOI ambigus, non classés ou de statut OA inconnu sont exclus. Le filtre de discipline de la bannière s’applique à cette répartition, pas aux familles ni au CPC.</>,
          },
          ...(readingKey && { readingKey: { fr: <>{readingKey}</> } }),
          sources: getChartSources(applied.data.sources),
        }}
        options={options}
        renderData={() => renderTable(applied.data.disciplines, applied.data.domaines, titre)}
      />
    </ChartBusy>
  );
}
