// Older project links still use the previous section name.
function followProductLink() {
  if (location.hash === '#product') location.replace('#work');
}
addEventListener('hashchange', followProductLink);
followProductLink();

const links = [...document.querySelectorAll('.site-nav a')];
const sections = links.map(link => document.querySelector(link.hash));
const header = document.querySelector('.site-header-shell');
let scheduled = false;

function updateNavigation() {
  scheduled = false;
  if (header) header.dataset.scrolled = String(scrollY > 8);
  const threshold = Math.max((header?.offsetHeight || 0) + 40, Math.min(180, innerHeight * .25));
  let active = -1;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= threshold) active = index;
  });
  if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) active = sections.length - 1;
  links.forEach((link, index) => {
    if (index === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
function scheduleNavigation() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(updateNavigation);
}
addEventListener('scroll', scheduleNavigation, { passive: true });
addEventListener('resize', scheduleNavigation, { passive: true });
addEventListener('hashchange', scheduleNavigation);
new ResizeObserver(scheduleNavigation).observe(document.body);
updateNavigation();
