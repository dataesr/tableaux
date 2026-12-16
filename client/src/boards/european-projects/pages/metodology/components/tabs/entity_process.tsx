import { Title, Text } from "@dataesr/dsfr-plus"

export default function Entity_process() {
  return (
    <>
      <Text>Dans les données eCorda, chaque participant est identifié par un PIC (Participant Identification Code). Le MESRE complète cette information afin de suivre les entités dans le temps, de les qualifier et de les localiser.</Text>

      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Le référentiel des PIC
      </Title>
      <Text>
        Le référentiel legalEntities répertorie les PIC et les informations qui leur sont associées. La variable <code>generalState</code> renseigne l'état du PIC, et non celui du participant : DECLARED, VALIDATED, SUSPENDED, SLEEPING, BLOCKED ou
        DEPRECATED. Pour les PIC ne disposant que d'une seule entrée dans legalEntities, les informations associées sont conservées même lorsque le statut du PIC n'est pas valide.
      </Text>

      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Une entité, plusieurs PIC
      </Title>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>Problématique</strong>
            <br />
            Une même entité peut être enregistrée sous plusieurs PIC : sur les périodes H2020 et Horizon Europe, projets évalués et lauréats confondus, une vingtaine de PIC peuvent ainsi être liés au CNRS. Si l'information est en grande partie
            homogénéisée au niveau du PIC dans les projets lauréats, le problème persiste dans les projets évalués. Il rend difficile le suivi des participants d'un programme-cadre à l'autre.
          </li>
          <li className="fr-mb-2w">
            <strong>Solution retenue</strong>
            <br />
            Chaque entité, quel que soit le nombre de PIC qu'elle détient, est rattachée à un identifiant unique issu d'un référentiel utilisé par le MESRE (SIRENE, ROR, référentiel interne). Cette mise en correspondance porte sur l'ensemble des
            entités, tous pays confondus.
          </li>
          <li className="fr-mb-2w">
            <strong>Mise en œuvre</strong>
            <ul style={{ listStyle: "circle", paddingLeft: "1.2rem" }}>
              <li>
                pour les entités françaises : nettoyage et normalisation des numéros de TVA et d'immatriculation (<code>vat</code>, <code>legalRegNumber</code>),
              </li>
              <li>pour les autres pays : extraction des identifiants depuis la table legalEntitiesLinks,</li>
              <li>contrôle et validation des identifiants,</li>
              <li>
                constitution d'une table de référence regroupant l'ensemble des PIC ayant déposé au moins une proposition, tous pays confondus, avec leurs différents identifiants (plus de 500 000 lignes). Cette table est mise à jour et corrigée
                régulièrement.
              </li>
            </ul>
            Les dénominations et les catégorisations des entités sont issues des référentiels associés aux identifiants.
          </li>
          <li className="fr-mb-2w">
            <strong>Limites</strong>
            <br />
            Le processus d'identification n'est pas exhaustif. Un participant peut ne pas être rattaché à une entrée de référentiel lorsque :
            <ul style={{ listStyle: "circle", paddingLeft: "1.2rem" }}>
              <li>pour les acteurs français, les données disponibles dans eCorda sont insuffisantes pour établir son identité avec certitude,</li>
              <li>aucun appariement n'a pu être établi avec une entrée de référentiel,</li>
              <li>il s'agit d'un acteur étranger peu présent : en raison du volume, seuls les acteurs étrangers les plus fréquents dans les projets lauréats sont identifiés à ce stade.</li>
            </ul>
          </li>
        </ul>
      </div>

      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Les structures de recherche françaises
      </Title>
      <Text>Pour analyser la participation française au plus près des acteurs, le MESRE identifie les structures de recherche impliquées dans les projets portés par une institution académique. Ce travail est en cours. Il vise à :</Text>
      <div className="fr-mb-3w">
        <ul>
          <li>prendre en compte la spécificité de la recherche universitaire française en identifiant les structures les plus proches de l'activité de recherche,</li>
          <li>qualifier et catégoriser l'ensemble des participants,</li>
          <li>localiser les activités de recherche à un niveau géographique fin, en limitant les effets de siège.</li>
        </ul>
      </div>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>Contribution des organismes de recherche</strong>
            <br />
            Le processus repose d'abord sur la collaboration des organismes de recherche (CEA, CNRS, INRAE, Inria, ONERA). Chacun attribue à ses participations un identifiant propre ou un numéro RNSR (Répertoire national des structures de recherche)
            et ajoute si nécessaire une information géographique permettant d'atténuer les effets de siège.
          </li>
          <li className="fr-mb-2w">
            <strong>Appariement semi-automatisé</strong>
            <br />
            Le département Ingénierie et science des données complète l'identification par des méthodes semi-automatisées, notamment l'appariement de chaînes de caractères avec des annuaires et référentiels institutionnels :
            <ul style={{ listStyle: "circle", paddingLeft: "1.2rem" }}>
              <li>Paysage, référentiel institutionnel du MESRE,</li>
              <li>
                <a href="https://public.opendatasoft.com/explore/dataset/sirene_v3/table/" target="_blank" rel="noopener noreferrer">
                  SIRENE
                </a>
                ,
              </li>
              <li>
                <a href="https://appliweb.dgri.education.fr/rnsr/" target="_blank" rel="noopener noreferrer">
                  RNSR
                </a>{" "}
                et ses{" "}
                <a href="https://data.enseignementsup-recherche.gouv.fr/pages/explorer/?q=%22repertoire%20national%22" target="_blank" rel="noopener noreferrer">
                  jeux de données open data
                </a>
                ,
              </li>
              <li>
                la{" "}
                <a href="https://data.enseignementsup-recherche.gouv.fr/pages/explorer/?q=%22%C3%A9tablissements%20d%27enseignement%20superieur%22" target="_blank" rel="noopener noreferrer">
                  plateforme open data du ministère
                </a>{" "}
                pour les établissements,
              </li>
              <li>
                le{" "}
                <a href="https://www.journal-officiel.gouv.fr/associations/recherche/" target="_blank" rel="noopener noreferrer">
                  RNA
                </a>{" "}
                (Répertoire national des associations),
              </li>
              <li>
                <a href="https://ror.org/facts/" target="_blank" rel="noopener noreferrer">
                  ROR
                </a>{" "}
                pour les acteurs étrangers.
              </li>
            </ul>
          </li>
        </ul>
      </div>
      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        La localisation
      </Title>
      <Text>
        Ce travail est en cours. Afin de géolocaliser l'ensemble des entités, y compris hors Union européenne, chaque couple code postal et ville est géocodé, par pays, à un niveau plus ou moins fin à l'aide des identifiants GeoNames. Pour la France,
        la localisation est affinée lors de l'identification des structures de recherche décrite ci-dessus.
      </Text>
      <Text>
        Les entités européennes et internationales ne sont pas rattachées à un pays mais à une zone spécifique (voir l'onglet <em>Périmètre et indicateurs</em>).
      </Text>
    </>
  )
}