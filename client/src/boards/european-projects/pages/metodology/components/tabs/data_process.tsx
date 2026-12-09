import { Title, Text } from "@dataesr/dsfr-plus";

export default function Data_process() {
  return (
    <>
      <Text>
        Les données eCorda font l'objet de plusieurs traitements avant analyse : application de filtres de sélection, création de variables et adaptation des nomenclatures aux besoins du MESRE.
      </Text>

      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4">
        Les projets évalués et lauréats
      </Title>
      <div>
        <ul>
          <li>
            <strong>Sélection des propositions (projets évalués)</strong>
            <br />
            Sont exclues les propositions dont la variable <code>stageExitStatus</code> vaut INELIGIBLE, INADMISSIBLE, WITHDRAWN ou DUPLICATE, ainsi que celles sans valeur renseignée. Ces modalités couvrent l'ensemble des PCRI et ne sont pas
            nécessairement présentes dans Horizon Europe.
            <br />
            Sont conservées les propositions MAIN, RESERVE, NO_MONEY et REJECTED. Toutes les propositions qui accèdent à la phase de négociation, quelle que soit leur évaluation, sont conservées et identifiables avec la variable{" "}
            <code>in_project</code> = True.
          </li>
          <li>
            <strong>Sélection des projets lauréats</strong>
            <br />
            Sont exclus les projets dont la variable <code>projectStatus</code> vaut REJECTED. Sont conservés les projets SIGNED, UNDER_PREPARATION, CLOSED, TERMINATED et SUSPENDED.
          </li>
          <li>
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
          <li>
            <strong>Année d'appel à projets</strong>
            <br />
            De 2021 à 2024, l'année d'appel correspond à l'année de publication du programme de travail. Elle est extraite des 4 caractères numériques de la variable <code>callId</code> (par exemple HORIZON-WIDERA-<strong>2022</strong>
            -TALENTS-04).
            <br />
            Depuis 2025, l'année indiquée dans le <code>callId</code> correspond à la date de clôture de l'appel. L'année du programme de travail est alors récupérée par API sur le portail EU Funding & Tenders, à partir du libellé du{" "}
            <code>callTitle</code>.
          </li>
          <li>
            <strong>Panels</strong>
            <br />
            Seuls les panels des programmes ERC et MSCA sont conservés. Les panels ERC pouvant évoluer d'un programme de travail à l'autre, le programme de travail ERC (PDF) de chaque année est téléchargé et son annexe est analysée afin
            d'en extraire la nomenclature à jour.
          </li>
          <li>
            <strong>Instruments de financement (actions)</strong>
            <br />
            Aucun retraitement spécifique n'est effectué à ce stade.
          </li>
        </ul>
      </div>
      <br />

      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4">
        L'architecture du programme
      </Title>
      <Text>
        Seule la division principale à laquelle les topics sont rattachés est prise en compte (variable <code>isPrincipal</code> = True). La structure du programme a été adaptée aux besoins du MESRE selon la hiérarchie suivante :
      </Text>
      <div>
        <ul>
          <li>
            <strong>Pilier</strong> (<code>pilier_code</code>) et <strong>programme</strong> (<code>programme_code</code>)
            <br />
            Issus de la table topicLbDivisions : le pilier correspond au niveau 2 (<code>lvl2Code</code>, par exemple HORIZON.2 - Global Challenges and European Industrial Competitiveness) et le programme au niveau 3 (
            <code>lvl3Code</code>, par exemple HORIZON.2.4 - Digital, Industry and Space). Deux programmes sont ajoutés par le MESRE dans le pilier 2 : les Missions (HORIZON.2.MISS) et le New European Bauhaus (HORIZON.2.NEB).
          </li>
          <li>
            <strong>Thématique</strong> (<code>thema_code</code>)
            <br />
            Elle distingue au sein d'un programme les grands ensembles de topics (clusters et leurs sous-ensembles, partenariats public-privé, missions, instruments EIC...). Elle est repérée par une chaîne de caractères distinctive du{" "}
            <code>topicCode</code> de la table Topics (par exemple HLTH, CL, MISS, JU).
          </li>
          <li>
            <strong>Destination</strong> (<code>destination_code</code>)
            <br />
            Elle correspond au niveau le plus fin du <code>topicCode</code>, en général la dernière chaîne de caractères significative. Pour le programme Space, un niveau supplémentaire est créé (<code>destination_detail_code</code>).
          </li>
        </ul>
      </div>
      <Text>
        Chaque niveau dispose d'un libellé en français et en anglais. Les topics qui ne peuvent pas être rattachés à une thématique ou à une destination identifiée sont regroupés dans des modalités « autres » (THEMA-OTHER, DESTINATION-OTHER,
        ERC-OTHER, CEM-OTHER...).
      </Text>

      <Title as="h3" look="h6">
        Pilier 1 - Excellence scientifique
      </Title>
      <div>
        <ul>
          <li>
            <strong>ERC</strong> : destinations par type de financement, ERC-2024-<strong>ADG</strong> (STG, COG, ADG, SyG, POC, PERA, SJI, PLUS).
          </li>
          <li>
            <strong>MSCA</strong> : destinations par action, HORIZON-MSCA-2022-<strong>SE</strong>-01-01 (DN, PF, SE, COFUND, CITIZENS).
          </li>
          <li>
            <strong>Infrastructures de recherche</strong> : destinations préfixées par INFRA, HORIZON-INFRA-2023-<strong>EOSC</strong> devient INFRAEOSC (INFRADEV, INFRASERV, INFRATECH, INFRANET, INFRAEOSC), ainsi que GEANT.
          </li>
        </ul>
      </div>

      <Title as="h3" look="h6">
        Pilier 2 - Problématiques mondiales et compétitivité industrielle européenne
      </Title>
      <div>
        <ul>
          <li>
            <strong>Clusters</strong>
            <br />
            Pour le programme Health (HORIZON.2.1), la thématique est repérée par HLTH (HORIZON-<strong>HLTH</strong>-2022-DISEASE-07-01) ; pour les autres programmes, par CL (HORIZON-<strong>CL</strong>6-2022-CIRCBIO). La destination
            correspond à la destination du programme de travail, numérotée (HORIZON-CL6-2022-<strong>CIRCBIO</strong> devient Destination 3-CIRCBIO).
            <br />
            Les clusters 4 et 5 sont déclinés en sous-thématiques :
            <ul style={{ listStyle: "circle", paddingLeft: "1.2rem" }}>
              <li>Cluster 4 - Industry : TWIN, MAT-PROD / MATERIALS, RESILIENCE,</li>
              <li>Cluster 4 - Digital : DATA, DIGITAL, HUMAN,</li>
              <li>Cluster 5 - Climate : D1,</li>
              <li>Cluster 5 - Energy : D2 à D4,</li>
              <li>Cluster 5 - Mobility : D5 et D6.</li>
            </ul>
          </li>
          <li>
            <strong>Space</strong>
            <br />
            Le programme spatial constitue une thématique à part entière du programme Digital, Industry and Space. Il regroupe les topics SPACE du cluster 4 (HORIZON-CL4-2025-02-<strong>SPACE</strong>-45) et les topics de l'EUSPA
            (HORIZON-<strong>EUSPA</strong>-2023-SPACE-01-45). Il est décliné en deux destinations et un niveau de détail :
            <ul style={{ listStyle: "circle", paddingLeft: "1.2rem" }}>
              <li>Upstream : général (UP-GEN), surveillance de l'espace (UP-SSA),</li>
              <li>Downstream : observation de la Terre - Copernicus (DOWN-EO), navigation par satellite - Galileo / GNSS (DOWN-GNSS), sécurité et gestion de crise (DOWN-SAFETY).</li>
            </ul>
          </li>
          <li>
            <strong>Partenariats public-privé (JU-JTI)</strong>
            <br />
            Les JU et JTI sont repérés dans le <code>topicCode</code> (HORIZON-<strong>JTI</strong>-CLEANH2-2022) et regroupés sous le libellé commun « Public-private partnerships ». Ils restent rattachés au programme dont ils relèvent
            et la destination correspond au partenariat :
            <ul style={{ listStyle: "circle", paddingLeft: "1.2rem" }}>
              <li>Health : IHI, EDCTP3,</li>
              <li>Digital, Industry and Space : CHIPS, EUROHPC, SNS,</li>
              <li>Climate, Energy and Mobility : CLEAN-AVIATION, CLEANH2, EU-RAIL, SESAR,</li>
              <li>Food, Bioeconomy... : CBE.</li>
            </ul>
          </li>
          <li>
            <strong>Autres thématiques des clusters</strong>
            <br />
            Les appels transversaux (CID, RAISE) sont regroupés dans la thématique TRANSVERSE. Les quelques topics Euratom présents dans les données du programme Climate, Energy and Mobility sont regroupés dans la thématique EURATOM-RESEARCH ; ils ne représentent pas le programme Euratom, qui n'est pas intégré aux données eCorda pour Horizon Europe.
          </li>
          <li>
            <strong>Missions</strong>
            <br />
            La thématique est repérée par MISS (HORIZON-<strong>MISS</strong>-2021-CIT) et correspond à la mission : CANCER, CIT, CLIMA, OCEAN, SOIL et NEB. Les valeurs CANCER et UNCAN sont regroupées sous CANCER.
          </li>
          <li>
            <strong>New European Bauhaus</strong>
            <br />
            Les topics de la facilité NEB (HORIZON-<strong>NEB</strong>-2025-01-REGEN-04) sont regroupés dans un programme dédié, décliné en thématiques : REGEN, BUSINESS, PARTICIPATION et SOIL-JOINT (appel conjoint avec la mission Soil).
            Les topics NEB lancés dans le cadre des missions (HORIZON-MISS-2024-<strong>NEB</strong>-01-01) restent rattachés au programme Missions.
          </li>
        </ul>
      </div>

      <Title as="h3" look="h6">
        Pilier 3 - Europe plus innovante
      </Title>
      <div>
        <ul>
          <li>
            <strong>EIC</strong> : la thématique correspond à l'instrument (PATHFINDER, TRANSITION, ACCELERATOR) et la destination distingue les appels ouverts (OPEN) des appels thématiques (CHALLENGES) : HORIZON-EIC-2022-
            <strong>PATHFINDER</strong>
            <strong>CHALLENGES</strong>-01-05. Les prix sont regroupés dans la thématique PRIZE (EPWI, EUIPA, EUSIC, ICAPITAL, HUMANITARIAN).
          </li>
          <li>
            <strong>EIE</strong> : CONNECT, INNOVSMES et SCALEUP (HORIZON-EIE-2024-<strong>CONNECT</strong>).
          </li>
          <li>
            <strong>EIT</strong> : une thématique par communauté de la connaissance et de l'innovation (KIC), HORIZON-EIT-2023-25-KIC-EIT<strong>URBANMOBILITY</strong> devient KIC-URBANMOBILITY (CC, CLIMATE, DIGITAL, FOOD, HEALTH,
            INNOENERGY, MANUFACTURING, RAWMATERIALS, URBANMOBILITY, WATER).
          </li>
        </ul>
      </div>

      <Title as="h3" look="h6">
        Pilier 4 - Élargir la participation et renforcer l'espace européen de la recherche
      </Title>
      <div>
        <ul>
          <li>
            <strong>Widening</strong> : ACCESS, TALENTS, WIDENING et COST (HORIZON-WIDERA-2022-<strong>TALENTS</strong>).
          </li>
          <li>
            <strong>ERA</strong> : ERA et les prix (GENDER, IMPACT).
          </li>
          <li>Les quelques topics Euratom présents dans les données des deux programmes sont regroupés dans la thématique EURATOM-WIDERA.</li>
        </ul>
      </div>
      <br />
      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4">
        Les partenariats européens
      </Title>
      <Text>
        Les partenariats sont caractérisés par un indicateur de présence (<code>euro_partnerships_flag</code>), un type (<code>euro_partnerships_type</code> : co-programmed, JU-JTI, co-funded...) et un nom (<code>euro_ps_name</code> :
        Chips, EOSC...).
      </Text>
      <div>
        <ul>
          <li>
            <strong>JU-JTI et EIT</strong>
            <br />
            Les JU-JTI sont identifiés lors de la construction des thématiques du pilier 2 ; l'EIT est un programme du pilier 3.
          </li>
          <li>
            <strong>Co-programmed et co-funded</strong>
            <br />
            Les partenariats co-programmed des clusters 4 et 5, ainsi que les partenariats co-funded des actions COFUND, sont identifiés par recherche de mots-clés prédéfinis dans les libellés des topics (par exemple « Photonics », « 2ZERO
            », « Built4People » pour les co-programmed ; « brain health », « personalised medicine » pour les co-funded). INFRAEOSC, rattaché au programme INFRA, est également intégré aux co-programmed.
          </li>
        </ul>
      </div>
      <br />

      {/* ------------------------------------------------------------------ */}
      <Title as="h2" look="h4">
        Les candidats et les participants
      </Title>
      <Text>
        Une <strong>participation</strong> est identifiée par la combinaison du numéro de projet et du numéro d'ordre. Dans les projets lauréats, elle peut regrouper plusieurs participants, distingués par leur PIC et leur type de
        participation (<code>partnerType</code>) : le plus souvent un bénéficiaire et un tiers (third-party). Les tables APPLICANTS et PARTICIPANTS ont été fusionnées pour faciliter les traitements.
      </Text>
      <div>
        <ul>
          <li>
            <strong>Sélection des candidats</strong>
            <br />
            Sont retenus tous les candidats dont le projet figure parmi les propositions sélectionnées, sans autre filtre. Lorsque des projets et leurs participants ne disposent pas de données au stade de la proposition, celles-ci sont
            reprises depuis la table PARTICIPANTS.
            <br />
            Pour disposer d'un modèle commun, la variable <code>partnerType</code> est créée dans la table APPLICANTS à partir de la variable <code>role</code>, qui est ensuite limitée aux modalités coordinator et applicant (ainsi que PI
            et CO-PI pour les actions ERC).
          </li>
          <li>
            <strong>Sélection des participants</strong>
            <br />
            Sont retenus tous les participants rattachés à un projet lauréat, à l'exclusion de ceux dont la variable <code>partnerRemovalStatus</code> vaut TERMINATED ou NOT_ACCEDED. Ce filtre écarte notamment les participants de type
            UTRO (Universal takeover : transfert des droits et obligations à un nouveau bénéficiaire).
          </li>
          <li>
            <strong>Financements</strong>
            <br />
            Le financement demandé correspond à la variable <code>requestedGrant</code>, le financement obtenu à la variable <code>netEuContribution</code>. Pour les participations regroupant plusieurs participants, la variable{" "}
            <code>euContribution</code> agrège les montants au niveau du bénéficiaire.
            <br />
            Pour les actions ERC et EIC Accelerator, la variable <code>funding_project</code> agrège au niveau du PI le financement perçu par le PI et par ses partenaires, tandis que <code>funding_by_entity</code> conserve la ventilation
            par participant.
          </li>
          <li>
            <strong>Rôle ERC</strong>
            <br />
            La variable <code>erc_role</code> identifie les Principal Investigators (PI). Dans les projets Synergy (SyG), dont le consortium compte un coordinateur et deux à trois participants de type host, tous ont le statut PI dans{" "}
            <code>erc_role</code>, et le coordinateur a le rôle CO-PI dans la variable <code>role</code>.
          </li>
          <li>
            <strong>Coordinations</strong>
            <br />
            Les coordinateurs sont identifiés par la modalité coordinator de la variable <code>role</code>. La variable booléenne <code>flag_coordination</code> indique si la coordination est comptabilisée ; elle ne l'est pas pour les
            projets à bénéficiaire unique (MSCA Postdoctoral Fellowships, ERC, EIC Accelerator) ni pour les projets portés par COST.
          </li>
          <li>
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