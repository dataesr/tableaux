import { Title, Text } from "@dataesr/dsfr-plus";
import { Link, useSearchParams } from "react-router-dom";

export default function Data_process() {
  const [searchParams] = useSearchParams();

  // lien vers l'onglet architecture du menu (on conserve les autres paramètres, dont la langue)
  const architectureParams = new URLSearchParams(searchParams);
  architectureParams.set("section", "architecture");

  return (
    <>
      <Text>
        Les données eCorda font l'objet de plusieurs traitements, par le département Ingénierie et science des données, avant analyse : application de filtres de sélection, création de variables et adaptation des nomenclatures aux besoins du MESRE.
      </Text>

      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Les projets évalués et lauréats
      </Title>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>Sélection des propositions (projets évalués)</strong>
            <br />
            Sont exclues les propositions dont la variable <code>stageExitStatus</code> vaut INELIGIBLE, INADMISSIBLE, WITHDRAWN ou DUPLICATE, ainsi que celles sans valeur renseignée. Ces modalités couvrent l'ensemble des PCRI et ne sont pas
            nécessairement présentes dans Horizon Europe.
            <br />
            Sont conservées les propositions MAIN, RESERVE, NO_MONEY et REJECTED. Toutes les propositions qui accèdent à la phase de négociation, quelle que soit leur évaluation, sont conservées et identifiables avec la variable{" "}
            <code>in_project</code> = True.
          </li>
          <li className="fr-mb-2w">
            <strong>Sélection des projets lauréats</strong>
            <br />
            Sont exclus les projets dont la variable <code>projectStatus</code> vaut REJECTED. Sont conservés les projets SIGNED, UNDER_PREPARATION, CLOSED, TERMINATED et SUSPENDED.
          </li>
          <li className="fr-mb-2w">
            <strong>Stade et statut des projets</strong>
            <br />
            La variable <code>stage</code> distingue les projets évalués (evaluated) des projets lauréats (successful). La variable <code>status_evaluation</code> renseigne le résultat d'évaluation de toutes les propositions, y compris non
            lauréates. La variable <code>status_code</code> renseigne le dernier statut du projet :
            <ul style={{ listStyle: "circle", paddingLeft: "1.2rem" }}>
              <li>
                <em>Projets évalués</em> : MAIN (retenu suite à l'évaluation), RESERVE (liste d'attente), NO_MONEY (budget insuffisant pour être financé), REJECTED (évalué mais rejeté),
              </li>
              <li>
                <em>Projets lauréats</em> : SIGNED (signé et actif), UNDER_PREPARATION (en cours de négociation), SUSPENDED (suspendu), TERMINATED (terminé avant la date de fin), CLOSED (clôturé).
              </li>
            </ul>
          </li>
          <li className="fr-mb-2w">
            <strong>Année d'appel à projets</strong>
            <br />
            De 2021 à 2024, l'année d'appel correspond à l'année de publication du programme de travail. Elle est extraite des 4 caractères numériques de la variable <code>callId</code> (par exemple HORIZON-WIDERA-<strong>2022</strong>
            -TALENTS-04).
            <br />
            Depuis 2025, l'année indiquée dans le <code>callId</code> correspond à la date de clôture de l'appel. L'année du programme de travail est alors récupérée par API sur le portail EU Funding & Tenders, à partir du libellé du{" "}
            <code>callTitle</code>.
          </li>
          <li className="fr-mb-2w">
            <strong>Panels</strong>
            <br />
            Seuls les panels des programmes ERC et MSCA sont conservés. Les panels ERC pouvant évoluer d'un programme de travail à l'autre, le programme de travail ERC (PDF) de chaque année est téléchargé et son annexe est analysée afin
            d'en extraire la nomenclature à jour.
          </li>
          <li className="fr-mb-2w">
            <strong>Instruments de financement (actions)</strong>
            <br />
            Aucun retraitement spécifique n'est effectué à ce stade.
          </li>
        </ul>
      </div>

      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        L'architecture du programme
      </Title>
      <Text>
        La construction des niveaux pilier, programme, thématique et destination, ainsi que l'arborescence complète jusqu'au topic, sont présentées dans l'onglet{" "}
        <Link className="fr-link" to={{ search: architectureParams.toString() }}>
          Architecture du programme
        </Link>
        .
      </Text>
      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Les partenariats européens
      </Title>
      <Text>
        Les partenariats sont caractérisés par un indicateur de présence (<code>euro_partnerships_flag</code>), un type (<code>euro_partnerships_type</code> : co-programmed, JU-JTI, co-funded...) et un nom (<code>euro_ps_name</code> :
        Chips, EOSC...).
      </Text>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>JU-JTI et EIT</strong>
            <br />
            Les JU-JTI sont identifiés lors de la construction des thématiques du pilier 2 ; l'EIT est un programme du pilier 3.
          </li>
          <li className="fr-mb-2w">
            <strong>Co-programmed et co-funded</strong>
            <br />
            Les partenariats co-programmed des clusters 4 et 5, ainsi que les partenariats co-funded des actions COFUND, sont identifiés par recherche de mots-clés prédéfinis dans les libellés des topics (par exemple « Photonics », « 2ZERO
            », « Built4People » pour les co-programmed ; « brain health », « personalised medicine » pour les co-funded). INFRAEOSC, rattaché au programme INFRA, est également intégré aux co-programmed.
          </li>
        </ul>
      </div>

      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Les candidats et les participants
      </Title>
      <Text>
        Une <strong>participation</strong> est identifiée par la combinaison du numéro de projet et du numéro d'ordre. Dans les projets lauréats, elle peut regrouper plusieurs participants, distingués par leur PIC et leur type de
        participation (<code>partnerType</code>) : le plus souvent un bénéficiaire et un tiers (third-party). Les tables APPLICANTS et PARTICIPANTS ont été fusionnées pour faciliter les traitements.
      </Text>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>Sélection des candidats</strong>
            <br />
            Sont retenus tous les candidats dont le projet figure parmi les propositions sélectionnées, sans autre filtre. Lorsque des projets et leurs participants ne disposent pas de données au stade de la proposition, celles-ci sont
            reprises depuis la table PARTICIPANTS.
            <br />
            Pour disposer d'un modèle commun, la variable <code>partnerType</code> est créée dans la table APPLICANTS à partir de la variable <code>role</code>, qui est ensuite limitée aux modalités coordinator et applicant (ainsi que PI
            et CO-PI pour les actions ERC).
          </li>
          <li className="fr-mb-2w">
            <strong>Sélection des participants</strong>
            <br />
            Sont retenus tous les participants rattachés à un projet lauréat, à l'exclusion de ceux dont la variable <code>partnerRemovalStatus</code> vaut TERMINATED ou NOT_ACCEDED. Ce filtre écarte notamment les participants de type
            UTRO (Universal takeover : transfert des droits et obligations à un nouveau bénéficiaire).
          </li>
          <li className="fr-mb-2w">
            <strong>Financements</strong>
            <br />
            Le financement demandé correspond à la variable <code>requestedGrant</code>, le financement obtenu à la variable <code>netEuContribution</code>. Pour les participations regroupant plusieurs participants, la variable{" "}
            <code>euContribution</code> agrège les montants au niveau du bénéficiaire.
            <br />
            Pour les actions ERC et EIC Accelerator, la variable <code>funding_project</code> agrège au niveau du PI le financement perçu par le PI et par ses partenaires, tandis que <code>funding_by_entity</code> conserve la ventilation
            par participant.
          </li>
          <li className="fr-mb-2w">
            <strong>Rôle ERC</strong>
            <br />
            La variable <code>erc_role</code> identifie les Principal Investigators (PI). Dans les projets Synergy (SyG), dont le consortium compte un coordinateur et deux à trois participants de type host, tous ont le statut PI dans{" "}
            <code>erc_role</code>, et le coordinateur a le rôle CO-PI dans la variable <code>role</code>.
          </li>
          <li className="fr-mb-2w">
            <strong>Coordinations</strong>
            <br />
            Les coordinateurs sont identifiés par la modalité coordinator de la variable <code>role</code>. La variable booléenne <code>flag_coordination</code> indique si la coordination est comptabilisée ; elle ne l'est pas pour les
            projets à bénéficiaire unique (MSCA Postdoctoral Fellowships, ERC, EIC Accelerator) ni pour les projets portés par COST.
          </li>
          <li className="fr-mb-2w">
            <strong>Pays</strong>
            <br />
            La variable <code>country_code_source</code> conserve le pays déclaré dans eCorda : selon les cas, les écoles françaises à l'étranger peuvent y être rattachées à leur pays d'implantation ou à la France. La variable{" "}
            <code>country_code</code> rattache les pays et territoires d'outre-mer aux États dont ils dépendent, ainsi que les écoles françaises d'Athènes, Madrid, Rome et du Caire à la France. Le code pays ISO3 est utilisé par défaut.
            <br />
            La variable <code>extra_joint_organization</code> regroupe sous les modalités « zone internationale » et « zone européenne » les organisations internationales et intergouvernementales, les organisations et agences
            européennes, les entreprises et réseaux européens et certaines associations internationales.
          </li>
        </ul>
      </div>
    </>
  );
}