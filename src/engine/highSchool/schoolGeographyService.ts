import { HighSchoolProgramType, HighSchoolTeam, SchoolCoordinates } from '../../types/basketball';

/**
 * Exact adjacency list of bordering U.S. states (including D.C.).
 * Alaska (AK) and Hawaii (HI) have zero bordering U.S. states.
 */
export const BORDERING_STATES: Record<string, string[]> = {
  AL: ['FL', 'GA', 'MS', 'TN'],
  AK: [],
  AZ: ['CA', 'CO', 'NM', 'NV', 'UT'],
  AR: ['LA', 'MO', 'MS', 'OK', 'TN', 'TX'],
  CA: ['AZ', 'NV', 'OR'],
  CO: ['AZ', 'KS', 'NE', 'NM', 'OK', 'UT', 'WY'],
  CT: ['MA', 'NY', 'RI'],
  DE: ['MD', 'NJ', 'PA'],
  DC: ['MD', 'VA'],
  FL: ['AL', 'GA'],
  GA: ['AL', 'FL', 'NC', 'SC', 'TN'],
  HI: [],
  ID: ['MT', 'NV', 'OR', 'UT', 'WA', 'WY'],
  IL: ['IA', 'IN', 'KY', 'MO', 'WI'],
  IN: ['IL', 'KY', 'MI', 'OH'],
  IA: ['IL', 'MN', 'MO', 'NE', 'SD', 'WI'],
  KS: ['CO', 'MO', 'NE', 'OK'],
  KY: ['IL', 'IN', 'MO', 'OH', 'TN', 'VA', 'WV'],
  LA: ['AR', 'MS', 'TX'],
  ME: ['NH'],
  MD: ['DC', 'DE', 'PA', 'VA', 'WV'],
  MA: ['CT', 'NH', 'NY', 'RI', 'VT'],
  MI: ['IN', 'OH', 'WI'],
  MN: ['IA', 'ND', 'SD', 'WI'],
  MS: ['AL', 'AR', 'LA', 'TN'],
  MO: ['AR', 'IA', 'IL', 'KS', 'KY', 'NE', 'OK', 'TN'],
  MT: ['ID', 'ND', 'SD', 'WY'],
  NE: ['CO', 'IA', 'KS', 'MO', 'SD', 'WY'],
  NV: ['AZ', 'CA', 'ID', 'OR', 'UT'],
  NH: ['MA', 'ME', 'VT'],
  NJ: ['DE', 'NY', 'PA'],
  NM: ['AZ', 'CO', 'OK', 'TX', 'UT'],
  NY: ['CT', 'MA', 'NJ', 'PA', 'VT'],
  NC: ['GA', 'SC', 'TN', 'VA'],
  ND: ['MN', 'MT', 'SD'],
  OH: ['IN', 'KY', 'MI', 'PA', 'WV'],
  OK: ['AR', 'CO', 'KS', 'MO', 'NM', 'TX'],
  OR: ['CA', 'ID', 'NV', 'WA'],
  PA: ['DE', 'MD', 'NJ', 'NY', 'OH', 'WV'],
  RI: ['CT', 'MA'],
  SC: ['GA', 'NC'],
  SD: ['IA', 'MN', 'MT', 'ND', 'NE', 'WY'],
  TN: ['AL', 'AR', 'GA', 'KY', 'MO', 'MS', 'NC', 'VA'],
  TX: ['AR', 'LA', 'NM', 'OK'],
  UT: ['AZ', 'CO', 'ID', 'NM', 'NV', 'WY'],
  VT: ['MA', 'NH', 'NY'],
  VA: ['DC', 'KY', 'MD', 'NC', 'TN', 'WV'],
  WA: ['ID', 'OR'],
  WV: ['KY', 'MD', 'OH', 'PA', 'VA'],
  WI: ['IA', 'IL', 'MI', 'MN'],
  WY: ['CO', 'ID', 'MT', 'NE', 'SD', 'UT'],
};

export const US_STATE_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  AL: { lat: 32.8067, lng: -86.7911 },
  AK: { lat: 61.2181, lng: -149.9003 },
  AZ: { lat: 33.4484, lng: -112.074 },
  AR: { lat: 34.7465, lng: -92.2896 },
  CA: { lat: 34.0522, lng: -118.2437 },
  CO: { lat: 39.7392, lng: -104.9903 },
  CT: { lat: 41.6032, lng: -73.0877 },
  DE: { lat: 39.7447, lng: -75.5484 },
  DC: { lat: 38.9072, lng: -77.0369 },
  FL: { lat: 27.6648, lng: -81.5158 },
  GA: { lat: 33.749, lng: -84.388 },
  HI: { lat: 21.3069, lng: -157.8583 },
  ID: { lat: 43.615, lng: -116.2023 },
  IL: { lat: 41.8781, lng: -87.6298 },
  IN: { lat: 39.7684, lng: -86.1581 },
  IA: { lat: 41.5868, lng: -93.625 },
  KS: { lat: 37.6872, lng: -97.3301 },
  KY: { lat: 38.2527, lng: -85.7585 },
  LA: { lat: 30.4515, lng: -91.1871 },
  ME: { lat: 43.6591, lng: -70.2568 },
  MD: { lat: 38.9784, lng: -76.4922 },
  MA: { lat: 42.3601, lng: -71.0589 },
  MI: { lat: 42.3314, lng: -83.0458 },
  MN: { lat: 44.9778, lng: -93.265 },
  MS: { lat: 32.2988, lng: -90.1848 },
  MO: { lat: 38.627, lng: -90.1994 },
  MT: { lat: 45.677, lng: -111.0429 },
  NE: { lat: 41.2565, lng: -95.9345 },
  NV: { lat: 36.1699, lng: -115.1398 },
  NH: { lat: 43.5831, lng: -71.2123 },
  NJ: { lat: 40.7357, lng: -74.1724 },
  NM: { lat: 35.0844, lng: -106.6504 },
  NY: { lat: 40.7128, lng: -74.006 },
  NC: { lat: 35.2271, lng: -80.8431 },
  ND: { lat: 46.8772, lng: -96.7898 },
  OH: { lat: 40.4173, lng: -82.9071 },
  OK: { lat: 35.4676, lng: -97.5164 },
  OR: { lat: 45.5152, lng: -122.6784 },
  PA: { lat: 39.9526, lng: -75.1652 },
  RI: { lat: 41.7001, lng: -71.4162 },
  SC: { lat: 34.9496, lng: -81.932 },
  SD: { lat: 43.546, lng: -96.7313 },
  TN: { lat: 35.1495, lng: -90.049 },
  TX: { lat: 32.7767, lng: -96.797 },
  UT: { lat: 40.7608, lng: -111.891 },
  VT: { lat: 44.4669, lng: -73.1709 },
  VA: { lat: 38.8943, lng: -77.4311 },
  WA: { lat: 47.6062, lng: -122.3321 },
  WV: { lat: 39.6295, lng: -79.9559 },
  WI: { lat: 43.0389, lng: -87.9065 },
  WY: { lat: 41.14, lng: -104.8202 },
};

/**
 * Verified city centroid coordinates for U.S. high school cities & metro areas.
 * Keyed by `${city.toLowerCase()}|${stateCode}`.
 */
export const US_CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  // California
  'chatsworth|CA': { lat: 34.2572, lng: -118.6009 },
  'studio city|CA': { lat: 34.1422, lng: -118.3965 },
  'sherman oaks|CA': { lat: 34.1508, lng: -118.449 },
  'los angeles|CA': { lat: 34.0453, lng: -118.2886 },
  'encino|CA': { lat: 34.1592, lng: -118.5015 },
  'la canada flintridge|CA': { lat: 34.2068, lng: -118.2001 },
  'west hills|CA': { lat: 34.2032, lng: -118.6448 },
  'mission hills|CA': { lat: 34.2722, lng: -118.4682 },
  'santa ana|CA': { lat: 33.7455, lng: -117.8677 },
  'bellflower|CA': { lat: 33.8817, lng: -118.117 },
  'rancho santa margarita|CA': { lat: 33.6409, lng: -117.6031 },
  'san juan capistrano|CA': { lat: 33.5017, lng: -117.6626 },
  'orange|CA': { lat: 33.7879, lng: -117.8531 },
  'anaheim|CA': { lat: 33.8366, lng: -117.9143 },
  'eastvale|CA': { lat: 33.9525, lng: -117.5642 },
  'napa|CA': { lat: 38.2975, lng: -122.2869 },
  'san francisco|CA': { lat: 37.7266, lng: -122.4522 },
  'richmond|CA': { lat: 37.9685, lng: -122.3372 },
  'san diego|CA': { lat: 32.7157, lng: -117.1611 },
  'oakland|CA': { lat: 37.8044, lng: -122.2712 },
  // Texas
  'duncanville|TX': { lat: 32.6518, lng: -96.9083 },
  'desoto|TX': { lat: 32.5896, lng: -96.857 },
  'cedar hill|TX': { lat: 32.5885, lng: -96.9561 },
  'waxahachie|TX': { lat: 32.3865, lng: -96.8483 },
  'lancaster|TX': { lat: 32.5921, lng: -96.7561 },
  'dallas|TX': { lat: 32.7767, lng: -96.797 },
  'mesquite|TX': { lat: 32.7668, lng: -96.5992 },
  'fort worth|TX': { lat: 32.6335, lng: -97.3725 },
  'irving|TX': { lat: 32.814, lng: -96.9489 },
  'plano|TX': { lat: 33.0198, lng: -96.6989 },
  'allen|TX': { lat: 33.1032, lng: -96.6706 },
  'little elm|TX': { lat: 33.1626, lng: -96.9375 },
  'frisco|TX': { lat: 33.1507, lng: -96.8236 },
  'houston|TX': { lat: 29.7604, lng: -95.3698 },
  'san antonio|TX': { lat: 29.4241, lng: -98.4936 },
  'austin|TX': { lat: 30.2672, lng: -97.7431 },
  // Florida
  'montverde|FL': { lat: 28.6003, lng: -81.6737 },
  'miami|FL': { lat: 25.7365, lng: -80.3408 },
  'bradenton|FL': { lat: 27.4414, lng: -82.6168 },
  'fort lauderdale|FL': { lat: 26.1859, lng: -80.1659 },
  'weston|FL': { lat: 26.1004, lng: -80.3998 },
  'riviera beach|FL': { lat: 26.7753, lng: -80.0581 },
  'orlando|FL': { lat: 28.4812, lng: -81.4106 },
  'jacksonville|FL': { lat: 30.3322, lng: -81.6557 },
  'tampa|FL': { lat: 27.9506, lng: -82.4572 },
  // Virginia / MD / DC (WCAC & Prep)
  'chantilly|VA': { lat: 38.8943, lng: -77.4311 },
  'fairfax|VA': { lat: 38.8462, lng: -77.3064 },
  'arlington|VA': { lat: 38.8951, lng: -77.1436 },
  'alexandria|VA': { lat: 38.8048, lng: -77.0469 },
  'mouth of wilson|VA': { lat: 36.5882, lng: -81.3218 },
  'richmond|VA': { lat: 37.5407, lng: -77.436 },
  'washington|DC': { lat: 38.9035, lng: -77.0112 },
  'hyattsville|MD': { lat: 38.9559, lng: -76.9455 },
  'forestville|MD': { lat: 38.8451, lng: -76.875 },
  'olney|MD': { lat: 39.1532, lng: -77.0669 },
  'leonardtown|MD': { lat: 38.291, lng: -76.6347 },
  'springfield|VA': { lat: 38.7893, lng: -77.1872 },
  'baltimore|MD': { lat: 39.2904, lng: -76.6122 },
  'hagerstown|MD': { lat: 39.6418, lng: -77.72 },
  // New York & New Jersey
  'brookville|NY': { lat: 40.814, lng: -73.5682 },
  'white plains|NY': { lat: 41.034, lng: -73.7629 },
  'middle village|NY': { lat: 40.7176, lng: -73.8782 },
  'bronx|NY': { lat: 40.8448, lng: -73.8648 },
  'new rochelle|NY': { lat: 40.9115, lng: -73.7824 },
  'hicksville|NY': { lat: 40.7684, lng: -73.5251 },
  'camden|NJ': { lat: 39.9259, lng: -75.1196 },
  'newark|NJ': { lat: 40.7357, lng: -74.1724 },
  'roselle|NJ': { lat: 40.6523, lng: -74.2624 },
  'oradell|NJ': { lat: 40.9551, lng: -74.031 },
  'belmar|NJ': { lat: 40.1784, lng: -74.0218 },
  'gladstone|NJ': { lat: 40.7204, lng: -74.6666 },
  // New England (NH, MA, CT, RI, ME, VT)
  'wolfeboro|NH': { lat: 43.5831, lng: -71.2123 },
  'manchester|NH': { lat: 42.9956, lng: -71.4548 },
  'braintree|MA': { lat: 42.2079, lng: -71.0014 },
  'worcester|MA': { lat: 42.2626, lng: -71.8023 },
  'boston|MA': { lat: 42.3505, lng: -71.0765 },
  'ashburnham|MA': { lat: 42.6362, lng: -71.912 },
  'oakdale|CT': { lat: 41.482, lng: -72.1892 },
  'hartford|CT': { lat: 41.7658, lng: -72.6734 },
  'new haven|CT': { lat: 41.3083, lng: -72.9279 },
  'warwick|RI': { lat: 41.7001, lng: -71.4162 },
  'providence|RI': { lat: 41.824, lng: -71.4128 },
  'portland|ME': { lat: 43.6591, lng: -70.2568 },
  'bangor|ME': { lat: 44.8016, lng: -68.7712 },
  'south burlington|VT': { lat: 44.4669, lng: -73.1709 },
  'burlington|VT': { lat: 44.4759, lng: -73.2121 },
  // Pennsylvania & Delaware
  'philadelphia|PA': { lat: 39.9526, lng: -75.1652 },
  'harrisburg|PA': { lat: 40.2732, lng: -76.8867 },
  'drexel hill|PA': { lat: 39.9468, lng: -75.2916 },
  'pittsburgh|PA': { lat: 40.4406, lng: -79.9959 },
  'hockessin|DE': { lat: 39.7865, lng: -75.6966 },
  'wilmington|DE': { lat: 39.7447, lng: -75.5484 },
  // Indiana (Metro + Rural PLAC District!)
  'la porte|IN': { lat: 41.6106, lng: -86.7225 },
  'indianapolis|IN': { lat: 39.7684, lng: -86.1581 },
  'fortville|IN': { lat: 39.9345, lng: -85.8472 },
  'crown point|IN': { lat: 41.417, lng: -87.3653 },
  'fishers|IN': { lat: 39.9568, lng: -86.0134 },
  'french lick|IN': { lat: 38.5492, lng: -86.6203 },
  'paoli|IN': { lat: 38.5562, lng: -86.4683 },
  'orleans|IN': { lat: 38.662, lng: -86.4536 },
  'campbellsburg|IN': { lat: 38.6512, lng: -86.2597 },
  'mitchell|IN': { lat: 38.7328, lng: -86.4733 },
  'marengo|IN': { lat: 38.3698, lng: -86.3436 },
  'leopold|IN': { lat: 38.1037, lng: -86.5836 },
  'montgomery|IN': { lat: 38.6645, lng: -87.0439 },
  // Illinois
  'chicago|IL': { lat: 41.808, lng: -87.62 },
  'lisle|IL': { lat: 41.8011, lng: -88.0748 },
  'peoria|IL': { lat: 40.6936, lng: -89.589 },
  'evanston|IL': { lat: 42.0451, lng: -87.6877 },
  // Ohio
  'geneva|OH': { lat: 41.8051, lng: -80.9481 },
  'akron|OH': { lat: 41.0814, lng: -81.519 },
  'cincinnati|OH': { lat: 39.1031, lng: -84.512 },
  'cleveland heights|OH': { lat: 41.52, lng: -81.5562 },
  'cleveland|OH': { lat: 41.4993, lng: -81.6944 },
  'garfield heights|OH': { lat: 41.417, lng: -81.6057 },
  'columbus|OH': { lat: 39.9612, lng: -82.9988 },
  // Wisconsin, Minnesota, Michigan, Missouri, Iowa, Kansas, Nebraska
  'milwaukee|WI': { lat: 43.0389, lng: -87.9065 },
  'pewaukee|WI': { lat: 43.0806, lng: -88.2618 },
  'hartland|WI': { lat: 43.1056, lng: -88.3423 },
  'de pere|WI': { lat: 44.4489, lng: -88.0604 },
  'plymouth|MN': { lat: 45.0105, lng: -93.4555 },
  'chaska|MN': { lat: 44.7894, lng: -93.6022 },
  'fridley|MN': { lat: 45.0861, lng: -93.2633 },
  'minneapolis|MN': { lat: 44.9778, lng: -93.265 },
  'minnetonka|MN': { lat: 44.9212, lng: -93.4687 },
  'hopkins|MN': { lat: 44.925, lng: -93.4627 },
  'orchard lake|MI': { lat: 42.5892, lng: -83.3638 },
  'rockford|MI': { lat: 43.12, lng: -85.56 },
  'bloomfield hills|MI': { lat: 42.5836, lng: -83.2455 },
  'detroit|MI': { lat: 42.3314, lng: -83.0458 },
  'east lansing|MI': { lat: 42.737, lng: -84.4839 },
  'branson|MO': { lat: 36.6437, lng: -93.2185 },
  'st. louis|MO': { lat: 38.627, lng: -90.1994 },
  'rogersville|MO': { lat: 37.1181, lng: -93.0555 },
  'creve coeur|MO': { lat: 38.6609, lng: -90.4226 },
  'kansas city|MO': { lat: 39.0997, lng: -94.5786 },
  'waukee|IA': { lat: 41.6117, lng: -93.8852 },
  'des moines|IA': { lat: 41.5868, lng: -93.625 },
  'bel aire|KS': { lat: 37.7636, lng: -97.2695 },
  'wichita|KS': { lat: 37.6872, lng: -97.3301 },
  'overland park|KS': { lat: 38.9822, lng: -94.6708 },
  'bellevue|NE': { lat: 41.1544, lng: -95.9146 },
  'omaha|NE': { lat: 41.2565, lng: -95.9345 },
  // Georgia, North Carolina, South Carolina, Tennessee, Alabama, Kentucky, Louisiana, Arkansas, Mississippi, Oklahoma
  'marietta|GA': { lat: 33.9526, lng: -84.5499 },
  'douglasville|GA': { lat: 33.7515, lng: -84.7477 },
  'mableton|GA': { lat: 33.8187, lng: -84.5824 },
  'loganville|GA': { lat: 33.8389, lng: -83.9007 },
  'milton|GA': { lat: 34.1322, lng: -84.3007 },
  'powder springs|GA': { lat: 33.8595, lng: -84.6838 },
  'greensboro|NC': { lat: 36.0726, lng: -79.792 },
  'durham|NC': { lat: 35.994, lng: -78.8986 },
  'charlotte|NC': { lat: 35.2271, lng: -80.8431 },
  'arden|NC': { lat: 35.4662, lng: -82.5165 },
  'reidsville|NC': { lat: 36.3549, lng: -79.6645 },
  'roebuck|SC': { lat: 34.8804, lng: -81.9645 },
  'charleston|SC': { lat: 32.7765, lng: -79.9311 },
  'columbia|SC': { lat: 34.0007, lng: -81.0348 },
  'bartlett|TN': { lat: 35.2045, lng: -89.8739 },
  'knoxville|TN': { lat: 35.9606, lng: -83.9207 },
  'memphis|TN': { lat: 35.1495, lng: -90.049 },
  'brentwood|TN': { lat: 36.0331, lng: -86.7828 },
  'nashville|TN': { lat: 36.1627, lng: -86.7816 },
  'millington|TN': { lat: 35.3415, lng: -89.8973 },
  'hoover|AL': { lat: 33.4054, lng: -86.8114 },
  'birmingham|AL': { lat: 33.5186, lng: -86.8104 },
  'huntsville|AL': { lat: 34.7304, lng: -86.5861 },
  'louisville|KY': { lat: 38.2527, lng: -85.7585 },
  'lexington|KY': { lat: 38.0406, lng: -84.5037 },
  'baton rouge|LA': { lat: 30.4515, lng: -91.1871 },
  'new orleans|LA': { lat: 29.9511, lng: -90.0715 },
  'little rock|AR': { lat: 34.7465, lng: -92.2896 },
  'conway|AR': { lat: 35.0887, lng: -92.4421 },
  'starkville|MS': { lat: 33.4504, lng: -88.8184 },
  'jackson|MS': { lat: 32.2988, lng: -90.1848 },
  'edmond|OK': { lat: 35.6528, lng: -97.4781 },
  'oklahoma city|OK': { lat: 35.4676, lng: -97.5164 },
  'tulsa|OK': { lat: 36.154, lng: -95.9928 },
  // West (AZ, NV, UT, CO, WA, OR, ID, NM, MT, WY, ND, SD, WV)
  'gilbert|AZ': { lat: 33.3528, lng: -111.789 },
  'chandler|AZ': { lat: 33.3062, lng: -111.8413 },
  'phoenix|AZ': { lat: 33.562, lng: -112.067 },
  'goodyear|AZ': { lat: 33.4353, lng: -112.3577 },
  'scottsdale|AZ': { lat: 33.4942, lng: -111.9261 },
  'las vegas|NV': { lat: 36.1699, lng: -115.1398 },
  'henderson|NV': { lat: 36.0395, lng: -114.9817 },
  'mount pleasant|UT': { lat: 39.5469, lng: -111.4555 },
  'draper|UT': { lat: 40.5247, lng: -111.8638 },
  'american fork|UT': { lat: 40.3769, lng: -111.7958 },
  'denver|CO': { lat: 39.7392, lng: -104.9903 },
  'highlands ranch|CO': { lat: 39.5539, lng: -104.9694 },
  'aurora|CO': { lat: 39.7294, lng: -104.8319 },
  'seattle|WA': { lat: 47.5236, lng: -122.2698 },
  'richland|WA': { lat: 46.2857, lng: -119.2845 },
  'sammamish|WA': { lat: 47.6163, lng: -122.0356 },
  'snoqualmie|WA': { lat: 47.5287, lng: -121.8254 },
  'portland|OR': { lat: 45.5152, lng: -122.6784 },
  'tualatin|OR': { lat: 45.384, lng: -122.764 },
  'beaverton|OR': { lat: 45.4871, lng: -122.8037 },
  'meridian|ID': { lat: 43.6121, lng: -116.3915 },
  'boise|ID': { lat: 43.615, lng: -116.2023 },
  'albuquerque|NM': { lat: 35.158, lng: -106.716 },
  'las cruces|NM': { lat: 32.3199, lng: -106.7637 },
  'bozeman|MT': { lat: 45.677, lng: -111.0429 },
  'billings|MT': { lat: 45.7833, lng: -108.5007 },
  'cheyenne|WY': { lat: 41.14, lng: -104.8202 },
  'casper|WY': { lat: 42.8501, lng: -106.3252 },
  'fargo|ND': { lat: 46.8772, lng: -96.7898 },
  'bismarck|ND': { lat: 46.8083, lng: -100.7837 },
  'sioux falls|SD': { lat: 43.546, lng: -96.7313 },
  'rapid city|SD': { lat: 44.0805, lng: -103.231 },
  'morgantown|WV': { lat: 39.6295, lng: -79.9559 },
  'charleston|WV': { lat: 38.3498, lng: -81.6326 },
  // Alaska (Cook Inlet Conference — Anchorage metro)
  'anchorage|AK': { lat: 61.2181, lng: -149.9003 },
  'chugiak|AK': { lat: 61.3853, lng: -149.4903 },
  'eagle river|AK': { lat: 61.3214, lng: -149.5678 },
  'wasilla|AK': { lat: 61.5814, lng: -149.4394 },
  // Hawaii (ILH & OIA — Oahu)
  'honolulu|HI': { lat: 21.3069, lng: -157.8583 },
  'kahuku|HI': { lat: 21.6803, lng: -157.95 },
  'mililani|HI': { lat: 21.4513, lng: -158.0155 },
};

export function resolveCityCoordinates(city: string, stateCode: string): SchoolCoordinates {
  const key = `${city.trim().toLowerCase()}|${stateCode.toUpperCase()}`;
  const exact = US_CITY_COORDINATES[key];
  if (exact) {
    return { lat: exact.lat, lng: exact.lng, precision: 'city_centroid' };
  }
  const centroid = US_STATE_CENTROIDS[stateCode.toUpperCase()];
  if (centroid) {
    return { lat: centroid.lat, lng: centroid.lng, precision: 'estimated' };
  }
  return { lat: 39.8283, lng: -98.5795, precision: 'estimated' };
}

export function getSchoolCoordinates(school: Pick<HighSchoolTeam, 'coordinates' | 'city' | 'stateCode'>): SchoolCoordinates {
  if (school.coordinates && Number.isFinite(school.coordinates.lat) && Number.isFinite(school.coordinates.lng)) {
    return school.coordinates;
  }
  return resolveCityCoordinates(school.city, school.stateCode);
}

/**
 * Computes exact great-circle distance in statute miles using the Haversine formula.
 */
export function computeDistanceMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 3958.7613; // Earth mean radius in miles
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Estimates practical travel distance in miles between two schools.
 * Applies a 1.18 road-winding factor for contiguous mainland trips; preserves great-circle air miles
 * for remote-state (AK/HI) flights.
 */
export function estimateTravelMilesBetweenSchools(
  a: Pick<HighSchoolTeam, 'coordinates' | 'city' | 'stateCode'>,
  b: Pick<HighSchoolTeam, 'coordinates' | 'city' | 'stateCode'>,
): number {
  const ca = getSchoolCoordinates(a);
  const cb = getSchoolCoordinates(b);
  const straight = computeDistanceMiles(ca.lat, ca.lng, cb.lat, cb.lng);
  if (straight < 2) return Math.max(4, Math.round(straight + 5)); // Same-city metro rivalry
  const involvesFlight =
    (a.stateCode === 'AK' || a.stateCode === 'HI' || b.stateCode === 'AK' || b.stateCode === 'HI') &&
    a.stateCode !== b.stateCode;
  return Math.round(involvesFlight ? straight : straight * 1.18);
}

export function areStatesAdjacent(stateA: string, stateB: string): boolean {
  if (stateA === stateB) return true;
  return (BORDERING_STATES[stateA] ?? []).includes(stateB);
}

export function isRemoteState(stateCode: string): boolean {
  return stateCode === 'AK' || stateCode === 'HI';
}

export function resolveProgramType(
  school: Pick<HighSchoolTeam, 'programType' | 'schoolType' | 'conferenceOrCircuit' | 'classification'> & {
    entityType?: HighSchoolTeam['entityType'];
  },
): HighSchoolProgramType {
  if (school.programType) return school.programType;
  const circuit = (school.conferenceOrCircuit ?? '').toLowerCase();
  const cls = (school.classification ?? '').toLowerCase();
  if (
    school.schoolType === 'Academy' ||
    circuit.includes('eybl scholastic') ||
    circuit.includes('grind session') ||
    circuit.includes('overtime elite') ||
    cls.includes('national prep')
  ) {
    return 'National Prep Academy';
  }
  if (school.schoolType === 'Prep' || school.schoolType === 'Independent' || circuit.includes('independent prep')) {
    return 'Independent Circuit';
  }
  if (
    circuit.includes('wcac') ||
    circuit.includes('trinity league') ||
    circuit.includes('mission league') ||
    circuit.includes('chsaa') ||
    circuit.includes('pcl') ||
    circuit.includes('catholic league') ||
    circuit.includes('ilh') ||
    circuit.includes('nepsac')
  ) {
    return 'Regional Private League';
  }
  return 'Traditional State-Association';
}

/**
 * Projects a US (lat, lng) coordinate onto an SVG viewport (960 x 540).
 * Contiguous US fills the main canvas; Alaska and Hawaii are cleanly mapped into dedicated inset boxes
 * at the bottom-left so every state is readable and clickable.
 */
export function projectUSCoordinateToSvg(
  lat: number,
  lng: number,
  stateCode: string,
): { x: number; y: number; inset: 'mainland' | 'AK' | 'HI' } {
  if (stateCode === 'AK') {
    // Inset box: x in [32..195], y in [385..510]
    const normX = Math.max(0, Math.min(1, (lng - -166) / (-134 - -166)));
    const normY = Math.max(0, Math.min(1, (69 - lat) / (69 - 55)));
    return {
      x: Math.round(42 + normX * 145),
      y: Math.round(395 + normY * 105),
      inset: 'AK',
    };
  }
  if (stateCode === 'HI') {
    // Inset box: x in [210..335], y in [415..510]
    const normX = Math.max(0, Math.min(1, (lng - -160.5) / (-154.5 - -160.5)));
    const normY = Math.max(0, Math.min(1, (22.4 - lat) / (22.4 - 18.9)));
    return {
      x: Math.round(220 + normX * 105),
      y: Math.round(425 + normY * 75),
      inset: 'HI',
    };
  }
  // Contiguous 48 states + DC: lng [-125.5 .. -66.5], lat [24.0 .. 49.8]
  const clampedLng = Math.max(-125.5, Math.min(-66.5, lng));
  const clampedLat = Math.max(24.0, Math.min(49.8, lat));
  const normX = (clampedLng - -125.5) / (-66.5 - -125.5);
  const normY = (49.8 - clampedLat) / (49.8 - 24.0);
  return {
    x: Math.round(45 + normX * 870),
    y: Math.round(30 + normY * 455),
    inset: 'mainland',
  };
}
