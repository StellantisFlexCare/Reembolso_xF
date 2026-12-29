// Seleção (marca -> modelo -> versão -> revisão) e cálculo do complemento.
// Depende de REIMBURSEMENT_DATA (data.js).

let currentResult = null; // { pn, value, pnFixo, ... } usado para copiar a LOP

// LOP (operação de mão de obra) fixa por marca usada na emissão da NF de serviços
// (constante de negócio — não vem da planilha). CJDR (Jeep/Ram) = 97756555; Fiat = 9910A10.
const BRAND_FIXED_PN = { Jeep: '97756555', Ram: '97756555', Fiat: '9910A10' };

// Instrução de lançamento da operação de mão de obra por marca, exibida no resultado.
const BRAND_OP_NOTE = {
  Fiat: 'Lance a operação de mão de obra 9910A10 com o número e o valor da fatura do cliente.',
  Jeep: 'Lance a operação de mão de obra 97756555 com 0 (zero) horas de trabalho, o número e o valor da fatura do cliente.',
  Ram: 'Lance a operação de mão de obra 97756555 com 0 (zero) horas de trabalho, o número e o valor da fatura do cliente.',
};

// ---- Helpers de moeda (pt-BR) ----
function formatCurrency(n) {
  return (n || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

// Converte a string mascarada "1.234,56" em número 1234.56
function parseCurrency(str) {
  if (!str) return NaN;
  const clean = String(str).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '');
  return clean === '' ? NaN : parseFloat(clean);
}

// ---- Acesso aos dados ----
function getBrand(name) {
  return REIMBURSEMENT_DATA.find(b => b.brand === name) || null;
}
function getModel(brandName, modelName) {
  const b = getBrand(brandName);
  return b ? b.models.find(m => m.model === modelName) || null : null;
}
function getVersion(brandName, modelName, versionId) {
  const m = getModel(brandName, modelName);
  return m ? m.versions.find(v => v.id === versionId) || null : null;
}

// ---- Preenchimento dos selects ----
const $ = id => document.getElementById(id);

function resetSelect(sel, placeholder, disabled = true) {
  sel.innerHTML = `<option value="" selected disabled>${placeholder}</option>`;
  sel.disabled = disabled;
}

function populateBrands() {
  const sel = $('brandSelect');
  sel.innerHTML = '<option value="" selected disabled>Selecione uma marca</option>';
  REIMBURSEMENT_DATA.forEach(b => {
    const o = document.createElement('option');
    o.value = b.brand;
    o.textContent = b.brand.toUpperCase();
    sel.appendChild(o);
  });
}

function showModelPhoto(model) {
  const card = $('modelPhotoCard');
  const img = $('modelPhoto');
  const label = $('modelPhotoLabel');
  if (!model || !model.photo) { card.classList.add('hidden'); return; }
  img.onerror = () => card.classList.add('hidden');
  img.onload = () => {
    card.classList.remove('hidden');
    retriggerAnim(img, 'car-in');
  };
  img.alt = model.model;
  label.textContent = model.model;
  img.src = `assets/img/models/${model.photo}.webp`;
}

function onBrandChange() {
  const brand = $('brandSelect').value;
  const modelSel = $('modelSelect');
  resetSelect(modelSel, 'Selecione o modelo', false);
  resetSelect($('versionSelect'), 'Selecione o modelo primeiro', true);
  resetSelect($('revisionSelect'), 'Selecione a versão primeiro', true);
  hideResult();
  showModelPhoto(null);
  $('versionYear').classList.add('hidden');

  // Takeover de marca: o tema aplica sempre que a marca está selecionada;
  // a intro em tela cheia ("a cena") toca só uma vez por marca (fica guardado).
  applyBrandTheme(brand);
  if (BRAND_TAKEOVER[brand] && !brandIntroSeen(brand)) {
    playBrandIntro(brand);
    markBrandIntroSeen(brand);
  }

  const b = getBrand(brand);
  if (!b) return;
  b.models.forEach(m => {
    const o = document.createElement('option');
    o.value = m.model;
    o.textContent = m.model;
    modelSel.appendChild(o);
  });
}

function onModelChange() {
  const brand = $('brandSelect').value;
  const model = $('modelSelect').value;
  const versionSel = $('versionSelect');
  resetSelect(versionSel, 'Selecione a versão', false);
  resetSelect($('revisionSelect'), 'Selecione a versão primeiro', true);
  hideResult();
  $('versionYear').classList.add('hidden');

  const m = getModel(brand, model);
  showModelPhoto(m);
  if (!m) return;
  m.versions.forEach(v => {
    const o = document.createElement('option');
    o.value = v.id;
    o.textContent = v.name;
    versionSel.appendChild(o);
  });
}

function onVersionChange() {
  const brand = $('brandSelect').value;
  const model = $('modelSelect').value;
  const versionId = $('versionSelect').value;
  const revSel = $('revisionSelect');
  resetSelect(revSel, 'Selecione a revisão', false);
  hideResult();

  const v = getVersion(brand, model, versionId);
  const yearEl = $('versionYear');
  if (!v) { yearEl.classList.add('hidden'); return; }

  if (v.year) {
    yearEl.textContent = `Ano-modelo: ${v.year}`;
    yearEl.classList.remove('hidden');
  } else {
    yearEl.classList.add('hidden');
  }

  v.revisions.forEach(r => {
    const o = document.createElement('option');
    o.value = String(r.n);
    o.textContent = r.label;
    revSel.appendChild(o);
  });
}

function onRevisionChange() {
  hideResult();
}

// ---- Takeover de marca (RAM / Jeep) ----
// Config por marca: classe do tema, classe de fundo da intro, emblema do
// cabeçalho e logo da intro em tela cheia. Para adicionar uma marca, basta
// uma entrada aqui + as cores em style.css (body.<tema> e #brandIntro.<fundo>).
const BRAND_TAKEOVER = {
  Ram: {
    theme: 'ram-theme',
    introBg: 'brand-ram',
    emblem: 'assets/img/ram-symbol.png',
    logo: 'assets/img/ram-logo.png',
  },
  Jeep: {
    theme: 'jeep-theme',
    introBg: 'brand-jeep',
    emblem: 'assets/img/jeep-logo.png',
    logo: 'assets/img/jeep-logo.png',
  },
  Fiat: {
    theme: 'fiat-theme',
    introBg: 'brand-fiat',
    emblem: 'assets/img/fiat-symbol.png',
    logo: 'assets/img/fiat-logo.png',
  },
};

// A intro daquela marca já foi vista NESTA visita? (sessionStorage: zera ao
// recarregar/abrir de novo, mas não repete ao trocar de marca na mesma sessão)
function brandIntroSeen(brand) {
  try { return sessionStorage.getItem('brandIntroSeen_' + brand) === '1'; }
  catch (e) { return false; }
}
function markBrandIntroSeen(brand) {
  try { sessionStorage.setItem('brandIntroSeen_' + brand, '1'); } catch (e) {}
}

// Liga o visual da marca (cabeçalho, cores e emblema no lugar da Stellantis),
// ou reverte ao padrão Stellantis quando a marca não tem takeover.
function applyBrandTheme(brand) {
  const cfg = BRAND_TAKEOVER[brand] || null;
  const body = document.body;
  Object.values(BRAND_TAKEOVER).forEach(c => body.classList.remove(c.theme));

  const stell = $('brandEmblem');
  const alt = $('brandEmblemAlt');
  if (cfg) {
    body.classList.add(cfg.theme);
    if (alt) {
      alt.src = cfg.emblem;
      alt.alt = brand;
      alt.style.visibility = '';
      alt.classList.remove('hidden');
    }
    if (stell) stell.classList.add('hidden');
  } else {
    if (alt) alt.classList.add('hidden');
    if (stell) stell.classList.remove('hidden');
  }
}

// ---- Intro de marca em tela cheia ----
// Toca o "reveal" da logo da marca. Clicar/tocar pula. Respeita
// prefers-reduced-motion.
function playBrandIntro(brand) {
  const cfg = BRAND_TAKEOVER[brand];
  const el = $('brandIntro');
  if (!cfg || !el) return;

  const img = $('brandIntroLogo');
  if (img) { img.src = cfg.logo; img.alt = brand; }

  // Recorta o brilho varrido pela silhueta do logo (sem borda retangular).
  const shine = $('brandShine');
  if (shine) {
    const m = `url('${cfg.logo}')`;
    shine.style.webkitMaskImage = m;
    shine.style.maskImage = m;
  }

  // fundo da marca
  Object.values(BRAND_TAKEOVER).forEach(c => el.classList.remove(c.introBg));
  el.classList.add(cfg.introBg);

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearTimeout(window.__brandIntroTimer);
  el.classList.remove('hidden', 'intro-out');
  void el.offsetWidth; // reinicia as animações
  el.classList.add('intro-in');

  const hold = reduce ? 900 : 2200;
  window.__brandIntroTimer = setTimeout(hideBrandIntro, hold);
}

function hideBrandIntro() {
  const el = $('brandIntro');
  if (!el || el.classList.contains('hidden')) return;
  clearTimeout(window.__brandIntroTimer);
  el.classList.add('intro-out');
  setTimeout(() => {
    el.classList.add('hidden');
    el.classList.remove('intro-in', 'intro-out');
  }, 420);
}

function hideResult() {
  $('resultSection').classList.add('hidden');
  const ph = $('resultPlaceholder');
  if (ph) ph.style.display = ''; // volta ao controle das classes (desktop mostra)
  currentResult = null;
}

// ---- Cálculo ----
function calcular() {
  const brand = $('brandSelect').value;
  const model = $('modelSelect').value;
  const versionId = $('versionSelect').value;
  const revN = $('revisionSelect').value;

  const v = getVersion(brand, model, versionId);
  if (!v) { showToast('Selecione marca, modelo e versão.', 'warn'); return; }
  const rev = v.revisions.find(r => String(r.n) === String(revN));
  if (!rev) { showToast('Selecione a revisão.', 'warn'); return; }

  const nf = parseCurrency($('nfValue').value);
  if (isNaN(nf) || nf <= 0) { showToast('Informe o valor de serviço no eSigi.', 'warn'); return; }

  if (!rev.pn) { showToast('Esta revisão não tem LOP na tabela.', 'warn'); return; }

  const tableValue = rev.value; // pode ser null (reembolso dos serviços, "valor da tabela")
  // Complemento = reembolso dos serviços (tabela) − valor de serviço no eSigi (informado).
  const complemento = tableValue == null ? null : tableValue - nf;

  // Efeito: botão entra em "Calculando..." e o resultado surge logo em seguida.
  const btn = $('calcBtn');
  setCalcLoading(btn, true);
  setTimeout(() => {
    setCalcLoading(btn, false);
    renderResult({ brand, model, version: v, rev, nf, tableValue, complemento });
  }, 480);
}

// Alterna o botão entre estado normal e "Calculando..." (spinner).
function setCalcLoading(btn, loading) {
  if (!btn) return;
  if (loading) {
    if (btn.dataset.html == null) btn.dataset.html = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add('opacity-90', 'cursor-wait');
    btn.innerHTML =
      '<i class="fa-solid fa-circle-notch fa-spin text-base text-emerald-400"></i><span>Calculando…</span>';
  } else {
    if (btn.dataset.html != null) btn.innerHTML = btn.dataset.html;
    btn.disabled = false;
    btn.classList.remove('opacity-90', 'cursor-wait');
  }
}

// Anima um número monetário de 0 até o valor final (easeOutCubic).
function animateCurrency(el, to, duration = 650) {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !to) { el.textContent = formatCurrency(to); return; }
  const start = performance.now();
  function frame(now) {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = formatCurrency(to * eased);
    if (p < 1) requestAnimationFrame(frame);
    else el.textContent = formatCurrency(to);
  }
  requestAnimationFrame(frame);
}

// Re-dispara uma animação CSS por classe (remove, força reflow, adiciona).
function retriggerAnim(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function renderResult({ brand, model, version, rev, nf, tableValue, complemento }) {
  const pnFixo = BRAND_FIXED_PN[brand] || '—';
  // Guarda todos os dados da cotação para copiar o valor/LOP e gerar o PDF.
  currentResult = {
    pn: rev.pn, value: complemento, pnFixo,
    brand, model,
    versionName: version.name,
    year: version.year || '',
    revLabel: rev.label,
    nf, tableValue,
    opNote: BRAND_OP_NOTE[brand] || '',
  };

  $('resPnFixoMono').textContent = pnFixo;

  const valueEl = $('resValue');
  const noteEl = $('resValueNote');
  noteEl.classList.add('hidden');

  if (tableValue == null) {
    valueEl.textContent = '—';
    noteEl.textContent = 'Reembolso da tabela não informado para esta revisão; não foi possível calcular.';
    noteEl.classList.remove('hidden');
    currentResult.value = null;
  } else if (complemento <= 0) {
    valueEl.textContent = formatCurrency(0);
    noteEl.textContent = `Valor de serviço no eSigi maior ou igual ao reembolso dos serviços (${formatCurrency(tableValue)}). Não há valor a complementar.`;
    noteEl.classList.remove('hidden');
  } else {
    animateCurrency(valueEl, complemento);
    retriggerAnim(valueEl, 'value-pop');
  }

  const opNoteEl = $('resOpNote');
  if (opNoteEl) opNoteEl.textContent = BRAND_OP_NOTE[brand] || '';

  $('resVehicle').textContent = `${brand} ${model} — ${version.name}`;
  $('resRevision').textContent = rev.label;
  $('resNf').textContent = formatCurrency(nf);
  $('resTable').textContent = tableValue == null ? 'não informado' : formatCurrency(tableValue);
  $('resValueMini').textContent = (tableValue == null)
    ? '—'
    : formatCurrency(Math.max(0, complemento));

  const ph = $('resultPlaceholder');
  if (ph) ph.style.display = 'none';

  const section = $('resultSection');
  section.classList.remove('hidden');
  retriggerAnim(section, 'result-in');
  section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ---- Bind ----
document.addEventListener('DOMContentLoaded', () => {
  populateBrands();
  $('brandSelect').addEventListener('change', onBrandChange);
  $('modelSelect').addEventListener('change', onModelChange);
  $('versionSelect').addEventListener('change', onVersionChange);
  $('revisionSelect').addEventListener('change', onRevisionChange);

  // Pré-carrega os logos das marcas para o PDF já ter a imagem em cache
  // (a folha de impressão é gerada e impressa de forma síncrona).
  Object.values(BRAND_TAKEOVER).forEach((c) => {
    if (c && c.logo) { const im = new Image(); im.src = c.logo; }
  });
});
