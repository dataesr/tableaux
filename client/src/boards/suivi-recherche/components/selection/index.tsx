import { Container, SegmentedControl, SegmentedElement, Select, SelectOption, Toggle } from "@dataesr/dsfr-plus";
import { useEffect, useId, useMemo, useState } from "react";

import { useBiblioDisciplines, useBiblioEntites, useBiblioMeta } from "../../api";
import type { Entite } from "../../api";
import { useInnovationEntites, useInnovationMeta, useInnovationProfil } from "../../api/innovation.ts";
import { useSelection } from "../../hooks/use-selection";

import "./styles.scss";

function optionLabel(entite: Entite) {
  return [entite.nom, entite.sigle && `(${entite.sigle})`, entite.ville && `· ${entite.ville}`].filter(Boolean).join(" ");
}

function isOtherSector(libelle: string) {
  return ["autre", "autres"].includes(libelle.trim().toLocaleLowerCase("fr"));
}

type SelectionBarProps = {
  // La page propose la vue « avec ses établissements composantes » (`include_components`)
  composantes?: boolean;
  innovation?: boolean;
  pays?: boolean;
};

// Sélection commune aux pages : périmètre d'analyse, période, discipline (paramètres d'URL, voir use-selection).
// `pays` : la vue compare des pays ; le choix d'établissement, sans effet, est remplacé par une mention fixe.
export default function SelectionBar({ composantes = false, innovation = false, pays = false }: SelectionBarProps) {
  const meta = useBiblioMeta();
  const disciplines = useBiblioDisciplines();
  const entites = useBiblioEntites();
  const innovationMeta = useInnovationMeta(innovation);
  const innovationEntites = useInnovationEntites(innovation);
  const annees = innovation ? innovationMeta.data?.annees : meta.data?.annees;
  const entitesActives = innovation ? innovationEntites.data : entites.data;
  const { etablissement, selection, setParams } = useSelection(
    annees ? { annees } : undefined,
    entitesActives,
    { pays },
  );
  const innovationProfil = useInnovationProfil(innovation ? selection : null);
  // « Un établissement » choisi sans établissement encore saisi : état local, rien dans l'URL (ror_id absent = France)
  const [choixEtablissement, setChoixEtablissement] = useState(false);
  const niveau = etablissement || choixEtablissement ? "etablissement" : "national";
  const datalistId = useId();
  const inputId = useId();
  const composantesHintId = useId();

  const etablissements = useMemo(
    () => (entitesActives ?? []).filter((entite) => entite.entite_type === "etablissement"),
    [entitesActives],
  );
  const [saisie, setSaisie] = useState("");
  useEffect(() => setSaisie(etablissement ? optionLabel(etablissement) : ""), [etablissement]);

  const domaines = useMemo(
    () => [...new Map((disciplines.data ?? []).map((d) => [d.domaine_code, d.domaine_nom])).entries()],
    [disciplines.data],
  );
  const secteurs = (innovationProfil.data?.secteurs_disponibles ?? [])
    .filter(({ libelle }) => !isOtherSector(libelle));
  const secteurSelectionne = innovationProfil.data?.secteur;
  useEffect(() => {
    if (innovation && selection?.secteur && secteurSelectionne && isOtherSector(secteurSelectionne.libelle)) {
      setParams({ secteur: null });
    }
  }, [innovation, secteurSelectionne, selection?.secteur, setParams]);
  const secteursAvecSelection = selection?.secteur
    && secteurSelectionne
    && !isOtherSector(secteurSelectionne.libelle)
    && !secteurs.some(({ code }) => code === selection.secteur)
    ? [...secteurs, secteurSelectionne]
    : secteurs;

  if (!annees || !entitesActives || (!innovation && !disciplines.data)) return null;

  // Vue avec composantes : proposée pour un établissement choisi qui a des établissements composantes
  const composantesEtablissement = composantes && !pays && niveau === "etablissement" ? etablissement?.composantes ?? [] : [];

  // Le champ natif propose les établissements ; seul un libellé exact de la liste vaut sélection
  const onSaisie = (value: string) => {
    setSaisie(value);
    const match = etablissements.find((entite) => optionLabel(entite) === value);
    if (match) setParams({ ror_id: match.entite_id });
  };

  // Bornes par défaut de la période : jamais écrites dans l'URL
  const premiere = Math.min(...annees);
  const derniere = Math.max(...annees);

  const disciplineKey = selection?.disciplineCode
    ? `discipline:${selection.disciplineCode}`
    : selection?.domaineCode ? `domaine:${selection.domaineCode}` : "toutes";

  return (
    <div className={`sr-selection fr-background-alt--grey fr-py-3v${innovation ? " sr-selection--innovation" : ""}`}>
      <Container>
        <div className="sr-selection__grid">
          {pays ? (
            <div className="sr-selection__fixe">
              <p className="fr-label">Périmètre d'analyse</p>
              <p className="fr-mb-0">
                <strong>Pays</strong>
                <span className="fr-text-mention--grey">{" · France mise en avant ; le choix d'établissement ne s'applique pas ici"}</span>
              </p>
            </div>
          ) : (
            <>
              <SegmentedControl className="fr-segmented--sm" label="Périmètre d'analyse" name="sr-niveau">
                <SegmentedElement
                  checked={niveau === "national"}
                  label="France"
                  onClick={() => {
                    setChoixEtablissement(false);
                    setParams({ ror_id: null });
                  }}
                  value="national"
                />
                <SegmentedElement
                  checked={niveau === "etablissement"}
                  label="Un établissement"
                  onClick={() => setChoixEtablissement(true)}
                  value="etablissement"
                />
              </SegmentedControl>
              {/* Toujours présent (désactivé au niveau national) : les champs suivants ne bougent pas */}
              <div className="fr-input-group">
                <label className="fr-label" htmlFor={inputId}>Établissement</label>
                <input
                  autoComplete="off"
                  className="fr-input"
                  disabled={niveau !== "etablissement"}
                  id={inputId}
                  list={datalistId}
                  onChange={(event) => onSaisie(event.target.value)}
                  placeholder={niveau === "etablissement" ? `Nom, sigle ou ville (${etablissements.length} établissements)` : "Choisir « Un établissement »"}
                  type="search"
                  value={niveau === "etablissement" ? saisie : ""}
                />
                <datalist id={datalistId}>
                  {etablissements.map((entite) => <option key={entite.entite_id} value={optionLabel(entite)} />)}
                </datalist>
              </div>
            </>
          )}
          <Select
            label="De"
            onChange={(key) => setParams({ year_min: Number(key) === premiere ? null : String(key) })}
            value={selection ? String(selection.anneeDebut) : undefined}
          >
            {[...annees].sort((a, b) => b - a).map((annee) => <SelectOption key={String(annee)}>{String(annee)}</SelectOption>)}
          </Select>
          <Select
            label="À"
            onChange={(key) => setParams({ year_max: Number(key) === derniere ? null : String(key) })}
            value={selection ? String(selection.anneeFin) : undefined}
          >
            {[...annees].sort((a, b) => b - a).map((annee) => <SelectOption key={String(annee)}>{String(annee)}</SelectOption>)}
          </Select>
          {!innovation && (
            <Select
              label="Discipline (panels ERC)"
              onChange={(key) => {
                const [type, code] = String(key).split(":");
                setParams({ domaine: type === "domaine" ? code : null, discipline: type === "discipline" ? code : null });
              }}
              value={disciplineKey}
            >
              {[
                <SelectOption key="toutes">Toutes disciplines</SelectOption>,
                ...domaines.map(([code, nom]) => <SelectOption key={`domaine:${code}`}>{`${nom} (${code})`}</SelectOption>),
                ...(disciplines.data ?? []).map((d) => (
                  <SelectOption key={`discipline:${d.discipline_code}`}>{`${d.discipline_code} · ${d.discipline_nom}`}</SelectOption>
                )),
              ]}
            </Select>
          )}
          {innovation && (
            <Select
              label="Secteur d’activité"
              onChange={(key) => setParams({ secteur: String(key) === "tous" ? null : String(key) })}
              value={selection?.secteur ?? "tous"}
            >
              {[
                <SelectOption key="tous">Tous secteurs</SelectOption>,
                ...secteursAvecSelection.map(({ code, libelle }) => (
                  <SelectOption key={code}>{libelle}</SelectOption>
                )),
              ]}
            </Select>
          )}
        </div>
        {composantesEtablissement.length > 0 && (
          <div className="fr-mt-2w">
            {/* Aide rendue ici et reliée par aria-describedby : celle du Toggle de dsfr-plus n'est pas reliée au champ */}
            <Toggle
              aria-describedby={composantesHintId}
              checked={selection?.avecComposantes ?? false}
              label="Avec ses établissements composantes"
              onChange={(event) => setParams({ include_components: event.target.checked ? "true" : null })}
            />
            <p className="fr-hint-text fr-mt-1v fr-mb-0" id={composantesHintId}>
              {`Vision consolidée, comme dans Financements par AAP : ${composantesEtablissement.map(({ nom }) => nom).join(", ")}.`}
            </p>
          </div>
        )}
      </Container>
    </div>
  );
}
