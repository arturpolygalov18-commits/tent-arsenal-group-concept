const scroller = document.querySelector('main');
const dock = document.querySelector('.dock');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const section = document.querySelector('.interior');
const intro = section.querySelector('.interior-notes');
const ribbon = section.querySelector('.scene-ribbon');
const paths = [...ribbon.querySelectorAll('path')];
const steps = [...section.querySelectorAll('.guide-step')];
const cards = [...document.querySelectorAll('.gallery a')].map(link => ({
  link, image:link.querySelector('figure'), text:link.querySelector('.tile-copy')
}));
const clamp = number => Math.min(1, Math.max(0, number));
const ease = number => {
  const t = clamp(number);
  return t * t * (3 - 2 * t);
};

const sweepOffsets = [];
let queued = false;

function shapeRibbon() {
  const width = section.clientWidth;
  const scale = Math.min(1.25, Math.max(.77, width / 1280));
  const x = fraction => Math.round(width * fraction);
  const y = pixels => Math.round(pixels * scale);
  const heading = intro.querySelector('.split');

  // Keep the approved opening loop. All three strokes use this same fixed path.
  const contour = `M${x(-.018)} 0
    C${x(.100)} ${y(-7)} ${x(.198)} ${y(15)} ${x(.246)} ${y(74)}
    C${x(.294)} ${y(133)} ${x(.264)} ${y(200)} ${x(.205)} ${y(196)}
    C${x(.146)} ${y(192)} ${x(.135)} ${y(139)} ${x(.194)} ${y(116)}
    C${x(.253)} ${y(93)} ${x(.36)} ${y(112)} ${x(.422)} ${y(152)}
    S${x(.548)} ${y(221)} ${x(.626)} ${y(209)}
    S${x(.773)} ${y(134)} ${x(.846)} ${y(153)}
    S${x(.976)} ${y(190)} ${x(1.018)} ${y(172)}`;

  ribbon.setAttribute('viewBox', '0 0 ' + width + ' ' + section.offsetHeight);
  sweepOffsets[0] = intro.offsetTop + heading.offsetHeight + Math.max(26, width * .022);
  const previousStep = steps[1];
  const previousPhoto = previousStep.querySelector('.guide-photo');
  const previousCopy = previousStep.querySelector('.guide-copy');
  sweepOffsets[1] = previousStep.offsetTop + previousPhoto.offsetTop - y(150);

  const lastStep = steps[2];
  const lastPhoto = lastStep.querySelector('.guide-photo');
  const lastCopy = lastStep.querySelector('.guide-copy');
  const gapStart = previousStep.offsetTop + Math.max(
    previousPhoto.offsetTop + previousPhoto.offsetHeight,
    previousCopy.offsetTop + previousCopy.offsetHeight
  );
  const gapEnd = lastStep.offsetTop + Math.min(lastPhoto.offsetTop, lastCopy.offsetTop);

  paths.forEach(path => path.setAttribute('d', contour));
  paths[0].setAttribute('transform', `translate(0 ${sweepOffsets[0]})`);
  paths[1].setAttribute('transform', `translate(${width} ${sweepOffsets[1]}) scale(-1 1)`);

  // Fit the same curve between the two cards without stretching the loop.
  const closingSweep = paths[2];
  const bounds = closingSweep.getBBox();
  const gap = Math.max(0, gapEnd - gapStart);
  const clearance = Math.min(y(18), gap / 4);
  const fit = clamp((gap - 2 * clearance) / bounds.height);
  const left = (width - bounds.width * fit) / 2;
  const top = gapStart + (gap - bounds.height * fit) / 2;
  sweepOffsets[2] = top;
  closingSweep.setAttribute('transform',
    `translate(${left - bounds.x * fit} ${top - bounds.y * fit}) scale(${fit})`);
  schedule();
}

function drawSweeps(scrollPosition, viewportHeight) {
  paths.forEach((path, index) => {
    const progress = (scrollPosition - sweepOffsets[index]) / (viewportHeight * .98);
    const head = ease(progress / .82);
    const tail = ease((progress - .55) / .60);
    const opacity = 1 - ease((progress - .92) / .23);
    path.style.visibility = progress <= 0 || progress >= 1.15 ? 'hidden' : 'visible';
    path.style.opacity = String(opacity);
    path.style.strokeDasharray = Math.max(0, head - tail) + ' 2';
    path.style.strokeDashoffset = String(-tail);
  });
}

function paint() {
  queued = false;
  dock.classList.toggle('at-top', scroller.scrollTop < 36);
  const animated = !reducedMotion.matches;
  section.classList.toggle('animated', animated);
  if (!animated) {
    for (const path of paths) path.removeAttribute('style');
    for (const {image,text} of cards) {
      image.removeAttribute('style');
      text.removeAttribute('style');
    }
    return;
  }

  const view = scroller.getBoundingClientRect();
  const threshold = view.top + view.height * .88;
  drawSweeps(view.top + view.height * .91 - section.getBoundingClientRect().top, view.height);
  for (const step of steps) {
    const rect = step.getBoundingClientRect();
    const local = (threshold - rect.top) / rect.height;
    step.style.setProperty('--photo-reveal', ease((local - .13) / .42));
    step.style.setProperty('--title-reveal', ease((local - .25) / .35));
    step.style.setProperty('--copy-reveal', ease((local - .36) / .33));
    step.classList.toggle('ready', local >= .61);
  }

  for (const {link,image,text} of cards) {
    const rect = link.getBoundingClientRect();
    const remaining = 1 - clamp((view.bottom - rect.top) / Math.min(view.height * .45, rect.height * .86));
    image.style.clipPath = `inset(0 0 ${remaining * 90}% 0 round var(--card-radius))`;
    text.style.transform = `translateY(${remaining * remaining * 55}px)`;
  }
}
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(paint);
}
new ResizeObserver(shapeRibbon).observe(section);
scroller.addEventListener('scroll', schedule, {passive:true});
reducedMotion.addEventListener('change', schedule);
shapeRibbon();

