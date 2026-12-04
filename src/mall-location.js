export const mallLocation = {
  name:'Mall at Newmarket',
  area:'Newmarket Park, Alberton',
  address:'Corner of Heidelberg Road and Ring Road East, Newmarket Park, Alberton',
};

const destination = `${mallLocation.name}, ${mallLocation.area}, South Africa`;
export const travelModes = { driving:'Drive', walking:'Walk', transit:'Public transport' };

export function googleDirections(mode = 'driving', target = destination) {
  const params = new URLSearchParams({
    api:'1', destination:target,
    travelmode:Object.hasOwn(travelModes,mode) ? mode : 'driving',
    dir_action:'navigate',
  });
  return 'https://www.google.com/maps/dir/?' + params;
}

export const googleMapLink = 'https://www.google.com/maps/search/?' + new URLSearchParams({api:'1',query:destination});
export const googleMapEmbed = 'https://www.google.com/maps?' + new URLSearchParams({q:destination,z:'16',output:'embed'});
