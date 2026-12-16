import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Accordion, AccordionGroup, Text, Title } from "@dataesr/dsfr-plus";

const { VITE_APP_SERVER_URL } = import.meta.env;

type Lang = "fr" | "en";

type TopicRow = {
  pilier_code: string;
  pilier_name_fr: string;
  pilier_name_en: string;
  programme_code: string;
  programme_name_fr: string;
  programme_name_en: string;
  thema_sort: string | null;
  thema_code: string;
  thema_name_fr: string;
  thema_name_en: string;
  destination_sort: string | null;
  destination_code: string;
  destination_name_en: string;
  topic_code: string;
  [key: string]: string | null;
};

type Node = { code: string; name: string; sort: string; children: Node[]; topics: string[] };

const labels = {
  fr: {
    intro:
      "L'architecture du programme-cadre est présentée du pilier jusqu'au topic : pilier, programme, thématique, destination et code du topic.",
    loading: "Chargement...",
    error: "Impossible de charger l'architecture du programme.",
    noResult: "Aucun topic disponible.",
  },
  en: {
    intro:
      "The framework programme architecture is shown from pillar to topic: pillar, programme, thematic, destination and topic code.",
    loading: "Loading...",
    error: "Unable to load the programme architecture.",
    noResult: "No topic available.",
  },
};

// Ajoute un enfant s'il n'existe pas déjà
function getChild(parent: Node, code: string, name: string, sort?: string | null) {
  let child = parent.children.find((c) => c.code === code);
  if (!child) {
    child = { code, name, sort: sort ?? "", children: [], topics: [] };
    parent.children.push(child);
  }
  return child;
}

// Libellé dans la langue de l'URL (<niveau>_name_fr / _en), sinon la seule version disponible (ex. destination_name_en)
function getName(row: TopicRow, level: string, lang: Lang) {
  const other = lang === "fr" ? "en" : "fr";
  return row[`${level}_name_${lang}`] || row[`${level}_name_${other}`] || "";
}

// Tri : pilier_code, programme_code, thema_sort, destination_sort (valeurs vides en dernier), puis code ; topics par ordre alphabétique
function sortTree(node: Node) {
  node.children.sort((a, b) => {
    if (a.sort !== b.sort) {
      if (!a.sort) return 1;
      if (!b.sort) return -1;
      return a.sort.localeCompare(b.sort);
    }
    return a.code.localeCompare(b.code);
  });
  node.topics.sort((a, b) => a.localeCompare(b));
  node.children.forEach(sortTree);
}

function buildTree(rows: TopicRow[], lang: Lang) {
  const root: Node = { code: "root", name: "", sort: "", children: [], topics: [] };
  rows.forEach((row) => {
    const pilier = getChild(root, row.pilier_code, getName(row, "pilier", lang), row.pilier_code);
    const programme = getChild(pilier, row.programme_code, getName(row, "programme", lang), row.programme_code);
    const thema = getChild(programme, row.thema_code, getName(row, "thema", lang), row.thema_sort);
    const destination = getChild(thema, row.destination_code, getName(row, "destination", lang), row.destination_sort);
    if (row.topic_code) destination.topics.push(row.topic_code);
  });
  sortTree(root);
  return root.children;
}

const countTopics = (node: Node): number => node.topics.length + node.children.reduce((acc, c) => acc + countTopics(c), 0);

// AccordionGroup ne garde que ses enfants directs de type Accordion : on rend donc Accordion directement (pas de composant intermédiaire)
function renderNode(node: Node, depth: number) {
  const title = (
    <>
      {node.code} - {node.name} ({countTopics(node)})
    </>
  );
  return (
    <Accordion key={node.code} title={title} titleAs={depth === 0 ? "h3" : "h4"}>
      {node.children.length > 0 && (
        <AccordionGroup>
          {node.children.map((child) => renderNode(child, depth + 1))}
        </AccordionGroup>
      )}
      {node.topics.length > 0 && (
        <ul>
          {node.topics.map((topic) => (
            <li key={topic}>
              <code>{topic}</code>
            </li>
          ))}
        </ul>
      )}
    </Accordion>
  );
}

export default function Architecture() {
  const [searchParams] = useSearchParams();
  const currentLang = (searchParams.get("language") === "fr" ? "fr" : "en") as Lang;

  const { data, isLoading, isError } = useQuery({
    queryKey: ["methodology-architecture"],
    queryFn: async () => {
      const response = await fetch(`${VITE_APP_SERVER_URL}/european-projects/methodology/architecture`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = await response.json();
      // la réponse peut arriver enveloppée dans { json: [...] }
      return (Array.isArray(json) ? json : json?.json ?? []) as TopicRow[];
    },
  });

  const tree = data ? buildTree(data, currentLang) : [];

  // Accordéon d'un pilier : programme > thématique > destination > topic_code
  const renderPilier = (pilierCode: string) => {
    if (isLoading) return <Text>{labels[currentLang].loading}</Text>;
    if (isError || !data) return <Text>{labels[currentLang].error}</Text>;
    const pilier = tree.find((p) => p.code === pilierCode);
    if (!pilier || pilier.children.length === 0) return <Text>{labels[currentLang].noResult}</Text>;
    return <AccordionGroup className="fr-mt-3w fr-mb-3w">{pilier.children.map((programme) => renderNode(programme, 0))}</AccordionGroup>;
  };

  return (
    <>
      <Text>{labels[currentLang].intro}</Text>

      <Text>
        Seule la division principale à laquelle les topics sont rattachés est prise en compte (variable <code>isPrincipal</code> = True). La structure du programme a été adaptée aux besoins du MESRE selon la hiérarchie suivante :
      </Text>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>Pilier</strong> (<code>pilier_code</code>) et <strong>programme</strong> (<code>programme_code</code>)
            <br />
            Issus de la table topicLbDivisions : le pilier correspond au niveau 2 (<code>lvl2Code</code>, par exemple HORIZON.2 - Global Challenges and European Industrial Competitiveness) et le programme au niveau 3 (
            <code>lvl3Code</code>, par exemple HORIZON.2.4 - Digital, Industry and Space). Deux programmes sont ajoutés par le MESRE dans le pilier 2 : les Missions (HORIZON.2.MISS) et le New European Bauhaus (HORIZON.2.NEB).
          </li>
          <li className="fr-mb-2w">
            <strong>Thématique</strong> (<code>thema_code</code>)
            <br />
            Elle distingue au sein d'un programme les grands ensembles de topics (clusters et leurs sous-ensembles, partenariats public-privé, missions, instruments EIC...). Elle est repérée par une chaîne de caractères distinctive du{" "}
            <code>topicCode</code> de la table Topics (par exemple HLTH, CL, MISS, JU).
          </li>
          <li className="fr-mb-2w">
            <strong>Destination</strong> (<code>destination_code</code>)
            <br />
            Elle correspond au niveau le plus fin du <code>topicCode</code>, en général la dernière chaîne de caractères significative.
          </li>
        </ul>
      </div>
      <Text>
        Chaque niveau dispose d'un libellé en français et en anglais. Les topics qui ne peuvent pas être rattachés à une thématique ou à une destination identifiée sont regroupés dans des modalités « autres » (THEMA-OTHER, DESTINATION-OTHER,
        ERC-OTHER, CEM-OTHER...).
      </Text>

      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Pilier 1 - Excellence scientifique
      </Title>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>ERC</strong> : destinations par type de financement, ERC-2024-<strong>ADG</strong> (STG, COG, ADG, SyG, POC, PERA, SJI).
          </li>
          <li className="fr-mb-2w">
            <strong>MSCA</strong> : destinations par action, HORIZON-MSCA-2022-<strong>SE</strong>-01-01 (DN, PF, SE, COFUND, CITIZENS).
          </li>
          <li className="fr-mb-2w">
            <strong>Infrastructures de recherche</strong> : destinations préfixées par INFRA, HORIZON-INFRA-2023-<strong>EOSC</strong> devient INFRAEOSC (INFRADEV, INFRASERV, INFRATECH, INFRANET, INFRAEOSC), ainsi que GEANT.
          </li>
        </ul>
      </div>
      {renderPilier("HORIZON.1")}

      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Pilier 2 - Problématiques mondiales et compétitivité industrielle européenne
      </Title>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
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
          <li className="fr-mb-2w">
            <strong>Space</strong>
            <br />
            Le programme spatial constitue une thématique à part entière du programme Digital, Industry and Space. Il regroupe les topics SPACE du cluster 4 (HORIZON-CL4-2025-02-<strong>SPACE</strong>-45) et les topics de l'EUSPA
            (HORIZON-<strong>EUSPA</strong>-2023-SPACE-01-45). Il est décliné en deux destinations : Upstream (Space-UPSTREAM) et Downstream (Space-DOWNSTREAM).
          </li>
          <li className="fr-mb-2w">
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
          <li className="fr-mb-2w">
            <strong>Autres thématiques des clusters</strong>
            <br />
            Les appels transversaux (RAISE) sont regroupés dans la thématique TRANSVERSE.
          </li>
          <li className="fr-mb-2w">
            <strong>Missions</strong>
            <br />
            La thématique est repérée par MISS (HORIZON-<strong>MISS</strong>-2021-CIT) et correspond à la mission : CANCER, CIT, CLIMA, OCEAN, SOIL et NEB. Les valeurs CANCER et UNCAN sont regroupées sous CANCER.
          </li>
          <li className="fr-mb-2w">
            <strong>New European Bauhaus</strong>
            <br />
            Les topics de la facilité NEB (HORIZON-<strong>NEB</strong>-2025-01-REGEN-04) sont regroupés dans un programme dédié, décliné en thématiques : PARTICIPATION, REGEN et BUSINESS.
            Les topics NEB lancés dans le cadre des missions (HORIZON-MISS-2024-<strong>NEB</strong>-01-01) restent rattachés au programme Missions.
          </li>
        </ul>
      </div>
      {renderPilier("HORIZON.2")}

      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Pilier 3 - Europe plus innovante
      </Title>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>EIC</strong> : la thématique correspond à l'instrument (PATHFINDER, TRANSITION, ACCELERATOR) et la destination distingue les appels ouverts (OPEN) des appels thématiques (CHALLENGES) : HORIZON-EIC-2022-
            <strong>PATHFINDER</strong>
            <strong>CHALLENGES</strong>-01-05. Les prix sont regroupés dans la thématique PRIZE (EPWI, EUIPA, EUSIC, ICAPITAL, HUMANITARIAN).
          </li>
          <li className="fr-mb-2w">
            <strong>EIE</strong> : CONNECT, INNOVSMES et SCALEUP (HORIZON-EIE-2024-<strong>CONNECT</strong>).
          </li>
          <li className="fr-mb-2w">
            <strong>EIT</strong> : une thématique par communauté de la connaissance et de l'innovation (KIC), HORIZON-EIT-2023-25-KIC-EIT<strong>URBANMOBILITY</strong> devient KIC-URBANMOBILITY (CC, CLIMATE, DIGITAL, FOOD, HEALTH,
            INNOENERGY, MANUFACTURING, RAWMATERIALS, URBANMOBILITY, WATER).
          </li>
        </ul>
      </div>
      {renderPilier("HORIZON.3")}

      <Title as="h2" look="h4" className="fr-mt-6w fr-mb-2w">
        Pilier 4 - Élargir la participation et renforcer l'espace européen de la recherche
      </Title>
      <div className="fr-mb-3w">
        <ul>
          <li className="fr-mb-2w">
            <strong>Widening</strong> : ACCESS, TALENTS, WIDENING et COST (HORIZON-WIDERA-2022-<strong>TALENTS</strong>).
          </li>
          <li className="fr-mb-2w">
            <strong>ERA</strong> : ERA et les prix (GENDER, IMPACT).
          </li>
          <li>Les quelques topics Euratom présents dans les données des deux programmes sont regroupés dans la thématique EURATOM-WIDERA.</li>
        </ul>
      </div>
      {renderPilier("HORIZON.4")}
    </>
  );
}