const EU_ASSO_COUNTRIES_ISO3 = [
  "ALB",
  "ARM",
  "AUT",
  "BEL",
  "BIH",
  "BGR",
  "HRV",
  "CYP",
  "CZE",
  "DNK",
  "EST",
  "FIN",
  "FRA",
  "FRO",
  "DEU",
  "GBR",
  "GEO",
  "GRC",
  "HUN",
  "IRL",
  "ISL",
  "ISR",
  "ITA",
  "LVA",
  "LTU",
  "LUX",
  "MDA",
  "MKD",
  "MLT",
  "MNE",
  "NLD",
  "NOR",
  "POL",
  "PRT",
  "ROU",
  "SRB",
  "SVK",
  "SVN",
  "TUN",
  "TUR",
  "ESP",
  "SWE",
  "UKR",
  "XKX",
];

function getEuropeanUnionCountriesIso3() {
  return EU_ASSO_COUNTRIES_ISO3;
}

function isAnEuropeanUnionCountry(country_code) {
  return EU_ASSO_COUNTRIES_ISO3.includes(country_code);
}

export { getEuropeanUnionCountriesIso3, isAnEuropeanUnionCountry };
