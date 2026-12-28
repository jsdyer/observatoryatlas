import {available, programs, provinces, bookings, costs, distance, origin, position,
  isPublic, matches, nearbyPins, nightfinderLink} from './model.mjs?v=sky';

const $ = id => document.getElementById(id);
const value = key => $(key).value;
const create = (tag, text) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
};
const {sites, featured, reviewed} = JSON.parse($('data').textContent);
const reviewDate = new Intl.DateTimeFormat('en-CA', {
  month:'short', day:'numeric', year:'numeric', timeZone:'UTC'
}).format(new Date(reviewed));
for (const [id,key,labels] of [['program','types',programs],['province','province',provinces],
                                 ['cost','cost',costs],['booking','booking',bookings]]) {
  for (const [k, title] of available(sites, key, labels)) {
    if (k !== 'none') $(id).add(new Option(title,k));
  }
}
let start = null, results = [], selected = null;
const city = site => site.city + ', ' + site.province;
const km = site => {
  const d = Math.round(distance(start,site));
  return d < 1 ? '<1 km' : d.toLocaleString('en-CA') + ' km';
};
function placeLink(site) {
  const url = new URL(location.href);
  url.hash = 'site-' + site.id;
  url.search = '';
  return url;
}
function updateDetail() {
  $('group').hidden = true;
  $('copied').hidden = true;
  $('index').textContent = (results.indexOf(selected)+1) + ' of ' + results.length;
  $('prev').disabled = $('next').disabled = results.length < 2;
  $('site-name').textContent = selected.name;
  $('place').textContent = city(selected).toUpperCase() + (start ? ' · ' + km(selected) : '');
  $('mpc').hidden = !selected.mpc;
  $('mpc').textContent = selected.mpc ? 'MPC ' + selected.mpc + ' ↗' : '';
  const sky = nightfinderLink(selected);
  $('sky').hidden = !sky;
  if (sky) $('sky').href = sky;
  else $('sky').removeAttribute('href');
  $('about').textContent = selected.about;
  $('plan').textContent = selected.plan;
  $('labels').replaceChildren(...[costs[selected.cost], bookings[selected.booking],
    ...selected.types.map(key => programs[key])].map(text=>create('span',text)));
  $('operator').textContent = (isPublic(selected) ? 'Check program' : 'See access rules') + ' ↗';
  $('operator').href = selected.source;
  $('extra').hidden = !selected.extra;
  if (selected.extra) $('extra').href = selected.extra;
  $('source').textContent = selected.operator + ' · Reviewed ' + reviewDate;
  $('pin-name').textContent = city(selected);
  $('map').setAttribute('aria-label', city(selected) + ' selected on a map of ' + results.length + ' matches. Use the Places list to change selection.');
  for (const el of $('places').children) {
    const active = el.dataset.id === selected.id;
    el.setAttribute('aria-pressed',active);
    if (active) {
      const panel = $('places');
      if (el.offsetTop < panel.scrollTop || el.offsetTop+el.offsetHeight > panel.scrollTop+panel.clientHeight) {
        panel.scrollTop = Math.max(0,el.offsetTop - 5);
      }
    }
  }
  for (const el of $('map').children) el.classList.toggle('highlight', el.dataset.id === selected.id);
}
function selectSite(site, focus = false) {
  selected = site;
  updateDetail();
  if (focus && matchMedia('(max-width:760px)').matches) {
    $('detail').focus({preventScroll:true});
    $('right').scrollIntoView({block:'start'});
  }
}
function render(preferred) {
  const filters = Object.fromEntries(['query','province','program','cost','booking'].map(k=>[k,value(k)]));
  results = matches(sites,{...filters,start});
  if (!start) results.sort((a,b)=>a.city.localeCompare(b.city,'en-CA'));
  const regions = new Set(results.map(r=>r.province));
  $('count').textContent = results.length + (results.length===1?' match':' matches')
    + (regions.size>1 ? ' · '+ regions.size+' provinces':'');
  $('order').textContent = start ? 'Nearest first' : 'By city';
  $('near').textContent = start ? 'Edit distance' : 'Sort by distance';
  $('empty').hidden = !!results.length;
  $('explorer').hidden = !results.length;
  const list = document.createDocumentFragment(), pins = document.createDocumentFragment();
  for (const site of results) {
    const button = create('button');
    button.dataset.id = site.id;
    const head = create('span');
    head.append(create('b', city(site)), create('small', start ? km(site) : costs[site.cost]));
    button.append(head,create('span',site.name));
    button.onclick = ()=>selectSite(site,true);
    list.append(button);
    const pin = create('i'), p = position(site);
    pin.dataset.id = site.id;
    pin.style.left = p.x*100 + '%';
    pin.style.top = p.y*100 + '%';
    pins.append(pin);
  }
  $('places').replaceChildren(list);
  $('map').replaceChildren(pins);
  if (results.length) selectSite(results.find(r=>r.id===preferred) || results[0]);
}
function openLink() {
  if (location.hash === '#sources') $('sources').open = true;
  const id = location.hash.replace(/^#site-/, '');
  const site = sites.find(r=>r.id===id);
  if (site) {
    $('filters').reset();
    if (!isPublic(site)) $('program').value = '';
    render(id);
    // A fragment names a data record, not a static element. Bring its card
    // into view even when the shared toolbar loads after the directory.
    $('detail').focus({preventScroll:true});
    $('right').scrollIntoView({block:'start'});
  }
}
$('filters').addEventListener('submit', e=>e.preventDefault());
$('filters').oninput = e => {
  const changed = e.target;
  if (changed.id==='program' && ['members','research'].includes(changed.value)) {
    $('cost').value = $('booking').value = '';
  }
  render(selected?.id);
};
$('filters').onreset = e=>{
  e.preventDefault();
  for (const id of ['query','province','booking','cost']) $(id).value = '';
  $('program').value = 'public';
  $('location').reset();
  start = null;
  showDistance(false);
  render(featured);
};
$('all').onclick = ()=>{
  $('filters').reset();
  $('program').value='';
  render(featured);
  $('query').focus();
};
function showDistance(show) {
  $('location').hidden=!show;
  $('near').setAttribute('aria-expanded',show);
}
$('near').onclick = ()=>{
  showDistance($('location').hidden);
  if (!$('location').hidden) $('lat').focus();
};
$('location').onsubmit = e=>{
  e.preventDefault();
  start = origin(value('lat'),value('lon'));
  showDistance(false);
  render();
  $('near').focus();
};
$('clear-distance').onclick = ()=>{
  start = null;
  $('location').reset();
  showDistance(false);
  render(selected?.id);
  $('near').focus();
};
$('prev').onclick = ()=>selectSite(results[(results.indexOf(selected)+results.length-1)%results.length]);
$('next').onclick = ()=>selectSite(results[(results.indexOf(selected)+1)%results.length]);
$('map').onclick = e=>{
  const r = $('map').getBoundingClientRect();
  const pins = nearbyPins(results,e.clientX-r.left,e.clientY-r.top,r.width,r.height);
  if (pins.length===1) selectSite(pins[0],true);
  else if (pins.length>1) {
    const choices=pins.map(site=>{
      const button = create('button',site.name+' · '+site.city);
      button.onclick = ()=>selectSite(site,true);
      return button;
    });
    $('group').replaceChildren(create('b','Choose a nearby listing'),...choices);
    $('group').hidden = false;
    choices[0].focus();
  } else $('group').hidden=true;
};
$('print').onclick=()=>window.print();
$('copy').onclick=async()=>{
  const link = placeLink(selected);
  try {
    await navigator.clipboard.writeText(link.href);
    $('copied').textContent='Copied the public place link.';
  } catch {
    const a = create('a',link.href);
    a.href=link.href;
    $('copied').replaceChildren('Copy this link manually · ',a);
  }
  $('copied').hidden=false;
};
document.querySelector('a[href="#sources"]').addEventListener('click',()=>{ $('sources').open=true; });
$('filters').hidden=false;
window.addEventListener('hashchange',openLink);
render(featured);
openLink();
