const byId = (id) => document.getElementById(id);
const stage = byId('stage');
const viewerSlot = byId('viewer-slot');
const photo = byId('stage-image');
const stageMode = byId('stage-mode');
const message = byId('stage-message');
const toolbar = byId('toolbar');
const galleryHint = byId('gallery-hint');
const photoTab = byId('photo-tab');
const modelTab = byId('model-tab');
const openViewer = byId('open-viewer');
const spin = byId('spin-view');
const fullscreen = byId('fullscreen');
const title = byId('product-name');
const catalog = byId('catalog-list');
const template = byId('product-card');

const products = [
  {
    id: 'rowenger-wd-942',
    name: 'Rowenger WD-942',
    titleLines: ['Rowenger', 'WD-942'],
    description: 'Metal ızgaralı, beyaz saplı ve şarj standlı elektrikli sivrisinek raketi.',
    path: './assets/rowenger-wd-942.glb',
    image: './assets/rowenger-wd-942.png',
    imageAlt: 'Beyaz standında, gümüş renkli ızgarasıyla Rowenger WD-942 raketi',
    bytes: 604956,
    orbit: '3deg 80deg 118%',
    orientation: '0deg 7deg 0deg',
    exposure: '0.98',
    shadow: '0.65',
    shadowSoftness: '0.9',
  },
];
const defaultOrbit = '30deg 75deg 115%';
const rotationRate = '6deg';
const cameraKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'];
const loadingText = '3B model yükleniyor…';
const viewerLabels = {
  'interaction-prompt': 'Modeli fareyle, dokunarak veya yön tuşlarıyla döndürebilirsiniz.',
  front: 'Önden görünüm',
  back: 'Arkadan görünüm',
  left: 'Soldan görünüm',
  right: 'Sağdan görünüm',
  'upper-front': 'Üstten ön görünüm',
  'upper-back': 'Üstten arka görünüm',
  'upper-left': 'Üstten sol görünüm',
  'upper-right': 'Üstten sağ görünüm',
  'lower-front': 'Alttan ön görünüm',
  'lower-back': 'Alttan arka görünüm',
  'lower-left': 'Alttan sol görünüm',
  'lower-right': 'Alttan sağ görünüm',
};
const sizeFormat = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
let active = products[0];
let viewer = null;
let requestedView = 'model';
let ready = false;

function fileSize(bytes) {
  return bytes < 1024 ** 2 ? `${Math.ceil(bytes / 1024)} KB` : `${sizeFormat.format(bytes / 1024 ** 2)} MB`;
}

function syncSpinControl() {
  const rotating = viewer.autoRotate;
  spin.setAttribute('aria-pressed', String(rotating));
  spin.title = rotating ? 'Otomatik döndürmeyi durdur' : 'Otomatik döndürmeyi başlat';
  spin.textContent = rotating ? 'Ⅱ' : '⟳';
}

function stopAutoRotation() {
  if (!viewer?.autoRotate) return;
  viewer.autoRotate = false;
  syncSpinControl();
}

function updateGallery(state, text = '') {
  stage.dataset.view = state;
  stageMode.textContent = state === 'photo' ? 'Görsel' : '3B görünüm';
  photo.hidden = state !== 'photo';
  viewerSlot.hidden = state === 'photo';
  message.hidden = !text;
  message.textContent = text;
  toolbar.hidden = state !== 'model';
  galleryHint.hidden = state !== 'model';
  photoTab.setAttribute('aria-pressed', String(state === 'photo'));
  modelTab.setAttribute('aria-pressed', String(state !== 'photo'));
  if (state === 'model') syncSpinControl();
}

function resetCamera() {
  if (!ready) return;
  viewer.resetTurntableRotation();
  viewer.cameraOrbit = active.orbit || defaultOrbit;
  viewer.cameraTarget = 'auto auto auto';
  viewer.fieldOfView = 'auto';
  viewer.jumpCameraToGoal();
}

async function showModel() {
  requestedView = 'model';
  if (ready) {
    updateGallery('model');
    return;
  }
  if (viewer) {
    updateGallery('loading', loadingText);
    return;
  }

  const model = document.createElement('model-viewer');
  const product = active;
  viewer = model;
  model.setAttribute('camera-controls', '');
  model.setAttribute('camera-orbit', product.orbit || defaultOrbit);
  model.setAttribute('orientation', product.orientation || '0deg 0deg 0deg');
  model.setAttribute('interaction-prompt', 'none');
  model.setAttribute('touch-action', 'none');
  model.setAttribute('loading', 'eager');
  model.setAttribute('auto-rotate', '');
  model.setAttribute('auto-rotate-delay', '0');
  model.setAttribute('rotation-per-second', rotationRate);
  model.setAttribute('alt', `${product.name} etkileşimli 3B modeli`);
  model.setAttribute('a11y', JSON.stringify(viewerLabels));
  model.setAttribute('shadow-intensity', product.shadow || '0.27');
  if (product.shadowSoftness) model.setAttribute('shadow-softness', product.shadowSoftness);
  model.setAttribute('exposure', product.exposure || '1.1');

  const showError = (text) => {
    if (viewer !== model) return;
    model.remove();
    viewer = null;
    ready = false;
    if (requestedView === 'model') updateGallery('error', text);
  };
  model.addEventListener('load', () => {
    if (viewer !== model) return;
    ready = true;
    if (requestedView === 'model') updateGallery('model');
  }, { once: true });
  model.addEventListener('pointerdown', stopAutoRotation);
  model.addEventListener('wheel', stopAutoRotation, { passive: true });
  model.addEventListener('keydown', (event) => {
    if (cameraKeys.includes(event.key)) stopAutoRotation();
  });
  model.addEventListener('error', (event) => {
    const noWebGL = event.detail?.type === 'webglcontextlost';
    showError(noWebGL ? 'Tarayıcının 3B grafik bağlantısı kesildi. Modeli yeniden açmayı deneyin.' : '3B model açılamadı. Lütfen tekrar deneyin.');
  });
  updateGallery('loading', loadingText);

  const timeout = setTimeout(() => {
    showError('3B görünüm başlatılamadı. Modeli yeniden açmayı deneyin.');
  }, 8000);
  await customElements.whenDefined('model-viewer');
  clearTimeout(timeout);
  if (viewer !== model) return;
  try {
    model.src = product.path;
    viewerSlot.replaceChildren(model);
    const announcements = model.shadowRoot?.querySelector('[aria-label="Live announcements"]');
    announcements?.setAttribute('aria-label', 'Canlı bildirimler');
  } catch {
    showError('3B model açılamadı. Lütfen tekrar deneyin.');
  }
}

function showPhoto() {
  if (!active.image) return;
  requestedView = 'photo';
  updateGallery('photo');
}

function selectProduct(product) {
  if (active !== product) {
    viewer?.remove();
    viewer = null;
    ready = false;
    active = product;
  }
  title.textContent = product.name;
  title.classList.toggle('product-heading', Boolean(product.titleLines));
  if (product.titleLines) {
    title.replaceChildren(product.titleLines[0], document.createElement('br'), product.titleLines[1]);
  }
  const description = byId('product-description');
  description.textContent = product.description;
  description.hidden = !product.description;
  byId('product-size').textContent = fileSize(product.bytes);
  stage.dataset.product = product.id;
  photoTab.hidden = !product.image;
  if (product.image) {
    photo.src = product.image;
    photo.alt = product.imageAlt || `${product.name} görseli`;
  }
  showModel();
  catalog.querySelectorAll('.product-card').forEach((card) => {
    card.setAttribute('aria-pressed', String(card.dataset.product === product.id));
  });
}

function renderCatalog() {
  const items = products.map((product) => {
    const item = template.content.cloneNode(true);
    const card = item.querySelector('button');
    card.dataset.product = product.id;
    item.querySelector('.card-title').textContent = product.name;
    item.querySelector('.card-meta').textContent = `GLB · ${fileSize(product.bytes)}`;
    if (product.image) {
      const thumbnail = new Image(59, 59);
      thumbnail.src = product.image;
      thumbnail.alt = '';
      thumbnail.loading = 'lazy';
      item.querySelector('.card-image').replaceChildren(thumbnail);
    }
    card.addEventListener('click', () => {
      selectProduct(product);
      title.setAttribute('tabindex', '-1');
      title.focus({ preventScroll: true });
      scrollTo({ top: 0, behavior: 'instant' });
    });
    return item;
  });
  catalog.replaceChildren(...items);
  byId('catalog-count').textContent = `${products.length} model`;
}

function updateFullscreen() {
  const expanded = document.fullscreenElement === stage || stage.classList.contains('is-expanded');
  const label = expanded ? 'Tam ekrandan çık' : 'Tam ekran';
  fullscreen.title = label;
  fullscreen.setAttribute('aria-label', label);
  fullscreen.setAttribute('aria-pressed', String(expanded));
}

openViewer.addEventListener('click', () => {
  showModel();
  stage.focus({ preventScroll: true });
  stage.scrollIntoView({ block: 'nearest' });
});
modelTab.addEventListener('click', showModel);
photoTab.addEventListener('click', showPhoto);
for (const [id, amount] of [['zoom-in', 0.8], ['zoom-out', -0.8]]) {
  byId(id).addEventListener('click', () => {
    if (!ready) return;
    stopAutoRotation();
    viewer.zoom(amount);
  });
}
byId('reset-view').addEventListener('click', resetCamera);
spin.addEventListener('click', () => {
  if (!ready) return;
  viewer.autoRotate = !viewer.autoRotate;
  syncSpinControl();
});
fullscreen.addEventListener('click', async () => {
  if (document.fullscreenElement === stage) await document.exitFullscreen();
  else if (stage.classList.contains('is-expanded')) stage.classList.remove('is-expanded');
  else {
    try {
      await stage.requestFullscreen();
    } catch {
      stage.classList.add('is-expanded');
    }
  }
  updateFullscreen();
});
document.addEventListener('fullscreenchange', updateFullscreen);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && stage.classList.contains('is-expanded')) {
    stage.classList.remove('is-expanded');
    updateFullscreen();
  }
});

renderCatalog();
selectProduct(active);
