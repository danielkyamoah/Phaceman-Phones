const defaults = [
  { name: 'iPhone 15 Pro', category: 'iPhone', price: 'GH₵ 8,499', image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=700&q=85' },
  { name: 'Apple Watch Series 9', category: 'Watch', price: 'GH₵ 5,299', image: 'https://images.unsplash.com/photo-1434493789847-2f02dc6ca35d?auto=format&fit=crop&w=700&q=85' },
  { name: 'AirPods Pro', category: 'AirPods', price: 'GH₵ 2,199', image: 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=700&q=85' },
  { name: '20W USB-C Charger', category: 'Accessories', price: 'GH₵ 349', image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=700&q=85' }
];

let products = JSON.parse(localStorage.getItem('phacemanProducts') || 'null') || defaults;
const grid = document.getElementById('productGrid');

function displayCategory(category) {
  return category === 'Accessories' ? 'Laptops' : category;
}

async function loadOnlineProducts() {
  try {
    const response = await fetch('/api/products', { cache: 'no-store' });
    if (!response.ok) return;
    const result = await response.json();
    if (Array.isArray(result.products) && result.products.length > 0) {
      products = result.products;
      localStorage.setItem('phacemanProducts', JSON.stringify(products));
      render(products);
      updateSearchResults();
    }
  } catch (error) {
    console.error('Unable to load products:', error);
  }
}
loadOnlineProducts();
setInterval(loadOnlineProducts, 10000);

function render(items) {
  items = items.slice(0, 4);
  grid.innerHTML = items.map((product, index) => `
    <article class="product-card">
      <div class="product-image">${product.video
      ? `<video src="${product.video}" controls playsinline preload="metadata" aria-label="${product.name} video"></video>`
      : `<img src="${product.image}" alt="${product.name}" loading="lazy">`}</div>
      <div class="product-info"><small>${escapeProductText(displayCategory(product.category))}</small><h3>${escapeProductText(product.name)}</h3>${product.category === 'Falaa Deals' ? `<div class="falaa-details"><strong>${escapeProductText(product.condition || 'Second-hand')}</strong>${product.details ? `<span>${escapeProductText(product.details)}</span>` : ''}</div>` : ''}<div class="price-row"><strong>${escapeProductText(product.price)}</strong><button class="add-button" aria-label="Add ${escapeProductText(product.name)} to cart" data-add-cart="${products.indexOf(product)}">+</button></div></div>
    </article>`).join('') || '<p class="no-results">No products found.</p>';
}
render(products);

const catalogModal = document.getElementById('catalogModal');
const catalogGrid = document.getElementById('catalogGrid');
const catalogTabs = document.getElementById('catalogTabs');
const catalogModalTitle = document.getElementById('catalogModalTitle');

function escapeProductText(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function renderCatalog(category = 'All') {
  const categories = ['All', 'Falaa Deals', 'iPhone', 'Laptops', 'Watch', 'AirPods'];
  catalogTabs.innerHTML = categories.map(item => `
    <button type="button" class="catalog-tab ${item === category ? 'active' : ''}" data-catalog-category="${escapeProductText(item)}">${escapeProductText(item)}</button>
  `).join('');

  const items = category === 'All' ? products : products.filter(product => displayCategory(product.category) === category);
  catalogModalTitle.textContent = category === 'All' ? 'All products' : category;
  catalogGrid.innerHTML = items.map(product => {
    const details = escapeProductText(product.details || 'No additional faults or usage details listed.');
    const condition = escapeProductText(product.condition || 'Standard product');
    const media = product.video
      ? `<video src="${escapeProductText(product.video)}" controls playsinline preload="metadata"></video>`
      : `<img src="${escapeProductText(product.image || 'assets/flyer.png')}" alt="${escapeProductText(product.name)}" loading="lazy">`;

    return `
      <article class="catalog-detail-card">
        <div class="catalog-detail-media">${media}</div>
        <div class="catalog-detail-copy">
          <small>${escapeProductText(displayCategory(product.category))}</small>
          <h3>${escapeProductText(product.name)}</h3>
          ${product.category === 'Falaa Deals' ? `<dl><div><dt>Condition</dt><dd>${condition}</dd></div><div><dt>Details / faults</dt><dd>${details}</dd></div></dl>` : ''}
          <div class="catalog-detail-footer">
            <strong>${escapeProductText(product.price)}</strong>
            <button type="button" class="add-button" aria-label="Add ${escapeProductText(product.name)} to cart" data-add-cart="${products.indexOf(product)}">+</button>
          </div>
        </div>
      </article>`;
  }).join('') || '<p class="no-results">No products found in this category.</p>';

  catalogTabs.querySelectorAll('[data-catalog-category]').forEach(tab => {
    tab.addEventListener('click', () => renderCatalog(tab.dataset.catalogCategory));
  });
}

function openCatalog() {
  renderCatalog('All');
  catalogModal.classList.add('open');
  catalogModal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('catalog-open');
}

function closeCatalog() {
  catalogModal.classList.remove('open');
  catalogModal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('catalog-open');
}

window.placeCatalogOrder = (name) => {
  closeCatalog();
  placeOrder(name);
};

document.getElementById('viewAllProducts')?.addEventListener('click', event => {
  event.preventDefault();
  openCatalog();
});
document.getElementById('closeCatalogModal')?.addEventListener('click', closeCatalog);
catalogModal?.addEventListener('click', event => {
  if (event.target === catalogModal) closeCatalog();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && catalogModal?.classList.contains('open')) closeCatalog();
});

const cartModal = document.getElementById('cartModal');
const cartItems = document.getElementById('cartItems');
const checkoutCart = document.getElementById('checkoutCart');
let cart = JSON.parse(localStorage.getItem('phacemanCart') || '[]');
let cartCheckout = false;
let cartNoticeTimer;

function cartPrice(price) {
  const amount = String(price || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  return amount ? Number(amount[0]) : 0;
}

function formatCartPrice(amount) {
  return `GH₵ ${amount.toLocaleString('en-GH', { maximumFractionDigits: 2 })}`;
}

function cartTotal() {
  return cart.reduce((sum, item) => sum + cartPrice(item.price) * item.quantity, 0);
}

function saveCart() {
  localStorage.setItem('phacemanCart', JSON.stringify(cart));
  renderCart();
}

function renderCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  document.getElementById('cartCount').textContent = count;
  document.getElementById('catalogCartCount').textContent = count;
  cartItems.replaceChildren();
  if (!cart.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Your cart is empty. Add products using the + buttons.';
    cartItems.append(empty);
  }
  cart.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'cart-item';
    const description = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = item.name;
    const price = document.createElement('small');
    price.textContent = formatCartPrice(cartPrice(item.price) * item.quantity);
    description.append(name, price);
    const controls = document.createElement('div');
    controls.className = 'cart-quantity';
    const makeButton = (label, text, action) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', label);
      button.textContent = text;
      button.addEventListener('click', action);
      return button;
    };
    controls.append(
      makeButton(`Decrease ${item.name} quantity`, '−', () => {
        if (--item.quantity <= 0) cart.splice(index, 1);
        saveCart();
      }),
      document.createTextNode(String(item.quantity)),
      makeButton(`Increase ${item.name} quantity`, '+', () => {
        item.quantity = Math.min(99, item.quantity + 1);
        saveCart();
      }),
      makeButton(`Remove ${item.name}`, '×', () => {
        cart.splice(index, 1);
        saveCart();
      })
    );
    row.append(description, controls);
    cartItems.append(row);
  });
  document.getElementById('cartTotal').textContent = `Total: ${formatCartPrice(cartTotal())}`;
  checkoutCart.disabled = !cart.length;
}

function addToCart(product) {
  if (!product) return;
  const existing = cart.find(item => item.name === product.name &&
    item.category === product.category && item.price === product.price);
  if (existing) existing.quantity = Math.min(99, existing.quantity + 1);
  else cart.push({ name: product.name, category: product.category, price: product.price, quantity: 1 });
  saveCart();
  const notice = document.getElementById('cartNotice');
  notice.textContent = `${product.name} added to cart.`;
  notice.classList.add('visible');
  clearTimeout(cartNoticeTimer);
  cartNoticeTimer = setTimeout(() => notice.classList.remove('visible'), 2200);
}

function openCart() {
  closeCatalog();
  renderCart();
  cartModal.classList.add('open');
  cartModal.setAttribute('aria-hidden', 'false');
  document.getElementById('closeCartModal').focus();
}

function closeCart() {
  cartModal.classList.remove('open');
  cartModal.setAttribute('aria-hidden', 'true');
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-add-cart]');
  if (button) addToCart(products[Number(button.dataset.addCart)]);
});
document.getElementById('cartButton').addEventListener('click', openCart);
document.getElementById('catalogCartButton').addEventListener('click', openCart);
document.getElementById('closeCartModal').addEventListener('click', closeCart);
cartModal.addEventListener('click', event => {
  if (event.target === cartModal) closeCart();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && cartModal.classList.contains('open')) closeCart();
});
checkoutCart.addEventListener('click', () => {
  if (!cart.length) return;
  const lines = cart.map(item => `${item.quantity} × ${item.name} (${formatCartPrice(cartPrice(item.price) * item.quantity)})`);
  pendingOrderProduct = {
    name: lines.join('; '),
    category: 'Cart',
    price: formatCartPrice(cartTotal())
  };
  cartCheckout = true;
  closeCart();
  document.getElementById('orderProductSummary').textContent = `${lines.join('\n')}\nTotal: ${pendingOrderProduct.price}`;
  document.getElementById('orderModal').classList.add('open');
  document.getElementById('orderModal').setAttribute('aria-hidden', 'false');
  document.getElementById('customerName').focus();
});
renderCart();

let pendingOrderProduct = null;

window.placeOrder = (identifier) => {
  cartCheckout = false;
  pendingOrderProduct = typeof identifier === 'number'
    ? products[identifier]
    : products.find(item => item.name === identifier);
  if (!pendingOrderProduct) return;

  document.getElementById('orderProductSummary').textContent = `${pendingOrderProduct.name} — ${pendingOrderProduct.price}`;
  document.getElementById('orderModal').classList.add('open');
  document.getElementById('orderModal').setAttribute('aria-hidden', 'false');
  document.getElementById('customerName').focus();
};

const closeOrderModal = () => {
  document.getElementById('orderModal').classList.remove('open');
  document.getElementById('orderModal').setAttribute('aria-hidden', 'true');
};

document.getElementById('closeOrderModal')?.addEventListener('click', closeOrderModal);
document.getElementById('orderModal')?.addEventListener('click', (event) => {
  if (event.target === event.currentTarget) closeOrderModal();
});

document.getElementById('orderForm')?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!pendingOrderProduct) return;

  const submitButton = event.currentTarget.querySelector('[type="submit"]');
  const data = new FormData(event.currentTarget);
  const customer = {
    name: data.get('customerName').trim(),
    phone: data.get('customerPhone').trim(),
    location: data.get('customerLocation').trim()
  };

  const order = {
    id: Date.now(),
    name: pendingOrderProduct.name,
    category: pendingOrderProduct.category,
    price: pendingOrderProduct.price,
    status: 'New',
    date: new Date().toISOString(),
    customer
  };

  const message = encodeURIComponent(`Hello PHACEMAN iCarePro, I would like to order\n${pendingOrderProduct.name}\nTotal: ${pendingOrderProduct.price}\n\nCustomer: ${customer.name}\nPhone: ${customer.phone}\nLocation: ${customer.location}`);

  closeOrderModal();
  event.currentTarget.reset();
  submitButton.disabled = false;
  submitButton.textContent = 'Place order on WhatsApp';

  if (cartCheckout) {
    cart = [];
    saveCart();
    cartCheckout = false;
  }

  const orders = JSON.parse(localStorage.getItem('phacemanOrders') || '[]');
  orders.unshift(order);
  localStorage.setItem('phacemanOrders', JSON.stringify(orders));
  window.dispatchEvent(new StorageEvent('storage', { key: 'phacemanOrders', newValue: JSON.stringify(orders) }));

  fetch('/api/orders', {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      productName: pendingOrderProduct.name,
      category: pendingOrderProduct.category,
      price: pendingOrderProduct.price,
      customerName: customer.name,
      customerPhone: customer.phone,
      customerLocation: customer.location
    })
  }).then(async (response) => {
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error || 'Could not save the order online.');
    }
  }).catch((error) => {
    console.error(error);
  });

  window.location.href = `https://wa.me/233572797710?text=${message}`;
});

document.querySelectorAll('.category').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.category').forEach(b => b.classList.remove('active'));
  button.classList.add('active');
  const category = button.dataset.category;
  render(category === 'All' ? products : products.filter(p => displayCategory(p.category) === category));
}));

const searchPanel = document.getElementById('searchPanel');
const searchInput = document.getElementById('searchInput');
const searchButton = document.getElementById('searchButton');
const searchResults = document.getElementById('searchResults');
const searchStatus = document.getElementById('searchStatus');
const searchResultList = document.getElementById('searchResultList');

function updateSearchResults() {
  const terms = searchInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  searchResults.hidden = terms.length === 0;
  searchResultList.replaceChildren();
  if (!terms.length) {
    searchStatus.textContent = '';
    return;
  }

  const categoryKeywords = { iPhone: 'iPhones', Watch: 'Apple Watch watches' };
  const matches = products.filter(product => {
    const text = [product.name, product.category, displayCategory(product.category),
      categoryKeywords[product.category], product.price, product.condition, product.details].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  searchStatus.textContent = matches.length
    ? `${matches.length} product${matches.length === 1 ? '' : 's'} found`
    : 'No products found. Try another search.';

  matches.forEach(product => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'search-result';
    const name = document.createElement('span');
    name.textContent = product.name;
    const price = document.createElement('strong');
    price.textContent = product.price;
    button.append(name, price);
    button.addEventListener('click', () => {
      addToCart(product);
    });
    searchResultList.append(button);
  });
}

function closeSearchPanel() {
  searchPanel.classList.remove('open');
  searchButton.setAttribute('aria-expanded', 'false');
  searchInput.value = '';
  updateSearchResults();
}

searchButton?.addEventListener('click', () => {
  if (searchPanel.classList.contains('open')) {
    closeSearchPanel();
  } else {
    searchPanel.classList.add('open');
    searchButton.setAttribute('aria-expanded', 'true');
    searchInput.focus();
  }
});
document.getElementById('closeSearch')?.addEventListener('click', closeSearchPanel);
searchInput?.addEventListener('input', updateSearchResults);
searchPanel?.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeSearchPanel();
    searchButton.focus();
  }
  if (event.key === 'Enter' && event.target === searchInput) {
    searchResultList.querySelector('button')?.focus();
  }
});

window.addEventListener('storage', (event) => {
  if (event.key === 'phacemanProducts') {
    products = JSON.parse(event.newValue || 'null') || defaults;
    render(products);
    updateSearchResults();
  }
});

const revealObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px' })
  : null;

function setupReveal(root = document) {
  root.querySelectorAll('.categories, .section-heading, .product-card, .info-strip, footer').forEach((element, index) => {
    element.classList.add('reveal');
    element.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`;
    if (revealObserver) revealObserver.observe(element);
    else element.classList.add('is-visible');
  });
}

setupReveal();

const originalRender = render;
render = function (items) {
  originalRender(items);
  setupReveal(document.getElementById('productGrid'));
};
render(products);

const loanDefaults = window.PHACEMAN_LOAN_DEFAULTS;

let loanPlans = JSON.parse(localStorage.getItem('phacemanLoanPlans') || 'null') || loanDefaults;
if (!localStorage.getItem('phacemanLoanPlans')) {
  localStorage.setItem('phacemanLoanPlans', JSON.stringify(loanPlans));
}

function renderLoanTable(planKey) {
  const container = document.getElementById('loanPricing');
  if (!container) return;
  const rows = loanPlans[planKey].map(row => `
    <tr><td>${row[0]}</td><td><strong>${row[1]}</strong></td><td>${row[2]}</td><td>${row[3]}</td></tr>`).join('');
  const weekly = planKey === 'fresh-box' ? 'Weekly Payment' : planKey === 'standard' ? 'Monthly Payment' : 'Weekly Payment';
  container.innerHTML = `
    <div class="loan-table-wrap">
      <table class="loan-table">
        <thead><tr><th>Model</th><th>Price (GH₵)</th><th>Downpayment (GH₵)</th><th>${weekly} (GH₵)</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="loan-note">Prices shown are in Ghana cedis. Contact us to confirm availability and financing terms.</p>`;
}

document.querySelectorAll('.loan-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.loan-tab').forEach(item => item.classList.remove('active'));
    tab.classList.add('active');
    renderLoanTable(tab.dataset.loan);
  });
});
renderLoanTable('standard');

window.addEventListener('storage', (event) => {
  if (event.key === 'phacemanLoanPlans') {
    loanPlans = JSON.parse(event.newValue || 'null') || loanDefaults;
    const activeTab = document.querySelector('.loan-tab.active');
    renderLoanTable(activeTab?.dataset.loan || 'standard');
  }
});
