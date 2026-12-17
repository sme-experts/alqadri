const motion = matchMedia('(prefers-reduced-motion: reduce)');

const pipeline = document.querySelector('#pipeline');
const stages = Array.from(pipeline.querySelectorAll('.stage'));
const checkpoint = document.querySelector('#checkpoint');
const records = ['Agreed buyer specifications', 'Grower origin and matched harvest lots', 'Grade results and accepted quantities', 'Dispatch timing and buyer acceptance'];
function updatePipeline(progress) {
  const index = Math.round(progress * 3);
  pipeline.style.setProperty('--progress', progress);
  stages.forEach((stage, i) => stage.setAttribute('aria-pressed', String(i === index)));
  checkpoint.textContent = 'Shipment record · ' + records[index];
}
let selectedAt = null;
let scrollFrame = 0;
stages.forEach((stage, i) => stage.addEventListener('click', () => {
  selectedAt = window.scrollY;
  updatePipeline(i / 3);
}));
function scrollPipeline() {
  scrollFrame = 0;
  if (motion.matches || (selectedAt !== null && Math.abs(scrollY - selectedAt) < 100)) return;
  const top = pipeline.getBoundingClientRect().top;
  if (top > innerHeight || top < -pipeline.offsetHeight) return;
  updatePipeline(Math.max(0, Math.min(1, (innerHeight * .87 - top) / (innerHeight * .65))));
}
window.addEventListener('scroll', () => {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(scrollPipeline);
}, {passive:true});

if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  document.querySelectorAll('.product').forEach(card => {
    card.addEventListener('pointermove', event => {
      if (motion.matches) return;
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      card.style.setProperty('--rx', (0.5 - y) * 8 + 'deg');
      card.style.setProperty('--ry', (x - 0.5) * 8 + 'deg');
      card.style.setProperty('--x', x * 100 + '%');
      card.style.setProperty('--y', y * 100 + '%');
    });
    card.addEventListener('pointerleave', () => {
      card.style.removeProperty('--rx');
      card.style.removeProperty('--ry');
    });
  });
}
const metrics = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  metrics.unobserve(entry.target);
  if (motion.matches) return;
  const figures = Array.from(entry.target.querySelectorAll('[data-value]'), node => ({
    node, value:Number(node.dataset.value), final:node.textContent,
    prefix:node.dataset.prefix || '', suffix:node.dataset.suffix || '',
    format:new Intl.NumberFormat('en-US', {maximumFractionDigits:Number.isInteger(Number(node.dataset.value)) ? 0 : 1})
  }));
  const start = performance.now();
  function tick(now) {
    const t = Math.min(1, (now-start)/850);
    figures.forEach(({node,value,final,prefix,suffix,format}) => {
      node.textContent = t === 1 ? final : prefix + format.format(value * (1-(1-t)**3)) + suffix;
    });
    if (t < 1 && !motion.matches) requestAnimationFrame(tick);
    else figures.forEach(({node,final}) => {node.textContent = final;});
  }
  requestAnimationFrame(tick);
}), {threshold:.28});
metrics.observe(document.querySelector('.metrics'));

if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  document.querySelectorAll('.hero .btn').forEach(button => {
    button.addEventListener('pointermove', event => {
      if (motion.matches) return;
      const {left,top,width,height} = button.getBoundingClientRect();
      button.style.setProperty('--pull-x', (event.clientX-left-width/2)*.055 + 'px');
      button.style.setProperty('--pull-y', (event.clientY-top-height/2)*.16 + 'px');
    });
    button.addEventListener('pointerleave', () => {
      button.style.removeProperty('--pull-x');
      button.style.removeProperty('--pull-y');
    });
  });
}
