// UI: máscara de moeda, copiar PN, toast e modal de informações.

// Máscara de moeda pt-BR no campo Valor da NF: usuário digita números,
// exibe como 1.234,56 (centavos nos 2 últimos dígitos).
function maskCurrencyInput(el) {
  const digits = el.value.replace(/\D/g, '');
  if (!digits) { el.value = ''; return; }
  const number = parseInt(digits, 10) / 100;
  el.value = number.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Copia um texto para a área de transferência (com fallback) e dá feedback no botão.
async function copyToClipboard(text, btnId, toastMsg) {
  if (!text || text === '—') return;
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    // fallback para navegadores sem clipboard API
    const tmp = document.createElement('textarea');
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    try { document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(tmp);
  }
  showToast(toastMsg || `PN ${text} copiado!`, 'success');

  const btn = document.getElementById(btnId);
  if (btn) {
    const icon = btn.querySelector('i');
    const prev = icon.className;
    icon.className = 'fa-solid fa-check text-sm text-emerald-600';
    setTimeout(() => { icon.className = prev; }, 1500);
  }
}

// Copiar o PN fixo da marca
function copyPnFixo() {
  if (!currentResult) return;
  copyToClipboard(currentResult.pnFixo, 'copyPnFixoBtn');
}

// Copiar o valor a complementar (número pt-BR, sem "R$", pronto pra colar)
function copyValor() {
  if (!currentResult || currentResult.value == null) return;
  const amount = Math.max(0, currentResult.value);
  const text = amount.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  copyToClipboard(text, 'copyValorBtn', `Valor ${text} copiado!`);
}

// Modal de informações rápido
function openInfoModal() {
  alert(
    'Reembolso de Revisão FlexCare\n\n' +
    'Selecione marca, modelo, versão e a revisão, informe o valor da NF ' +
    'e o app mostra o PN (Part Number) e o valor a complementar ' +
    '(valor da NF menos o reembolso da tabela daquela revisão) ' +
    'para emissão da NF de peças na SG.'
  );
}

// Toast de feedback
function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMessage');
  const toastIcon = document.getElementById('toastIcon');

  toastMsg.textContent = msg;
  if (type === 'warn') {
    toastIcon.className = 'fa-solid fa-triangle-exclamation text-amber-400';
  } else if (type === 'info') {
    toastIcon.className = 'fa-solid fa-info-circle text-blue-400';
  } else {
    toastIcon.className = 'fa-solid fa-circle-check text-emerald-400';
  }

  toast.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add('hidden'), 3000);
}

// Efeito "ripple" (ondinha) a partir do ponto do clique no botão.
function spawnRipple(e) {
  const btn = e.currentTarget;
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  ripple.style.width = ripple.style.height = `${size}px`;
  ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
  btn.appendChild(ripple);
  setTimeout(() => ripple.remove(), 620);
}

document.addEventListener('DOMContentLoaded', () => {
  const nf = document.getElementById('nfValue');
  if (nf) nf.addEventListener('input', () => maskCurrencyInput(nf));

  const calcBtn = document.getElementById('calcBtn');
  if (calcBtn) calcBtn.addEventListener('click', spawnRipple);
});
