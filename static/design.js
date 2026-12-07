// Lucide icons, ISC. See LICENSE-lucide.txt in the project root.
const icons = {
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.68a.53.53 0 0 0 .4.29l5.166.75a.53.53 0 0 1 .294.903l-3.738 3.645a.53.53 0 0 0-.153.469l.882 5.146a.53.53 0 0 1-.77.56l-4.62-2.43a.53.53 0 0 0-.492 0l-4.62 2.43a.53.53 0 0 1-.77-.56l.882-5.146a.53.53 0 0 0-.153-.469L3.355 8.918a.53.53 0 0 1 .294-.903l5.166-.75a.53.53 0 0 0 .4-.29z" transform="translate(0 1)"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6.5 6.5 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8m-4-4v4"/>',
};
export function drawIcons(container) {
  for (const element of container.querySelectorAll('[data-icon]')) {
    if (element.firstChild || !Object.hasOwn(icons, element.dataset.icon)) continue;
    element.innerHTML = '<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      icons[element.dataset.icon] + '</svg>';
  }
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
document.addEventListener('colonias:cards', ({ detail }) => {
  if (reduce.matches) return;
  for (const tile of detail.querySelectorAll('.tile')) {
    tile.animate([{ opacity: .75, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 150, easing: 'ease-out' });
  }
});
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button && !reduce.matches && button.isConnected) {
    button.animate([{ transform: 'scale(.98)' }, { transform: 'scale(1)' }], { duration: 100 });
  }
});
