export const mallLocation = {
  name: 'Mall at Newmarket',
  area: 'Newmarket Park, Alberton',
  address: 'Corner of Heidelberg Road and Ring Road East, Newmarket Park, Alberton',
};

const destination = `${mallLocation.name}, ${mallLocation.area}, South Africa`;
export const travelModes = { driving: 'Drive', walking: 'Walk', transit: 'Public transport' };

export const arrivalGates = [
  {
    id: 'a',
    label: 'A',
    road: 'Voortrekker Road',
    wing: 'East Concourse & Hardware',
    curbsideTag: 'Hardware & loading',
    parkingBay: 'Voortrekker Road surface bays · wide contractor & trolley lanes',
    anchorIds: ['builders-warehouse', 'pna', 'mugg-and-bean'],
    placeQuery: 'Builders Warehouse, Mall at Newmarket, Alberton',
    roadQuery: 'Voortrekker Road, Newmarket Park, Alberton',
    note: 'Best for Builders Warehouse, PNA, outdoor loading bays and East wing access.',
  },
  {
    id: 'b',
    label: 'B',
    road: 'Heidelberg Road',
    wing: 'West Wing & Checkers Hyper',
    curbsideTag: 'Hypermarket & ATMs',
    parkingBay: 'Heidelberg Road West surface lot · direct kerbside drop-off',
    anchorIds: ['checkers-hyper', 'checkers-liquor', 'fnb-and-atms'],
    placeQuery: 'Checkers Hyper, Mall at Newmarket, Alberton',
    roadQuery: 'Heidelberg Road, Newmarket Park, Alberton',
    note: 'Closest kerbside access for Checkers Hyper, banking ATMs and West surface bays.',
  },
  {
    id: 'c',
    label: 'C',
    road: 'Ascot Road',
    wing: 'North-West Market & Café',
    curbsideTag: 'Market & coffee',
    parkingBay: 'Ascot Road North-West bays · quick produce & café pickup',
    anchorIds: ['food-lovers-market', 'seattle-coffee-company', 'checkers-hyper'],
    placeQuery: 'Food Lovers Market, Mall at Newmarket, Alberton',
    roadQuery: 'Ascot Road, Newmarket Park, Alberton',
    note: 'Direct approach for Food Lover’s Market, Seattle Coffee and produce pickup bays.',
  },
  {
    id: 'd',
    label: 'D',
    road: 'Ring Road East',
    wing: 'Dining Piazza & Virgin Active',
    curbsideTag: 'Gym & dining',
    parkingBay: 'Ring Road East piazza bays · evening dining & gym access',
    anchorIds: ['virgin-active', 'spur', 'rocomamas'],
    placeQuery: 'Virgin Active, Mall at Newmarket, Alberton',
    roadQuery: 'Ring Road East, Newmarket Park, Alberton',
    note: 'Convenient drop-off for Spur, Panarottis, RocoMamas and Virgin Active.',
  },
  {
    id: 'e',
    label: 'E',
    road: 'Ring Road West',
    wing: 'North Spine & Dis-Chem',
    curbsideTag: 'Pharmacy & central',
    parkingBay: 'Ring Road West spine bays · step-free central walkway entry',
    anchorIds: ['dis-chem', 'woolworths', 'yuppiechef'],
    placeQuery: 'Dis-Chem, Mall at Newmarket, Alberton',
    roadQuery: 'Ring Road West, Newmarket Park, Alberton',
    note: 'Quick entry for Dis-Chem, central fashion walkways and Mugg & Bean.',
  },
];

export function gateById(id) {
  return arrivalGates.find(gate => gate.id === id) || arrivalGates[0];
}

export function smartDirectionsTarget(gateId, resolvedLocation) {
  if (resolvedLocation && Number.isFinite(resolvedLocation.lat) && Number.isFinite(resolvedLocation.lng)) {
    return `${resolvedLocation.lat.toFixed(6)},${resolvedLocation.lng.toFixed(6)}`;
  }
  if (gateId) {
    const gate = gateById(gateId);
    return `${gate.road}, ${mallLocation.name}, ${mallLocation.area}, South Africa`;
  }
  return destination;
}

export function googleDirections(mode = 'driving', target = destination) {
  const params = new URLSearchParams({
    api: '1',
    destination: target,
    travelmode: Object.hasOwn(travelModes, mode) ? mode : 'driving',
    dir_action: 'navigate',
  });
  return 'https://www.google.com/maps/dir/?' + params;
}

export const googleMapLink = 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: destination });
export const googleMapEmbed = 'https://www.google.com/maps?' + new URLSearchParams({ q: destination, z: '16', output: 'embed' });

// Public Street View embed shared from Google Maps at the Heidelberg Road approach.
export const heidelbergStreetView = {
  embed: 'https://www.google.com/maps/embed?pb=!4v1796408780303!6m8!1m7!1sPmi_ZkK9ieTH96OfwEZ37w!2m2!1d-26.27944560971258!2d28.12542381069305!3f71.07131242659416!4f0!5f0.7820865974627469',
  link: 'https://www.google.com/maps/@?' + new URLSearchParams({
    api: '1', map_action: 'pano', viewpoint: '-26.2794456,28.1254238', pano: 'Pmi_ZkK9ieTH96OfwEZ37w', heading: '71',
  }),
};
