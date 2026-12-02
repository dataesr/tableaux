import { keepPreviousData, useQuery } from "@tanstack/react-query";

const { VITE_APP_SERVER_URL } = import.meta.env;

const BASE_URL = `${VITE_APP_SERVER_URL}/suivi-recherche/bibliometrie`;

// Entité des indicateurs au niveau national (sans ror_id)
export const ENTITE_NATIONALE = "FR";

export type Perimetre = "toutes_revues_openalex" | "revues_sjr";

export type Indicateur = "poids" | "influence" | "prestige";

// Source d'un graphique, construite par le serveur (sources.js) : lien null pour un jeu non public
export type SourceDonnees = { date: string | null; libelle: string; url: string | null };

export type BiblioMeta = {
  annees: number[];
  annees_influence_provisoire: number[];
  nomenclature_disciplinaire: string;
  date_calcul: string;
  methode: string[];
  nb_revues_tete: number;
  pays_compares: string[];
  perimetres: Perimetre[];
  revues_multidisciplinaires: string[];
  snapshot_openalex: { source: string; date: string };
  sources: SourceDonnees[];
};

export type BiblioDiscipline = {
  discipline_code: string;
  discipline_nom: string;
  domaine_code: string;
  domaine_nom: string;
};

export type Entite = {
  categorie?: string;
  // Établissements composantes d'un établissement qui en a (présents dans `entites`) : vue « avec ses établissements
  // composantes » des financements et de l'innovation (`include_components`)
  composantes?: { entite_id: string; nom: string }[];
  entite_id: string;
  entite_type: "monde" | "pays" | "etablissement";
  nom: string;
  ordre_selecteur?: number | null;
  recherche: string;
  sigle?: string;
  ville?: string;
};

export type Ratio = {
  denominateur: number;
  numerateur: number;
  valeur: number | null;
};

export type Indicateurs = {
  influence: Ratio;
  influence_provisoire: boolean;
  poids: Ratio;
  prestige: Ratio;
};

export type Evolution = (Indicateurs & { annee_publication: number })[];

export type Ruban = {
  // `fiable` : renvoyé par les routes dont les ratios peuvent reposer sur de petits effectifs (taux de succès ERC)
  annees: { rang: number; ratio: (Ratio & { fiable?: boolean }) | null }[];
  // Bornes [bas, haut] de chaque point, dans l'ordre de `geometrie.abscisses`
  data: [number, number][];
  entite_id: string;
  nom: string;
};

export type Etiquette = {
  entite_id: string;
  nom: string;
  valeur: number;
  y: number;
};

// Rubans d'un indicateur : noms en début et en fin de période, un ruban par pays
export type Rubans = { etiquettes: { debut: Etiquette[]; fin: Etiquette[] }; series: Ruban[] };

// Rubans déjà classés et positionnés par le serveur, pour chaque indicateur
export type Comparaison<I extends string = Indicateur> = {
  annees: number[];
  annees_provisoires: number[];
  // Abscisses [x, indice de l'année dans `annees`], communes à tous les rubans
  geometrie: { abscisses: [number, number][]; demi_colonne: number; hauteur: number };
  indicateurs: Record<I, Rubans>;
  pays: { entite_id: string; nom: string }[];
};

// Spécialisation disciplinaire des pays : indice = part de la discipline chez le pays ÷ part dans le monde
export type SpecialisationIndice = {
  // null quand la part mondiale est nulle
  indice: number | null;
  // Articles du pays dans la discipline / articles du pays, toutes disciplines
  part: Ratio;
};

export type SpecialisationCellule = SpecialisationIndice & {
  discipline_code: string;
  // Faux sous le seuil d'articles du pays dans la discipline
  fiable: boolean;
  // Indices de départ et d'arrivée, et leur variation en % (null sans indice de départ) ; null si la période fait un an
  evolution: { arrivee: SpecialisationIndice; depart: SpecialisationIndice; fiable: boolean; valeur: number | null } | null;
};

export type SpecialisationVue = "niveau" | "evolution";

export type Specialisation = {
  // Colonnes, dans l'ordre d'affichage ; part_monde : articles mondiaux de la discipline / articles mondiaux
  disciplines: (BiblioDiscipline & { part_monde: Ratio; part_monde_evolution: { arrivee: Ratio; depart: Ratio } | null })[];
  // Bornes des échelles de couleurs ; évolution : rapport indice d'arrivée / indice de départ
  echelles: Record<SpecialisationVue, { max: number; min: number }>;
  // Groupes de pays au profil proche, dans l'ordre d'affichage (numéro 1 : celui de la France) ;
  // disciplines : les plus sur-représentées dans les articles du groupe
  groupes: { disciplines: string[]; numero: number; pays: string[] }[];
  nb_articles_monde: number;
  // Années de publication [début, fin] de la réponse
  periode: [number, number];
  // Périodes de départ et d'arrivée de l'évolution ; null si la période fait un an
  periodes: { arrivee: [number, number]; depart: [number, number] } | null;
  // Lignes : regroupées par similarité de profil, France en tête puis les pays les plus proches ;
  // cellules dans l'ordre des disciplines
  pays: {
    cellules: SpecialisationCellule[];
    // Disciplines de plus forte spécialisation et de plus forte progression, parmi les cellules fiables
    discipline_max: string | null;
    discipline_max_evolution: string | null;
    entite_id: string;
    groupe: number;
    nb_articles: number;
    nom: string;
  }[];
  seuil_fiabilite: number;
};

export type PositionnementPoint = BiblioDiscipline & {
  dynamique: number | null;
  nb_articles: number;
  niveau: Ratio;
  niveau_depart: Ratio;
};

export type QuadrantKey = "hd" | "hg" | "bd" | "bg";

// Champs communs à tout point d'une matrice niveau × dynamique, calculés par le serveur
export type MatricePoint = {
  dynamique: number | null;
  fiable: boolean;
  niveau: Ratio;
  niveau_depart: Ratio;
  quadrant: QuadrantKey;
  // Point peu fiable hors du cadre (calculé sur les points fiables), posé sur le bord haut ou bas ; null dans le cadre
  hors_cadre: "haut" | "bas" | null;
  // Au-dessus (true) ou en dessous (false) du repère international ; null sans repère
  international: boolean | null;
  // Aire de la bulle : articles (bibliométrie), lauréats (financements)
  taille: number;
};

// Ligne qui coupe les quadrants : valeur, libellé affiché sur la ligne et origine de la valeur,
// soit le point qui porte une médiane (`point`, sa clé), soit un ratio (`ratio`, part de l'entité toutes disciplines)
export type MatriceReference = { libelle: string; point?: string | null; ratio?: Ratio; valeur: number | null };

// Seconde ligne horizontale, qui ne coupe pas les quadrants : repère international. `base` : ce à quoi les points se
// comparent (France dans le monde, ensemble de l'ERC), avec ses ratios de départ et d'arrivée
export type MatriceRepere = {
  au_dessus: string;
  base: { arrivee: Ratio; depart: Ratio; dynamique: number; libelle: string };
  en_dessous: string;
  libelle: string;
  nb_au_dessus: number;
  nb_en_dessous: number;
  valeur: number;
};

// Matrice niveau × dynamique : points représentables seulement, triés par nombre d'articles décroissant (ordre de tracé)
export type Matrice<P, I extends string = Indicateur> = {
  bornes: { x: [number | null, number | null]; y: [number, number] };
  // Clés des points non représentés (part nulle ou évolution non calculable)
  exclus: string[];
  indicateur: I;
  periodes: { depart: [number, number]; arrivee: [number, number] };
  points: (P & MatricePoint)[];
  provisoire: boolean;
  // Clés des points de chaque quadrant, de la plus forte à la plus faible part
  quadrants: Record<QuadrantKey, string[]>;
  references: { dynamique: MatriceReference; international: MatriceRepere | null; niveau: MatriceReference };
  seuil_fiabilite: number;
  tailles: number[];
};

// Un point par discipline de l'entité ; références : part de l'entité toutes disciplines, part mondiale stable
export type Positionnement = Matrice<PositionnementPoint>;

export type EtablissementPoint = {
  // Financements, avec `include_components` : établissement compté avec ses établissements composantes
  avec_composantes?: boolean;
  categorie: string;
  entite_id: string;
  // Établissement sélectionné, mis en avant
  focus: boolean;
  nom: string;
  sigle: string | null;
};

export type GroupeEtablissements = { code: string; libelle: string; nb: number };

// Un point par établissement du groupe ; références : médianes du groupe ; repère : part mondiale stable
export type PositionnementEtablissements = Matrice<EtablissementPoint> & {
  groupe: string;
  // Groupe de l'établissement sélectionné (null pour la France)
  groupe_selection: string | null;
  groupes: GroupeEtablissements[];
};

// Sélection commune aux onglets (bibliométrie, financements, innovation)
export type Selection = {
  anneeDebut: number;
  anneeFin: number;
  // Financements et innovation : établissement compté avec ses établissements composantes (`include_components=true`)
  avecComposantes?: boolean;
  disciplineCode?: string;
  domaineCode?: string;
  entiteId: string;
  secteur?: string;
};

// Options de calcul propres à la bibliométrie
export type BiblioOptions = {
  inclureMultidisciplinaires: boolean;
  perimetre: Perimetre;
};

// Une réponse en erreur fait passer la requête en état d'erreur, avec son statut
export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }
  return response.json();
}

// Noms des paramètres : plugins/tableaux/reference/url-parameters.md (mêmes noms que l'URL de la page ; ror_id absent = France)
function toSearchParams(selection: Selection, options: BiblioOptions, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({
    inclure_multidisciplinaires: String(options.inclureMultidisciplinaires),
    perimetre: options.perimetre,
    year_max: String(selection.anneeFin),
    year_min: String(selection.anneeDebut),
    ...extra,
  });
  if (selection.entiteId !== ENTITE_NATIONALE) params.set("ror_id", selection.entiteId);
  if (selection.disciplineCode) params.set("discipline", selection.disciplineCode);
  if (selection.domaineCode) params.set("domaine", selection.domaineCode);
  return params;
}

function filtersKey(selection: Selection, options: BiblioOptions) {
  return [
    selection.entiteId,
    selection.anneeDebut,
    selection.anneeFin,
    selection.disciplineCode ?? null,
    selection.domaineCode ?? null,
    options.perimetre,
    options.inclureMultidisciplinaires,
  ];
}

export const useBiblioMeta = () =>
  useQuery({
    queryKey: ["suivi-recherche", "bibliometrie", "meta"],
    queryFn: () => fetchJson<BiblioMeta>(`${BASE_URL}/meta`),
  });

export const useBiblioDisciplines = () =>
  useQuery({
    queryKey: ["suivi-recherche", "bibliometrie", "disciplines"],
    queryFn: () => fetchJson<BiblioDiscipline[]>(`${BASE_URL}/disciplines`),
  });

export const useBiblioEntites = () =>
  useQuery({
    queryKey: ["suivi-recherche", "bibliometrie", "entites"],
    queryFn: () => fetchJson<Entite[]>(`${BASE_URL}/entites`),
  });

// Revue de tête comptée dans le prestige de la sélection, avec les disciplines où elle compte comme revue disciplinaire
export type RevueTete = {
  disciplines: { code: string; nom: string }[];
  multidisciplinaire: boolean;
  sjr: number | null;
  sjr_id: string | number;
  titre: string;
};

// La liste ne dépend que des disciplines sélectionnées et de l'option multidisciplinaire (ni entité, ni période, ni périmètre)
export const useBiblioRevuesTete = (selection: Selection, options: BiblioOptions) => {
  const params = new URLSearchParams({ inclure_multidisciplinaires: String(options.inclureMultidisciplinaires) });
  if (selection.disciplineCode) params.set("discipline", selection.disciplineCode);
  if (selection.domaineCode) params.set("domaine", selection.domaineCode);
  return useQuery({
    queryKey: [
      "suivi-recherche", "bibliometrie", "revues-tete",
      selection.disciplineCode ?? null, selection.domaineCode ?? null, options.inclureMultidisciplinaires,
    ],
    queryFn: () => fetchJson<RevueTete[]>(`${BASE_URL}/revues-tete?${params}`),
    placeholderData: keepPreviousData,
  });
};

export const useBiblioIndicateurs = (selection: Selection, options: BiblioOptions) =>
  useQuery({
    queryKey: ["suivi-recherche", "bibliometrie", "indicateurs", ...filtersKey(selection, options)],
    queryFn: () => fetchJson<Indicateurs & { nb_articles: number }>(`${BASE_URL}/indicateurs?${toSearchParams(selection, options)}`),
    placeholderData: keepPreviousData,
  });

export const useBiblioEvolution = (selection: Selection, options: BiblioOptions) =>
  useQuery({
    queryKey: ["suivi-recherche", "bibliometrie", "evolution", ...filtersKey(selection, options)],
    queryFn: () => fetchJson<Evolution>(`${BASE_URL}/evolution?${toSearchParams(selection, options)}`),
    placeholderData: keepPreviousData,
  });

// La comparaison porte sur les pays : l'entité sélectionnée n'entre pas dans la clé.
// Les trois indicateurs sont dans la même réponse : en changer ne relance pas de requête.
export const useBiblioComparaison = (selection: Selection, options: BiblioOptions) =>
  useQuery({
    queryKey: ["suivi-recherche", "bibliometrie", "comparaison", ...filtersKey({ ...selection, entiteId: "" }, options)],
    queryFn: () => fetchJson<Comparaison>(`${BASE_URL}/comparaison-internationale?${toSearchParams(selection, options)}`),
    placeholderData: keepPreviousData,
  });

// Pays × disciplines, en nombre d'articles : ni l'entité, ni la discipline, ni l'option du prestige n'entrent dans la clé
export const useBiblioSpecialisation = (selection: Selection, options: BiblioOptions) => {
  const parametres = { ...selection, entiteId: ENTITE_NATIONALE, disciplineCode: undefined, domaineCode: undefined };
  return useQuery({
    queryKey: ["suivi-recherche", "bibliometrie", "specialisation", selection.anneeDebut, selection.anneeFin, options.perimetre],
    queryFn: () => fetchJson<Specialisation>(`${BASE_URL}/specialisation?${toSearchParams(parametres, options)}`),
    placeholderData: keepPreviousData,
  });
};

// Les points sont les disciplines : la discipline sélectionnée n'entre pas dans la clé
export const useBiblioPositionnement = (selection: Selection, options: BiblioOptions, indicateur: Indicateur) =>
  useQuery({
    queryKey: [
      "suivi-recherche", "bibliometrie", "positionnement", indicateur,
      ...filtersKey({ ...selection, disciplineCode: undefined, domaineCode: undefined }, options),
    ],
    queryFn: () => fetchJson<Positionnement>(
      `${BASE_URL}/positionnement?${toSearchParams({ ...selection, disciplineCode: undefined, domaineCode: undefined }, options, { indicateur })}`,
    ),
    placeholderData: keepPreviousData,
  });

// Les points sont les établissements d'un groupe : la discipline sélectionnée s'applique.
// Sans groupe, le serveur choisit celui de l'établissement sélectionné (ou les universités).
export const useBiblioPositionnementEtablissements = (
  selection: Selection,
  options: BiblioOptions,
  indicateur: Indicateur,
  groupe?: string,
) =>
  useQuery({
    queryKey: ["suivi-recherche", "bibliometrie", "positionnement-etablissements", indicateur, groupe ?? null, ...filtersKey(selection, options)],
    queryFn: () => fetchJson<PositionnementEtablissements>(
      `${BASE_URL}/positionnement-etablissements?${toSearchParams(selection, options, { indicateur, ...(groupe && { groupe }) })}`,
    ),
    placeholderData: keepPreviousData,
  });
