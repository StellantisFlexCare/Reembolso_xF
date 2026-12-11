// Seleção (marca -> modelo -> versão -> revisão) e cálculo do complemento.
// Depende de REIMBURSEMENT_DATA (data.js).

let currentResult = null; // { pn, value, pnFixo, ... } usado para copiar o PN

// PN fixo por marca usado na emissão da NF (constante de negócio — não vem da planilha).
const BRAND_FIXED_PN = { Jeep: 'NPN', Ram: 'NPN', Fiat: '9999905' };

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
  if (isNaN(nf) || nf <= 0) { showToast('Informe o valor das peças do ESIGI.', 'warn'); return; }

  if (!rev.pn) { showToast('Esta revisão não tem PN na tabela.', 'warn'); return; }

  const tableValue = rev.value; // pode ser null (reembolso das peças, "valor da tabela")
  // Complemento = reembolso das peças (tabela) − valor das peças do ESIGI (informado).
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
  currentResult = { pn: rev.pn, value: complemento, pnFixo };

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
    noteEl.textContent = `Valor das peças do ESIGI maior ou igual ao reembolso das peças (${formatCurrency(tableValue)}). Não há valor a complementar.`;
    noteEl.classList.remove('hidden');
  } else {
    animateCurrency(valueEl, complemento);
    retriggerAnim(valueEl, 'value-pop');
  }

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
});
