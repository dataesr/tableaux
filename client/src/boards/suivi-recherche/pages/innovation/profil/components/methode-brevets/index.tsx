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
        Le seuil de fiabilité est de {meta.seuils.familles} familles.{" "}
        {meta.annees_provisoires.length
          ? `Années provisoires dans la période publiée : ${meta.annees_provisoires.join(", ")}.`
          : "Aucune année de la période publiée n’est provisoire selon la source."}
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
