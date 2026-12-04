'use strict';

const products = [
  {id:'mug', name:'Everyday Ceramic Mug', category:'Tableware', photo:'mug', price:650, keywords:'coffee tea cup', description:'A plain white ceramic mug with a glossy finish and a generous rounded handle.'},
  {id:'chronograph', name:'Steel Chronograph', category:'Accessories', photo:'watch', price:6950, keywords:'jewellery', description:'A chronograph watch with a dark multi-dial face and brushed steel bracelet. A substantial finishing piece for the everyday.'},
  {id:'planter', name:'Mint Ceramic Planter', category:'Living', photo:'planter', price:850, keywords:'home decor plant pot', description:'A soft mint pot paired with a compact succulent. A home décor accent for a sunny sill or a corner of your desk.'},
  {id:'shoulder-bag', name:'Floral Chain Bag', category:'Accessories', photo:'bag', price:2450, keywords:'handbags purse', description:'A structured handbag with a blue floral print, silver-tone chain and front clasp.'},
  {id:'chair', name:'Upholstered Dining Chair', category:'Living', photo:'chair', price:5900, keywords:'furniture seat', description:'A tall curved back, grey woven upholstery and slim wooden legs make a quiet seat for the table or desk.'},
  {id:'journal', name:'Studio Spiral Journal', category:'Stationery', photo:'notebook', price:450, keywords:'notebook diary', description:'An open-flat spiral notebook for lists, early sketches and notes you want to keep close.'}
];
const categoryPhotos = {Living:'interior', Tableware:'mug', Accessories:'bag', Stationery:'notebook'};
const get = selector => document.querySelector(selector);
const money = amount => '₹' + amount.toLocaleString('en-IN');
const src = photo => 'assets/' + photo + '.webp';
const storageKey = 'hinexus.terra.bag.v1';
let cart = {};
let query = '';
let toastTimer;

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    return Object.fromEntries(products.filter(product => Number.isInteger(saved[product.id]) &&
      saved[product.id] > 0 && saved[product.id] <= 99).map(product => [product.id, saved[product.id]]));
  } catch { return {}; }
}

// Scroll only this storefront. Links, hashes and scrollIntoView would also move the
// HiNexus page around the frame and add entries to the browser's back button.
function jump(selector) {
  window.scrollTo({top: get(selector).getBoundingClientRect().top + window.scrollY});
}

function showToast(message) {
  get('#toast').textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { get('#toast').textContent = ''; }, 1800);
}

function changeQuantity(id, value) {
  if (!products.some(product => product.id === id)) return;
  if (value <= 0) delete cart[id];
  else cart[id] = Math.min(value, 99);
  try { localStorage.setItem(storageKey, JSON.stringify(cart)); } catch { /* The current session still has its bag. */ }
  renderBag();
}

function addProduct(id) {
  if ((cart[id] || 0) >= 99) {
    showToast('Maximum quantity reached.');
    return;
  }
  changeQuantity(id, (cart[id] || 0) + 1);
  showToast('Added to your bag');
}

function renderBag() {
  let total = 0;
  let count = 0;
  get('#cart-items').innerHTML = products.filter(p => cart[p.id]).map(p => {
    const qty = cart[p.id];
    count += qty;
    total += qty * p.price;
    return '<article class="cart-line"><img src="' + src(p.photo) + '" alt=""><div><h3>' + p.name +
      '</h3><p class="price">' + money(p.price) + ' each</p><div class="qty">' +
      '<button data-minus="' + p.id + '" aria-label="Decrease ' + p.name + ' quantity">−</button><span>' + qty + '</span>' +
      '<button data-plus="' + p.id + '" aria-label="Increase ' + p.name + ' quantity"' + (qty === 99 ? ' disabled' : '') + '>+</button>' +
      '<button class="remove" data-remove="' + p.id + '" aria-label="Remove ' + p.name + '">Remove</button></div></div></article>';
  }).join('') || '<p class="empty">Your bag is empty.</p>';
  get('#subtotal').textContent = money(total);
  get('#bag-number').textContent = count;
  get('#cart-toggle').setAttribute('aria-label','Open shopping bag, ' + count + ' items');
}

function showProducts() {
  const category = get('#filter').value;
  const clean = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const terms = clean(query.trim()).split(/\s+/).filter(Boolean);
  const matches = products.filter(p => (category === 'All' || p.category === category) &&
    terms.every(term => clean(p.name + ' ' + p.category + ' ' + p.keywords + ' ' + p.description).includes(term.replace(/ches$/, 'ch').replace(/s$/, ''))));
  get('#products').innerHTML = matches.map(p =>
    '<article class="product"><button class="product-photo" aria-label="Quick view ' + p.name + '" data-view="' + p.id +
    '"><img loading="lazy" src="' + src(p.photo) + '" alt="' + p.name + '"><span>Quick view</span></button><h3>' +
    p.name + '</h3><p class="price">' + money(p.price) + '</p><button class="text-button" data-add="' + p.id +
    '" aria-label="Add ' + p.name + ' to bag">Add to bag</button></article>').join('');
  const filtered = Boolean(query || category !== 'All');
  get('#reset').hidden = !filtered;
  get('#result-note').textContent = !matches.length ? 'No matching products. Try another search or category.' :
    filtered ? matches.length + (matches.length === 1 ? ' product' : ' products') + (query ? ' matching “' + query + '”' : '') : '';
}

function chooseCategory(category) {
  get('#filter').value = category;
  get('#query').value = query = '';
  showProducts();
}

function quickView(id) {
  const p = products.find(item => item.id === id);
  get('#quick-content').innerHTML = '<img src="' + src(p.photo) + '" alt="' + p.name + '"><div><h2 id="quick-title">' +
    p.name + '</h2><p>' + money(p.price) + '</p><p>' + p.description + '</p><button class="button" data-quick-add="' +
    p.id + '">Add to bag</button></div>';
  get('#quick').showModal();
}

for (const [category, photo] of Object.entries(categoryPhotos)) {
  get('#filter').add(new Option(category, category));
  const button = document.createElement('button');
  button.innerHTML = '<img loading="lazy" src="' + src(photo) + '" alt=""><span>' + category + '</span>';
  button.addEventListener('click', () => { chooseCategory(category); jump('#shop'); });
  get('#categories').append(button);
}
get('#filter').addEventListener('change', showProducts);
get('#reset').addEventListener('click', () => chooseCategory('All'));
document.querySelectorAll('[data-all]').forEach(link => link.addEventListener('click', () => chooseCategory('All')));
get('#shop-living').addEventListener('click', () => { chooseCategory('Living'); jump('#shop'); });
get('#search-toggle').addEventListener('click', () => {
  const panel = get('#search-panel');
  panel.hidden = !panel.hidden;
  get('#search-toggle').setAttribute('aria-expanded', String(!panel.hidden));
  if (!panel.hidden) get('#query').focus({preventScroll: true});
});
get('#search-panel').addEventListener('submit', event => {
  event.preventDefault();
  query = get('#query').value.trim();
  get('#filter').value = 'All';
  showProducts();
  jump('#shop');
});
get('#cart-toggle').addEventListener('click', () => get('#cart').showModal());
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  event.preventDefault();
  jump(link.getAttribute('href'));
});
document.addEventListener('click', event => {
  const target = event.target.closest('button');
  if (!target) return;
  const action = target.dataset;
  if ('close' in action) target.closest('dialog').close();
  if (action.view) quickView(action.view);
  if (action.add) addProduct(action.add);
  if (action.quickAdd) {
    get('#quick').close();
    addProduct(action.quickAdd);
    get('#cart').showModal();
  }
  const id = action.plus || action.minus || action.remove;
  if (id) {
    const restore = action.minus ? 'minus' : action.plus ? 'plus' : 'remove';
    changeQuantity(id, action.remove ? 0 : cart[id] + (action.plus ? 1 : -1));
    (get('[data-' + restore + '="' + id + '"]:not(:disabled)') || get('#cart .dialog-head button')).focus();
  }
});
window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) { cart = readCart(); renderBag(); }
});
cart = readCart();
renderBag();
showProducts();
