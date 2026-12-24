// The server renders the destination as the fallback link for non-script clients.
const offer = document.getElementById('offer');
if (offer?.origin === location.origin && offer.hash.startsWith('#/promotion/')) {
  location.replace(offer.href);
}
