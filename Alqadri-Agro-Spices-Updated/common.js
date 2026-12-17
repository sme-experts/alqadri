const menu = document.querySelector('.menu');
const nav = document.querySelector('#navlinks');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') === 'false'));
nav.addEventListener('click', event => {
  if (event.target.closest('a')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});

const dialog = document.querySelector('#quote');
const form = document.querySelector('#quote-form');
document.querySelectorAll('[data-quote]').forEach(button => button.addEventListener('click', () => {
  if (button.dataset.quote) form.elements.category.value = button.dataset.quote;
  toggleMenu(false);
  dialog.showModal();
  form.elements.name.focus();
}));
document.querySelector('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right) dialog.close();
});
const status = document.querySelector('#inquiry-help');
const submit = form.querySelector('[type="submit"]');
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const data = new FormData(form);
  data.set('subject', 'Alqadri Buyer Inquiry | ' + data.get('category'));
  data.set('from_name', 'Alqadri Agro Website');
  submit.disabled = true;
  submit.textContent = 'Sending...';
  status.style.color = '';
  status.textContent = 'Sending your inquiry...';
  try {
    const response = await fetch(form.action, {
      method: 'POST', headers: { Accept: 'application/json' }, body: data
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Submission failed');
    form.reset();
    status.style.color = '#14532d';
    status.textContent = 'Thank you! Your inquiry has been sent successfully.';
  } catch (error) {
    status.style.color = '#b91c1c';
    status.textContent = 'Unable to send your inquiry. ' + (error.message || 'Please try again.');
  } finally {
    submit.disabled = false;
    submit.textContent = 'Submit';
  }
});

document.querySelector('#year').textContent = new Date().getFullYear();
