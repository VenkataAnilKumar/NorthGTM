/* global document, IntersectionObserver */
{
  const $ = (id) => document.getElementById(id);

  // The header is clear over the picture and solid below it.
  const overHero = new IntersectionObserver(
    ([hero]) => $('top').classList.toggle('off', !hero.isIntersecting),
    { rootMargin: '-68px 0px 0px' }
  );
  overHero.observe(document.querySelector('.hero'));

  // Printing starts when the receipt comes into view, once.
  const printing = new IntersectionObserver((seen) => {
    for (const { isIntersecting, target } of seen) {
      if (!isIntersecting) continue;
      target.classList.add('play');
      printing.unobserve(target);
    }
  });
  const receipt = document.querySelector('[data-play]');
  printing.observe(receipt);

  // Each step shows its own panel. One step always stays open.
  const steps = [...$('steps').children];
  const cards = [...$('stage').children];
  steps.forEach((step, i) => {
    step.firstElementChild.addEventListener('click', (event) => {
      event.preventDefault();
      steps.forEach((s, j) => (s.open = i === j));
      cards.forEach((c, j) => c.classList.toggle('on', i === j));
    });
  });

  const reel = $('reel');
  const turn = (by) =>
    reel.scrollBy({ left: by * (reel.firstElementChild.offsetWidth + 18) });
  $('prev').addEventListener('click', () => turn(-1));
  $('next').addEventListener('click', () => turn(1));
  reel.addEventListener('keydown', (event) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    turn(by);
  });
}
