import { Accordion } from "@dataesr/dsfr-plus";

import type { AnrMeta } from "../../../../api/anr.ts";
import { formatPart } from "../../../../utils";

// Méthode des projets ANR : textes d'athena (anr_meta.methode), dont les composantes, et calculs de la page
export default function MethodeAnr({ meta }: { meta: AnrMeta }) {
  return (
    <Accordion className="fr-mt-4w" title="Méthode · composantes, projets financés, rattachement aux établissements" titleAs="h3">
      <ul>
        {meta.methode.map((texte) => <li key={texte}>{texte}</li>)}
        <li>
          {"Composantes : reprises du "}
          <a href={meta.plan_action_url} rel="noopener noreferrer" target="_blank" title="Plan d'action de l'ANR (PDF) - nouvelle fenêtre">
            plan d'action de l'ANR
          </a>
          {". Les totaux de l'appel à projets générique pour la France se comparent aux bilans annuels publiés par l'ANR."}
        </li>
        <li>Part du total : projets de l'établissement / projets français, même composante, mêmes années et même discipline.</li>
        <li>Part des projets coordonnés : projets coordonnés par l'établissement / projets auxquels il participe.</li>
        {meta.pct_projets_classes !== null && (
          <li>
            {`Discipline : ${formatPart(meta.pct_projets_classes / 100)} des projets ont un panel ERC ; `}
            les autres ne comptent que pour « Toutes disciplines ».
          </li>
        )}
        <li>{`Peu fiable : moins de ${meta.seuil_fiabilite} projets.`}</li>
      </ul>
    </Accordion>
  );
}
