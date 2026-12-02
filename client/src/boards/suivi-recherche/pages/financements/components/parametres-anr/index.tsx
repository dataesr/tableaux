import { Accordion, Fieldset, Radio } from "@dataesr/dsfr-plus";
import { useId } from "react";

import type { AnrMeta } from "../../../../api/anr.ts";
import { useSetParams } from "../../../../hooks/use-selection";
import { getComposanteLibelle, TOUTES_COMPOSANTES } from "../../anr.ts";

type ParametresAnrProps = {
  composante: string | null;
  meta: AnrMeta;
};

// Filtre facultatif sur une composante du plan d'action de l'ANR (paramètre `composante`) ; par défaut, tous les projets.
// Replié : sa valeur reste lisible dans le titre. Chaque choix dit ce qu'il contient (description d'athena) : le PRCE et
// le PRCI font partie de l'appel générique.
export default function ParametresAnr({ composante, meta }: ParametresAnrProps) {
  const setParams = useSetParams();
  const idPrefix = useId();

  return (
    <Accordion className="fr-mb-3w" title={`Paramètres de calcul · ${getComposanteLibelle(meta, composante)}`} titleAs="h3">
      <Fieldset hint="Composantes du plan d'action de l'ANR." legend="Composante">
        <Radio
          checked={composante === null}
          hint={`Tous les appels de l'ANR, ${meta.annees[0]}-${meta.annees[meta.annees.length - 1]}.`}
          id={`${idPrefix}-toutes`}
          label={TOUTES_COMPOSANTES}
          name={`${idPrefix}-composante`}
          onChange={() => setParams({ composante: null })}
        />
        {meta.composantes.map(({ annee_max: fin, annee_min: debut, code, description, libelle }) => (
          <Radio
            checked={composante === code}
            hint={`${description} Appels ${debut}-${fin}.`}
            id={`${idPrefix}-${code}`}
            key={code}
            label={libelle}
            name={`${idPrefix}-composante`}
            onChange={() => setParams({ composante: code })}
          />
        ))}
      </Fieldset>
    </Accordion>
  );
}
