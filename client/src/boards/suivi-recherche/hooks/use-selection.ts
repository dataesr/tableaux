import { useSearchParams } from "react-router-dom";

import { ENTITE_NATIONALE } from "../api";
import type { BiblioMeta, BiblioOptions, Entite, Perimetre, Selection } from "../api";
import type { AnrMeta } from "../api/anr.ts";
import { COMPTAGE_DEFAUT, VIVIER_DEFAUT, VIVIERS } from "../api/erc.ts";
import type { Comptage, ErcMeta, ErcOptions, Vivier } from "../api/erc.ts";

export { ENTITE_NATIONALE };

// Noms et valeurs des paramètres d'URL : plugins/tableaux/reference/url-parameters.md
//   ror_id               établissement (identifiant ROR) ; absent = France
//   include_components   `true` : l'établissement compte avec ses établissements composantes (Financements et Innovation, établissement
//                        qui en a) ; absent = l'établissement seul
//   year_min, year_max   période ; absents = toute la période disponible
//   discipline, domaine  discipline ou domaine ERC ; absents = toutes disciplines
//   perimetre, inclure_multidisciplinaires   paramètres de calcul ; absents = revues SJR, avec multidisciplinaires
//   section              onglet des pages Bibliométrie, Financements et Innovation ; absent = profil
//   type_bourse          types de bourse ERC, séparés par des virgules ; absent = erc_meta.types_bourse_defaut
//   comptage             effectifs ERC en projets ou en porteurs (`projets` | `pi`) ; absent = projets
//   vivier               dénominateur du taux de candidature ERC au vivier (`top10` : chercheurs top 10 %) ; absent = tous les chercheurs actifs
//   composante           composante ANR du plan d'action de l'ANR (anr_meta.composantes) ; absent = tous les projets ANR
//   dispositif           blocs affichés de la page Financements et distinctions (`erc`, `anr`, `prix`), séparés par des virgules ; absent = tous
//   sujet                 blocs affichés de la page Innovation (`brevets`, `startups`), séparés par des virgules ; absent = tous
//   secteur               identifiant d'un secteur BPI ; absent = tous secteurs (innovation)
// Une valeur par défaut n'est jamais écrite dans l'URL ; une valeur inconnue est ignorée.
export function useSetParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  return (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([name, value]) => {
      if (value) next.set(name, value);
      else next.delete(name);
    });
    setSearchParams(next, { replace: true });
  };
}

// La sélection vit dans l'URL : elle suit la navigation entre pages et se partage par lien.
// Les années disponibles viennent des métadonnées de la page active.
// `pays` : vue entre pays (comparaison internationale), l'établissement choisi ne s'applique pas et reste dans l'URL.
export function useSelection(meta?: Pick<BiblioMeta, "annees">, entites?: Entite[], { pays = false }: { pays?: boolean } = {}) {
  const [searchParams] = useSearchParams();
  const setParams = useSetParams();

  const rorId = searchParams.get("ror_id");
  const etablissement = rorId
    ? entites?.find((entite) => entite.entite_type === "etablissement" && entite.entite_id === rorId)
    : undefined;

  if (!meta || !entites) return { etablissement, selection: null, setParams };

  const annees = meta.annees;
  const readYear = (name: string, fallback: number) => {
    const year = Number(searchParams.get(name));
    return annees.includes(year) ? year : fallback;
  };
  const anneeDebut = readYear("year_min", Math.min(...annees));
  const anneeFin = readYear("year_max", Math.max(...annees));

  const selection: Selection = {
    anneeDebut: Math.min(anneeDebut, anneeFin),
    anneeFin: Math.max(anneeDebut, anneeFin),
    // Vue avec composantes : seulement pour un établissement choisi qui a des établissements composantes
    avecComposantes: !pays && Boolean(etablissement?.composantes?.length) && searchParams.get("include_components") === "true",
    disciplineCode: searchParams.get("discipline") ?? undefined,
    domaineCode: searchParams.get("domaine") ?? undefined,
    entiteId: !pays && etablissement ? etablissement.entite_id : ENTITE_NATIONALE,
    secteur: searchParams.get("secteur") ?? undefined,
  };

  return { etablissement, selection, setParams };
}

// Par défaut : revues classées SJR, prestige avec les revues multidisciplinaires
export function useBiblioOptions(meta?: BiblioMeta) {
  const [searchParams] = useSearchParams();
  const perimetre = searchParams.get("perimetre") as Perimetre;

  const options: BiblioOptions = {
    inclureMultidisciplinaires: searchParams.get("inclure_multidisciplinaires") !== "false",
    perimetre: meta?.perimetres.includes(perimetre) ? perimetre : "revues_sjr",
  };
  return options;
}

// Paramètres de calcul ERC.
// Types de bourse : codes connus de erc_meta, dans l'ordre de erc_meta ; aucun ou inconnus = types par défaut.
// Comptage : un mode de erc_meta.modes_comptage ; inconnu = projets. Vivier : actifs ou top10 ; inconnu = actifs.
export function useErcOptions(meta: ErcMeta): ErcOptions {
  const [searchParams] = useSearchParams();
  const demandes = searchParams.get("type_bourse")?.split(",") ?? [];
  const types = meta.types_bourse.map(({ code }) => code).filter((code) => demandes.includes(code));
  const comptage = searchParams.get("comptage") as Comptage;
  const vivier = searchParams.get("vivier") as Vivier;
  return {
    vivier: VIVIERS.includes(vivier) ? vivier : VIVIER_DEFAUT,
    comptage: Object.keys(meta.modes_comptage).includes(comptage) ? comptage : COMPTAGE_DEFAUT,
    types: types.length ? types : meta.types_bourse_defaut,
  };
}

// Composante ANR : un code de anr_meta.composantes ; absente, inconnue ou métadonnées pas encore chargées = null,
// tous les projets ANR (valeur par défaut, jamais écrite dans l'URL)
export function useAnrComposante(meta: AnrMeta | undefined): string | null {
  const [searchParams] = useSearchParams();
  const demandee = searchParams.get("composante");
  return meta?.composantes.find(({ code }) => code === demandee)?.code ?? null;
}
