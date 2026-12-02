import { Accordion } from "@dataesr/dsfr-plus";

import type { BrevetsMeta } from "../../../../../api/brevets.ts";

export default function MethodeBrevets({ meta }: { meta: BrevetsMeta }) {
  const controles = Object.entries(meta.controles)
    .filter(([, value]) => typeof value === "number" || typeof value === "string")
    .map(([cle, valeur]) => `${cle.replaceAll("_", " ")} : ${valeur}`);

  return (
    <Accordion className="fr-mt-4w" title="Méthode et contrôles · brevets" titleAs="h3">
      <ul>
        {meta.methode.map((texte) => <li key={texte}>{texte}</li>)}
      </ul>
      <p>
        Les seuils de fiabilité sont de {meta.seuils.familles} familles pour les indicateurs science–brevet
        et de {meta.seuils.dois} DOI pour le NOAI. Les années provisoires sont les {meta.annees_provisoires.length}
        {" "}années les plus récentes ; elles sont signalées dans les graphiques.
      </p>
      {controles.length > 0 && (
        <>
          <h4 className="fr-h6">Contrôles de couverture</h4>
          <ul>{controles.map((controle) => <li key={controle}>{controle}</li>)}</ul>
        </>
      )}
    </Accordion>
  );
}
