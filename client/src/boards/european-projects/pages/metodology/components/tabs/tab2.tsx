import { Title, Text } from "@dataesr/dsfr-plus";

export default function Tab2() {
  return (<>

      <Title as="h2" look="h4">
        Entités européennes et internationales
      </Title>
      <Text>
        Le repérage des entités européennes et internationales permet de proposer deux visions de la participation des acteurs au programme-cadre : une vision proche de celle de la Commission européenne, qui les conserve dans le calcul des
        indicateurs, ou une vision plus nationale, qui les exclut.
        <br />
        Ces entités sont repérées manuellement. La liste n’est pas exhaustive et peut évoluer en fonction des échanges entre les services.
      </Text>


     <div>
        Les entités européennes et internationales comprennent :
        <ul style={{ listStyle: "inherit", paddingLeft: "1.2rem" }}>
          <li>les organisations internationales et intergouvernementales (CERN, ESA, EMBL, ESO, OCDE…)</li>
          <li>les institutions et agences de l'Union européenne, y compris le Centre commun de recherche (JRC)</li>
          <li>les réseaux et associations européens : communautés de la connaissance et de l'innovation de l'EIT, GÉANT, association COST</li>
        </ul>
        La liste complète des entités identifiées est disponible ci-dessous
        <br />
        ...
        {/* TODO: list of entities */}
      </div>
  
  
  
  
  
  
  
  
  
  
  
  


  
  </>
  );
}
