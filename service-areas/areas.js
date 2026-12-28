// Shared guides never assume which community the customer lives in.
const towns = [...document.querySelectorAll('[data-town]')];
function selectTown() {
  const active = towns.find(link => link.hash === location.hash);
  for (const link of towns) {
    if (link === active) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
  for (const link of document.querySelectorAll('a[href^="/book/?"]')) {
    const url = new URL(link.href);
    if (active) url.searchParams.set('city', active.dataset.town);
    else url.searchParams.delete('city');
    link.href = url.pathname + url.search;
  }
  document.getElementById('town-note').textContent = active
    ? active.dataset.town + ' selected. You can change the city on the booking form.'
    : 'Choose a city here or enter it on the booking form.';
}
window.addEventListener('hashchange', selectTown);
selectTown();
