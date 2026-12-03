import { mall } from './data.js';
import { googleDirections, googleMapEmbed, googleMapLink, travelModes } from './mall-location.js';
import { icon, link, pathFor, safe } from './ui.js';

const external = (url, caption, className, attrs = '') =>
  link(safe(url),caption,className,`target="_blank" rel="noopener noreferrer" ${attrs}`);

export function mapOverview(arrival = false) {
  return `<header class="map-hero${arrival ? ' map-hero-arrival' : ''}">
    <div class="map-hero-content"><h1>Find your way</h1>
    <p>${arrival ? 'Plan your route to Mall at Newmarket in Alberton.' : 'Find a shop, check an entrance or plan your route to Newmarket.'}</p>
    ${arrival ? '' : `<div class="map-hero-actions">${link(pathFor('navigate','arrival'),icon('route')+' Get directions','pill map-primary')}
      <button type="button" class="pill map-secondary" data-action="map-find">${icon('search')} Find a store</button></div>`}
    </div>
  </header>
  <nav class="map-destinations" aria-label="Map sections">
    ${link(pathFor('navigate'),icon('map')+' <span>Inside the mall</span>','map-destination',arrival ? '' : 'aria-current="page"')}
    ${link(pathFor('navigate','arrival'),icon('route')+' <span>Getting here</span>','map-destination',arrival ? 'aria-current="page"' : '')}
  </nav>`;
}

export function mapArrivalView(mode = 'driving') {
  return mapOverview(true) + `<div class="map-arrival-grid">
    <section class="map-arrival-details" aria-labelledby="map-arrival-title">
      <h2 id="map-arrival-title">${safe(mall.name)}</h2>
      <p class="map-address">${icon('pin')}<span>${safe(mall.address)}</span></p>
      <fieldset class="map-transport">
        <legend>How are you travelling?</legend>
        <div>${Object.entries(travelModes).map(([id,label]) => `<label>
          <input type="radio" name="map-travel" value="${id}"${mode === id ? ' checked' : ''}>
          <span>${label}</span>
        </label>`).join('')}</div>
      </fieldset>
      ${external(googleDirections(mode),icon('route')+' Get directions','pill primary','id="map-direction-link"')}
      <p class="map-arrival-note">Google Maps opens with your selected travel option. You can change your starting point there.</p>
      <div class="map-arrival-quick">
        ${link(pathFor('commute'),icon('car')+' Parking & arrival info','map-quick')}
        ${link('tel:'+mall.tel,icon('phone')+' Call reception','map-quick')}
      </div>
    </section>
    <section class="map-google" aria-labelledby="map-google-title">
      <div class="map-google-heading"><div><h2 id="map-google-title">Google Maps</h2><p>${safe(mall.area)}</p></div>
        ${external(googleMapLink,'Open in Google Maps '+icon('expand'),'pill')}</div>
      <iframe class="map-google-frame" title="Google Maps location of Mall at Newmarket in Alberton"
        src="${safe(googleMapEmbed)}" width="700" height="440" loading="lazy" allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </section>
  </div>`;
}
