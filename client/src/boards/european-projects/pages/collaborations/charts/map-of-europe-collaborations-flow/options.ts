import type HighchartsInstance from "highcharts/es-modules/masters/highcharts.src.js";

import topology from "../../../../../../assets/world.topo.json";
import dataCountries from "../../../../../../assets/countriesCentroids.json";
import { getCountryNameWithArticle } from "../../../../utils/country-mapping";
import i18n from "./i18n.json";

export default function Options({
  countryCode,
  dataMap,
  nbToShow,
  currentLang,
}) {
  // Nom du pays affiché sur la carte, sans article ("La France" → "France")
  const getCountryLabel = (country) =>
    currentLang === "fr"
      ? getCountryNameWithArticle(country.iso3, "fr", country.name_en).replace(
          /^(La |Le |Les |L')/,
          "",
        )
      : country.name_en;

  // Extract unique country codes from flow data
  const countriesWithData = new Set<string>();
  if (Array.isArray(dataMap)) {
    dataMap.slice(0, nbToShow).forEach((flow) => {
      if (flow.from) countriesWithData.add(flow.from);
      if (flow.to) countriesWithData.add(flow.to);
    });
  }

  // Filter countries to only show those with data
  const filteredCountries = dataCountries.filter((country) =>
    countriesWithData.has(country.iso3),
  );

  // Get center coordinates for the selected country or default to France
  let mapCenter: [number, number] = [2, 46];
  if (countryCode) {
    const selectedCountry = dataCountries.find(
      (country) => country.iso3.toLowerCase() === countryCode.toLowerCase(),
    );
    if (selectedCountry) {
      mapCenter = [selectedCountry.lon, selectedCountry.lat];
    }
  }

  const mapOptions: HighchartsInstance.Options = {
    chart: {
      map: topology,
      borderWidth: 1,
      plotBackgroundColor: "#eef3f7",
      borderColor: "var(--border-default-grey)",
    },

    xAxis: {
      visible: false,
    },
    yAxis: {
      visible: false,
    },
    mapView: {
      zoom: 4.5,
      center: mapCenter,
      padding: 30, // marge en px autour des pays
    },
    legend: {
      enabled: true,
      layout: "horizontal",
      align: "center",
      verticalAlign: "bottom",
      itemStyle: {
        color: "var(--text-title-grey)",
      },
    },
    mapNavigation: {
      enabled: true,
    },
    accessibility: {
      point: {
        valueDescriptionFormat: "{xDescription}.",
      },
    },
    plotOptions: {
      mappoint: {
        enableMouseTracking: false,
      },
    },
    series: [
      {
        type: "map",
        name: "Basemap",
        showInLegend: false,
        nullColor: "#ffffff", // terres
        borderColor: "#cecece", // frontières
        states: {
          inactive: {
            enabled: false,
          },
        },
      },
      {
        type: "mappoint",
        id: "europe",
        name: i18n["legend-countries"][currentLang],
        color: "var(--collaboration-color)",
        marker: {
          symbol: "diamond",
          radius: 4,
        },
        dataLabels: {
          format: "{point.name}",
          color: "#161616",
        },
        data: filteredCountries.map((country) => ({
          id: country.iso3,
          lat: country.lat,
          lon: country.lon,
          name: getCountryLabel(country),
        })),
      },
      {
        type: "flowmap",
        name: i18n["legend-flows"][currentLang],
        showInLegend: false,
        minWidth: 1,
        maxWidth: 6,
        markerEnd: {
          enabled: false,
          width: "50%",
          height: "50%",
        },
        fillOpacity: 0.5,
        color: "var(--successful-project)",
        fillColor: "var(--successful-project)",
        tooltip: {
          headerFormat: "",
          pointFormat: i18n["tooltip-flows"][currentLang],
        },
        data: dataMap.slice(0, nbToShow),
      },
    ],
  };

  // Add a dummy series for legend display of flowmap color
  mapOptions.series = [
    ...(mapOptions.series || []),
    {
      type: "scatter",
      name: i18n["legend-flows"][currentLang],
      data: [],
      color: "var(--successful-project)",
      showInLegend: true,
    },
  ];

  return mapOptions;
}
