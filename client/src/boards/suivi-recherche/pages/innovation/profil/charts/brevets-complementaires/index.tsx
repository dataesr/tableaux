import { Alert } from "@dataesr/dsfr-plus";
import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";
import { useMemo } from "react";

import { createChartOptions } from "../../../../../../../components/chart-wrapper/default-options.ts";
import ChartWrapper from "../../../../../../../components/chart-wrapper/index.tsx";
import DefaultSkeleton from "../../../../../../../components/charts-skeletons/default.tsx";
import { getCssColor } from "../../../../../../../utils/colors";
import type { BrevetsComplementaire } from "../../../../../api/brevets.ts";
import { useBrevetsComplementaire } from "../../../../../api/brevets.ts";
import ChartBusy from "../../../../../components/chart-busy/index.tsx";
import { getChartSources } from "../../../../../components/sources.tsx";
import TableauDonnees from "../../../../../components/tableau-donnees.tsx";
import { useRenderTransition } from "../../../../../hooks/use-render-transition";
import { formatNombre, formatPart } from "../../../../../utils";
import { useInnovation } from "../../../context.ts";

type Annee = BrevetsComplementaire["annees"][number];

const INDICATEUR = {
  titre: "Publications liées à une famille de brevets",
  numerateur: "publications liées à un brevet",
  denominateur: "publications OpenAlex extraites",
  axe: "Part des publications (%)",
  annee: "Année de publication",
  commentaire: "Les publications OpenAlex extraites sont rapprochées par DOI unique des liens bibliographiques scanR. Un lien ne prouve pas une citation ni un transfert. Les DOI ambigus sont exclus ; le dénominateur est limité aux publications extraites et classées.",
} as const;

function anneeLabel(row: Annee) {
  return `${row.annee}${row.provisoire ? " (provisoire)" : ""}`;
}

function detail(row: Annee) {
  if (!row.ratio) return "Donnée indisponible";
  const { numerateur, denominateur } = INDICATEUR;
  return `${formatPart(row.ratio.valeur)} (${formatNombre(row.ratio.numerateur)} ${numerateur} / ${formatNombre(row.ratio.denominateur)} ${denominateur})${row.fiable === false ? " — peu fiable" : ""}`;
}

function optionsFor(rows: Annee[]): HighchartsInstance.Options {
  return createChartOptions("line", {
    chart: { height: 380 },
    xAxis: { categories: rows.map(anneeLabel), title: { text: INDICATEUR.annee } },
    yAxis: { min: 0, max: 100, title: { text: INDICATEUR.axe } },
    tooltip: {
      formatter: function () {
        const row = rows.find((item) => anneeLabel(item) === String(this.key));
        return row ? `<b>${anneeLabel(row)}</b><br/>${detail(row)}` : false;
      },
    },
    series: [{
      type: "line",
      name: INDICATEUR.titre,
      color: getCssColor("sr-brevets-science"),
      data: rows.map(({ ratio }) => ratio?.valeur == null ? null : ratio.valeur * 100),
    }],
  });
}

export default function BrevetsComplementaireChart() {
  const { entiteNom, selection, brevetsMeta } = useInnovation();
  const query = useBrevetsComplementaire(selection);
  const demande = useMemo(
    () => query.data ? { data: query.data, entiteNom } : null,
    [query.data, entiteNom],
  );
  const { applied, busy } = useRenderTransition(demande, query.isPlaceholderData);
  const options = useMemo(
    () => applied ? optionsFor(applied.data.annees) : null,
    [applied],
  );

  if (query.isError) {
    return <Alert title="Données indisponibles" variant="error"
      description={`Le chargement de « ${INDICATEUR.titre} » a échoué. Vérifiez la publication et l’activation de la collection correspondante ; la vue avec composantes n’est pas disponible.`} />;
  }
  if (query.isLoading || !applied || !options) return <DefaultSkeleton label="Chargement des indicateurs de brevets" />;

  const rows = applied.data.annees;
  const derniere = [...rows].reverse().find(({ ratio }) => ratio?.valeur != null);
  const titre = `${INDICATEUR.titre} · ${applied.entiteNom}`;
  return (
    <ChartBusy busy={query.isPlaceholderData || busy}>
      {!derniere ? <p role="status">{rows.some(({ ratio }) => ratio)
        ? "Aucun taux calculable : les dénominateurs observés sont nuls."
        : "Aucune donnée pour cet indicateur et cette sélection."}</p> : (
        <ChartWrapper config={{
          id: "suivi-recherche-brevets-publications",
          title: { fr: titre, size: "h3", look: "h5" },
          comment: { fr: <>{INDICATEUR.commentaire} Les résultats fondés sur moins de {brevetsMeta?.seuils.familles ?? 20} publications sont peu fiables ; les années provisoires sont signalées.</> },
          readingKey: { fr: <>En {derniere.annee}, {detail(derniere)}.</> },
          sources: getChartSources(applied.data.sources),
        }} options={options} renderData={() => (
          <TableauDonnees caption={titre}>
            <thead><tr><th scope="col">{INDICATEUR.annee}</th><th scope="col">Part et effectifs</th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.annee}><th scope="row">{anneeLabel(row)}</th><td>{detail(row)}</td></tr>
            ))}</tbody>
          </TableauDonnees>
        )} />
      )}
    </ChartBusy>
  );
}
