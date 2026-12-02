import { useMemo } from "react";

import type { SourceDonnees } from "../../../../api";
import type { AnrPositionnementMatrice } from "../../../../api/anr.ts";
import { getTexteComposantes, getTexteHorsCadre, getTexteReferences } from "../../../../components/matrice/utils.tsx";
import type { MatriceTextes } from "../../../../components/matrice/utils.tsx";
import { formatNombre, formatPeriode } from "../../../../utils";
import MatriceEtablissements from "../matrice-etablissements/index.tsx";

function getTextes(data: AnrPositionnementMatrice): MatriceTextes {
  return {
    axeX: `Niveau : part des projets ANR français ${formatPeriode(data.periodes.arrivee)} (échelle logarithmique)`,
    axeY: `Dynamique : évolution relative de la part depuis ${formatPeriode(data.periodes.depart)}`,
    calcul: ({ numerateur, denominateur }) => `${formatNombre(numerateur)} / ${formatNombre(denominateur)} projets`,
    niveau: "Part du total",
    peuFiable: `moins de ${data.seuil_fiabilite} projets sur l'une des deux périodes`,
    taille: { colonne: "Projets", format: formatNombre, unite: "projets" },
  };
}

type AnrEtablissementsProps = {
  composanteLibelle: string;
  data: AnrPositionnementMatrice;
  disciplineLabel: string;
  entiteNom: string;
  sources: SourceDonnees[];
};

// Matrice des établissements d'un groupe pour une composante ANR : part des projets français et son évolution
export default function AnrEtablissements({ composanteLibelle, data, disciplineLabel, entiteNom, sources }: AnrEtablissementsProps) {
  const textes = useMemo(() => getTextes(data), [data]);
  const groupeLibelle = data.groupes.find(({ code }) => code === data.groupe)?.libelle ?? "";
  const { arrivee, depart } = data.periodes;

  return (
    <MatriceEtablissements
      commentaire={(
        <>
          {`Horizontal : part de chaque établissement dans les projets ANR français ${formatPeriode(arrivee)} (${composanteLibelle.toLowerCase()}), en échelle logarithmique. `}
          {`Vertical : part d'arrivée ÷ part ${formatPeriode(depart)} − 1. `}
          {getTexteHorsCadre(data, (p) => p.sigle ?? p.nom)}
          {`${getTexteReferences(data, textes, { cle: (p) => p.entite_id, nom: (p) => p.sigle ?? p.nom, pluriel: "établissements" }).join(" ")} `}
          {"Pas de repère international : l'ANR est un financeur national. "}
          {`Taille : projets ${formatPeriode(arrivee)}. `}
          {"Un projet compte pour chaque établissement de ses partenaires, tutelles comprises : les parts ne s'additionnent pas. "}
          {getTexteComposantes(data.points, (p) => p.sigle ?? p.nom)}
          {data.provisoire && "Attention : la période d'arrivée contient une année dont les résultats ne sont pas tous publiés. "}
          {data.exclus.length > 0 && `${data.exclus.length} établissement(s) non représenté(s) : aucun projet sur une période.`}
        </>
      )}
      data={data}
      entiteNom={entiteNom}
      id="suivi-recherche-financements-anr-etablissements"
      sources={sources}
      textes={textes}
      titre={`Part des projets ANR · ${composanteLibelle} · ${groupeLibelle} · ${disciplineLabel} · ${formatPeriode(depart)} → ${formatPeriode(arrivee)}`}
    />
  );
}
