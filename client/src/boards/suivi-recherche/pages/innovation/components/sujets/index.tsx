import { Badge, Notice, SelectableTag, TagGroup, Title } from "@dataesr/dsfr-plus";
import { Fragment, useId } from "react";
import type { ReactNode } from "react";

import { SUJETS, useSujets } from "../../sujets.ts";
import type { Sujet, SujetId } from "../../sujets.ts";
import "./styles.scss";

export type ContenuSujet = { bloc: ReactNode } | { enPreparation: true };

function BlocSujet({ children, sujet }: { children: ReactNode; sujet: Sujet }) {
  const titreId = useId();
  return (
    <section aria-labelledby={titreId}>
      <div className="sr-bloc-sujet__titre fr-mb-1w">
        <Title as="h2" className="fr-mb-0" id={titreId} look="h4">{sujet.label}</Title>
        <Badge color={sujet.couleur} noIcon size="sm">{sujet.nature}</Badge>
      </div>
      <p className="fr-text--sm fr-text-mention--grey fr-mb-3w">{sujet.description}</p>
      {children}
    </section>
  );
}

function ChoixSujets({ sujets }: { sujets: Sujet[] }) {
  const { affiches, basculer, estAffiche } = useSujets(sujets.map(({ id }) => id));
  const labelId = useId();
  return (
    <div aria-labelledby={labelId} className="fr-mb-2w" role="group">
      <p className="fr-text--sm fr-mb-1w" id={labelId}>Sujets affichés</p>
      <TagGroup>
        {sujets.map(({ id, label }) => {
          const seul = affiches.length === 1 && estAffiche(id);
          return (
            <SelectableTag disabled={seul} key={id} onClick={() => basculer(id)} selected={estAffiche(id)}>
              {label}
            </SelectableTag>
          );
        })}
      </TagGroup>
    </div>
  );
}

export default function Sujets({ contenus }: { contenus: Partial<Record<SujetId, ContenuSujet>> }) {
  const sujets = SUJETS.filter(({ id }) => id in contenus);
  const { affiches } = useSujets(sujets.map(({ id }) => id));
  const visibles = sujets.filter(({ id }) => affiches.includes(id));

  return (
    <>
      {sujets.length > 1 && <ChoixSujets sujets={sujets} />}
      {visibles.map((sujet, index) => {
        const contenu = contenus[sujet.id] as ContenuSujet;
        return (
          <Fragment key={sujet.id}>
            <hr className={`fr-hr ${index === 0 ? "fr-mt-2w" : "fr-mt-6w"} fr-pb-4w`} />
            {"enPreparation" in contenu ? (
              <BlocSujet sujet={sujet}>
                <Notice closeMode="disallow" type="info">
                  {`${sujet.label} : en préparation, les indicateurs seront ajoutés prochainement.`}
                </Notice>
              </BlocSujet>
            ) : (
              <BlocSujet sujet={sujet}>{contenu.bloc}</BlocSujet>
            )}
          </Fragment>
        );
      })}
    </>
  );
}
