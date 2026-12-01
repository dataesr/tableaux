import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import { createChartOptions } from "../../../../../../components/chart-wrapper/default-options.ts";
import { getCssColor } from "../../../../../../utils/colors";
import type { StartupsProfil, StartupsProfilRepartition } from "../../../../api/innovation.ts";
import TableauDonnees from "../../../../components/tableau-donnees.tsx";
import { formatNombre } from "../../../../utils";

const deeptechColors = ["scale-1-color", "scale-7-color", "scale-9-color", "scale-12-color", "scale-14-color"];
const sectorColors = Array.from({ length: 17 }, (_value, index) => `scale-${index}-color`);

export function formatPart(part: StartupsProfilRepartition["part"]) {
  const pourcentage = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 1,
    style: "percent",
  }).format(part.valeur);
  return `${pourcentage} (${formatNombre(part.numerateur)} start-ups / ${formatNombre(part.denominateur)} start-ups)`;
}

function getPointColors(data: StartupsProfilRepartition[], isDeeptech: boolean) {
  const palette = (isDeeptech ? deeptechColors : sectorColors).map(getCssColor);
  const excludedLabels = isDeeptech
    ? new Set(["Non deeptech", "Classification deeptech non renseignée", "Secteur deeptech non renseigné"])
    : new Set(["Absent de BPI", "Classification BPI contradictoire", "Non renseigné"]);
  const labels = [...new Set(data
    .map(({ libelle }) => libelle)
    .filter((libelle) => !excludedLabels.has(libelle)))]
    .sort((a, b) => a.localeCompare(b, "fr"));
  const colorsByLabel = new Map(labels.map((label, index) => [label, palette[index % palette.length]]));

  return data.map(({ libelle }) => {
    if (libelle === "Non deeptech") return getCssColor("sr-startups-non-deeptech");
    if (excludedLabels.has(libelle)) return getCssColor("sr-startups-deeptech-inconnue");
    return colorsByLabel.get(libelle);
  });
}

function getDonutOptions(data: StartupsProfilRepartition[], isDeeptech: boolean) {
  const parts = new Map(data.map(({ libelle, part }) => [libelle, part]));
  const colors = getPointColors(data, isDeeptech);
  const points = data.map(({ libelle, nombre }, index) => ({ name: libelle, y: nombre, color: colors[index] }));

  const options: HighchartsInstance.Options = {
    chart: { height: 360 },
    legend: { enabled: true },
    tooltip: {
      formatter: function () {
        const part = parts.get(String(this.key));
        if (!part) return false;
        return `<b>${this.key}</b><br/>${formatPart(part)}`;
      },
    },
    plotOptions: {
      pie: {
        innerSize: "60%",
        showInLegend: true,
        dataLabels: { enabled: false },
      },
    },
    series: [{ type: "pie", name: "Start-ups créées", data: points }],
  };
  return createChartOptions("pie", options);
}

export function getRepartitionOptions(data: StartupsProfilRepartition[]) {
  return getDonutOptions(data, false);
}

export function getSecteursDeeptechOptions(data: StartupsProfil["secteurs_deeptech"]) {
  return getDonutOptions(data, true);
}

export function renderRepartitionTable(data: StartupsProfilRepartition[], caption: string, isDeeptech: boolean) {
  return (
    <TableauDonnees caption={caption}>
      <thead>
        <tr>
          <th scope="col">{isDeeptech ? "Secteur deeptech ou statut" : "Secteur économique"}</th>
          <th scope="col">Start-ups</th>
          <th scope="col">{isDeeptech ? "Part du secteur" : "Part du total"}</th>
        </tr>
      </thead>
      <tbody>
        {data.map(({ libelle, nombre, part }) => (
          <tr key={libelle}>
            <th scope="row">{libelle}</th>
            <td>{formatNombre(nombre)}</td>
            <td>{formatPart(part)}</td>
          </tr>
        ))}
      </tbody>
    </TableauDonnees>
  );
}

