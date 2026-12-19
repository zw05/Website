import { normalizeBurgers, webUrl, imageUrl } from './content-model.js';

const navLinks = [...document.querySelectorAll('.ingredient-nav a')];
const sections = [...document.querySelectorAll('main > section')];
const setActive = id => navLinks.forEach(link => {
  if (link.hash === `#${id}`) link.setAttribute('aria-current', 'location');
  else link.removeAttribute('aria-current');
});

// A narrow observation band picks the section crossing the upper reading area.
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    const active = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (active) setActive(active.target.id);
  }, { rootMargin: '-10% 0px -55% 0px', threshold: 0 });
  sections.forEach(section => observer.observe(section));
  const endObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) setActive('contact');
  }, { threshold: 0.5 });
  endObserver.observe(document.querySelector('.site-footer'));
}
navLinks.forEach(link => link.addEventListener('click', () => setActive(link.hash.slice(1))));

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function externalLink(label, url, className = 'text-link') {
  const link = node('a', className, label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const arrow = node('span', '', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  link.append(arrow);
  return link;
}

function burgerIllustration() {
  const illustration = node('div', 'mini-burger');
  illustration.setAttribute('aria-hidden', 'true');
  ['base', 'patty', 'lettuce', 'bun'].forEach(layer => illustration.append(node('span', `ingredient ${layer}`)));
  return illustration;
}

function renderBurgers(input) {
  const list = document.querySelector('#burger-list');
  list.replaceChildren(...normalizeBurgers(input).map(burger => {
    const li = node('li', 'burger-pick');
    li.append(node('span', 'rank', String(burger.rank).padStart(2, '0')));
    const illustration = burgerIllustration();
    if (burger.image) {
      const image = node('img', 'burger-photo');
      image.src = burger.image;
      image.alt = burger.name;
      image.loading = 'lazy';
      image.addEventListener('error', () => image.replaceWith(illustration), { once: true });
      li.append(image);
    } else li.append(illustration);
    const info = node('div', 'pick-info');
    info.append(node('h4', '', burger.name), node('p', '', burger.location), node('p', 'tasting-note', burger.note));
    info.append(burger.maps ? externalLink('Open in Google Maps', burger.maps) : node('span', 'map-pending', 'Map link coming soon'));
    li.append(info);
    return li;
  }));
}

function renderProjects(projects) {
  if (!Array.isArray(projects) || !projects.length) return;
  const entries = projects.filter(project => project?.title && project?.description).map(project => {
    const article = node('article', 'project-entry');
    if (imageUrl(project.image)) {
      const image = node('img'); image.src = imageUrl(project.image); image.alt = project.imageAlt || `${project.title} project screenshot`; image.loading = 'lazy';
      image.addEventListener('error', () => image.remove(), { once: true }); article.append(image);
    }
    article.append(node('h3', '', project.title), node('p', '', project.description));
    if (project.contribution) article.append(node('p', '', project.contribution));
    if (project.outcome) article.append(node('p', '', project.outcome));
    if (Array.isArray(project.stack) && project.stack.length) article.append(node('p', 'project-stack', project.stack.join(' · ')));
    const links = node('div', 'project-links');
    if (project.privateSource) links.append(node('span', 'draft-label', 'Private repository'));
    else if (webUrl(project.sourceUrl)) links.append(externalLink('Source code', webUrl(project.sourceUrl)));
    if (webUrl(project.demoUrl)) links.append(externalLink(project.demoLabel || 'Live project', webUrl(project.demoUrl)));
    article.append(links);
    return article;
  });
  if (entries.length) document.querySelector('#projects').replaceChildren(...entries);
}

async function loadContent() {
  try {
    const response = await fetch('./content/site-content.json');
    if (!response.ok) throw new Error(`Content request: ${response.status}`);
    const content = await response.json();
    if (content.bio) document.querySelector('#bio').textContent = content.bio;
    const github = webUrl(content.githubUrl);
    if (github) document.querySelectorAll('a[href="https://github.com/zw05"]').forEach(link => { link.href = github; });
    renderProjects(content.projects);
    renderBurgers(content.burgers);
    const contact = document.querySelector('#contact-links');
    if (typeof content.email === 'string' && /^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(content.email)) {
      const email = node('a', 'text-link', 'Say hello'); email.href = `mailto:${content.email}`; contact.append(email);
    }
    const linkedin = webUrl(content.linkedinUrl);
    if (linkedin) document.querySelector('#contact-linkedin').href = linkedin;
    const resume = imageUrl(content.resumeUrl);
    if (resume) contact.append(externalLink('Resume', resume));
  } catch (error) {
    // The complete static page stays readable if editable content is unavailable.
    console.warn('Using portfolio placeholders because editable content could not be loaded.', error);
  }
}
loadContent();

const ticket = document.querySelector('#guest-check');
const trigger = document.querySelector('.ticket-trigger');
trigger.hidden = false;
trigger.addEventListener('click', () => ticket.showModal());
ticket.querySelector('.close-ticket').addEventListener('click', () => ticket.close());
ticket.addEventListener('click', event => {
  if (event.target === ticket) ticket.close();
});

const form = document.querySelector('#recommendation-form');
const receipt = document.querySelector('#receipt');
const submit = form.querySelector('button');
const errorMessage = form.querySelector('[role="alert"]');
const ticketFields = form.querySelectorAll('input, textarea');
let bell;
function ringBell() {
  if (bell?.state !== 'running') return;
  const tone = bell.createOscillator();
  const volume = bell.createGain();
  tone.frequency.value = 1175;
  volume.gain.setValueAtTime(0.07, bell.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.0001, bell.currentTime + 0.6);
  tone.connect(volume).connect(bell.destination);
  tone.start();
  tone.stop(bell.currentTime + 0.6);
}
let ticketId;
form.addEventListener('input', () => { ticketId = undefined; });
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  for (const field of form.querySelectorAll('[required]')) {
    if (!field.value.trim()) {
      errorMessage.textContent = 'Please fill in the required fields.';
      field.focus();
      return;
    }
  }
  try {
    bell ??= new AudioContext();
    bell.resume().catch(() => {});
  } catch { /* A visual receipt works when audio is unavailable. */ }
  ticketId ??= crypto.randomUUID();
  const number = String(parseInt(ticketId.slice(0, 8), 16) % 10000).padStart(4, '0');
  const entry = new FormData(form);
  entry.set('ticketId', ticketId);
  entry.set('subject', 'Burger Shack recommendation #' + number);
  ticketFields.forEach(field => { field.readOnly = true; });
  submit.disabled = true;
  submit.textContent = 'Sending…';
  errorMessage.textContent = '';
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: entry,
      redirect: 'error',
      signal: AbortSignal.timeout(12000)
    });
    if (response.status === 429) {
      errorMessage.textContent = 'The kitchen is busy. Try again in a minute.';
      return;
    }
    if (!response.ok) throw new Error('Submission failed');
    receipt.querySelector('p').textContent =
      `Ticket #${number} · Thanks for recommending ${entry.get('dish').trim()} at ${entry.get('restaurant').trim()}!`;
    form.hidden = true;
    receipt.hidden = false;
    receipt.focus();
    try { ringBell(); } catch { /* The receipt already confirms delivery. */ }
  } catch {
    errorMessage.textContent = 'Couldn’t confirm your order. Your details are still here. Please try again.';
  } finally {
    ticketFields.forEach(field => { field.readOnly = false; });
    submit.disabled = false;
    submit.textContent = 'Send to kitchen';
  }
});
receipt.querySelector('button').addEventListener('click', () => {
  form.reset();
  ticketId = undefined;
  receipt.hidden = true;
  form.hidden = false;
  form.elements.restaurant.focus();
});
