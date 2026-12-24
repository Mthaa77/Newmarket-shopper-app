// Module failure, disabled WebGL and GPU setup errors share one fallback.
try {
  await import('./mall-newmarket-3d.js');
} catch (error) {
  console.error('Could not start the 3D viewer', error);
  if (window !== parent) parent.postMessage({type:'newmarket-map-unavailable'},location.origin);
  document.querySelector('#loader .ring').hidden=true;
  const link=document.createElement('a');
  link.href='/#/site-plan';
  link.textContent='3D unavailable. Open the store plan';
  link.style.color='white';
  document.querySelector('#loadMsg').replaceChildren(link);
}
