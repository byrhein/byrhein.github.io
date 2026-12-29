// A compact still travels with the public page. Keep it visible until the
// responsive cover arrives, including when the first request fails offline.
const prints = JSON.parse(document.getElementById('card-prints')?.textContent || '{}');
for (const image of document.querySelectorAll('img.work-film-cover')) {
  const print = prints[image.getAttribute('src')];
  if (!print || image.naturalWidth) continue;
  image.style.background = 'center / contain no-repeat url("' + print + '")';
  const candidates = image.srcset;
  const original = image.getAttribute('src');
  function recover() {
    image.srcset = candidates;
    image.src = original;
  }
  function fallback() {
    if (image.src === print) return;
    image.removeAttribute('srcset');
    image.src = print;
    window.addEventListener('online', recover, {once:true});
  }
  image.addEventListener('error', fallback);
  image.addEventListener('load', () => {
    image.style.removeProperty('background');
  }, {once:true});
  if (image.complete && !image.naturalWidth) fallback();
}
