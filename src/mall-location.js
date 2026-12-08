export const mallLocation = {
  name: 'Mall at Newmarket',
  area: 'Newmarket Park, Alberton',
  center: { lat: -26.278689, lng: 28.128697 },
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
    anchorIds: ['builders-warehouse', 'mugg-and-bean'],
    note: 'Road approach towards the hardware and east side of the precinct. Follow the centre’s signs.',
  },
  {
    id: 'b',
    label: 'B',
    road: 'Heidelberg Road',
    wing: 'West Wing & Checkers Hyper',
    curbsideTag: 'Hypermarket & ATMs',
    parkingBay: 'Heidelberg Road West surface lot · direct kerbside drop-off',
    anchorIds: ['checkers-hyper', 'checkers-liquor', 'fnb-and-atms'],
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
    note: 'Quick entry for Dis-Chem, central fashion walkways and Mugg & Bean.',
  },
];

export function gateById(id) {
  return arrivalGates.find(gate => gate.id === id) || arrivalGates[0];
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

// Street View roadside cameras checked in Google Maps and captured via its Share → Embed control.
const approachCameras = {
  a: {
    location: { lat: -26.27515595705388, lng: 28.12332397080212 },
    pano: '24iBdtAK0g8bXbQdijSH2g', heading: 125, captured: 'Mar 2026',
    share: '!4v1796436178341!6m8!1m7!1s24iBdtAK0g8bXbQdijSH2g!2m2!1d-26.27515595705388!2d28.12332397080212!3f125!4f0!5f0.4000000000000002',
  },
  b: {
    location: { lat: -26.27944560971258, lng: 28.12542381069305 },
    pano: 'Pmi_ZkK9ieTH96OfwEZ37w', heading: 71, captured: 'Mar 2026',
    share: '!4v1796408780303!6m8!1m7!1sPmi_ZkK9ieTH96OfwEZ37w!2m2!1d-26.27944560971258!2d28.12542381069305!3f71.07131242659416!4f0!5f0.7820865974627469',
  },
  c: {
    location: { lat: -26.28044961167183, lng: 28.12582891785896 },
    pano: 'POQu-AmNBzNgu30KiLPTyg', heading: 28, captured: 'Mar 2026',
    share: '!4v1796436206616!6m8!1m7!1sPOQu-AmNBzNgu30KiLPTyg!2m2!1d-26.28044961167183!2d28.12582891785896!3f28!4f0!5f0.4000000000000002',
  },
  d: {
    location: { lat: -26.27446569744841, lng: 28.12374220856312 },
    pano: 'C2UzKhtYoy_0wG5ajK-LOQ', heading: 162, captured: 'Feb 2026',
    share: '!4v1796436214720!6m8!1m7!1sC2UzKhtYoy_0wG5ajK-LOQ!2m2!1d-26.27446569744841!2d28.12374220856312!3f162!4f0!5f0.4000000000000002',
  },
  e: {
    location: { lat: -26.27770460303, lng: 28.123047972619 },
    pano: 'SFBVipegPyGujmoElMH0UA', heading: 66, captured: 'Mar 2026',
    share: '!4v1796436232263!6m8!1m7!1sSFBVipegPyGujmoElMH0UA!2m2!1d-26.27770460303!2d28.123047972619!3f66!4f0!5f0.4000000000000002',
  },
};

// Route to the photographed road approaches until the centre supplies surveyed gate coordinates.
function entranceCoordinates(gateId) {
  const { lat, lng } = approachCameras[gateById(gateId).id].location;
  return `${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function googleEntranceDirections(gateId, mode = 'driving') {
  return googleDirections(mode, entranceCoordinates(gateId));
}

export function googleEntrancePin(gateId) {
  const params = new URLSearchParams({ api: '1', query: entranceCoordinates(gateId) });
  return 'https://www.google.com/maps/search/?' + params;
}

export function googleEntranceEmbed(gateId) {
  const params = new URLSearchParams({ q: entranceCoordinates(gateId), z: '16', output: 'embed' });
  return 'https://www.google.com/maps?' + params;
}

export function streetViewForGate(gateId) {
  const gate = gateById(gateId);
  const camera = approachCameras[gate.id];
  const { lat, lng } = camera.location;
  const params = new URLSearchParams({
    api: '1', map_action: 'pano', viewpoint: `${lat},${lng}`, pano: camera.pano, heading: camera.heading,
  });
  return {
    ...camera,
    title: `Entrance ${gate.label} · ${gate.road} approach`,
    embed: 'https://www.google.com/maps/embed?pb=' + camera.share,
    link: 'https://www.google.com/maps/@?' + params,
  };
}
