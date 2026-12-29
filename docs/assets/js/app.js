// UI: máscara de moeda, copiar LOP, toast e modal de informações.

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
  showToast(toastMsg || `LOP ${text} copiada!`, 'success');

  const btn = document.getElementById(btnId);
  if (btn) {
    const icon = btn.querySelector('i');
    const prev = icon.className;
    icon.className = 'fa-solid fa-check text-sm text-emerald-600';
    setTimeout(() => { icon.className = prev; }, 1500);
  }
}

// Copiar a LOP (operação de mão de obra) da marca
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

// Gera o PDF da cotação usando a impressão nativa do navegador
// ("Salvar como PDF"). Monta uma folha dedicada (#printSheet) com os
// dados do resultado atual e dispara window.print().
function salvarPdf() {
  if (!currentResult) {
    showToast('Calcule um resultado primeiro.', 'warn');
    return;
  }
  const r = currentResult;
  const brl = (n) => (n == null
    ? '—'
    : Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));

  const now = new Date();
  const dataStr = now.toLocaleDateString('pt-BR') +
    ' às ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const complemento = (r.value == null) ? null : Math.max(0, r.value);
  const semCalculo = (r.tableValue == null);

  const linha = (dt, dd, strong) => `
    <tr>
      <td style="padding:8px 0;color:#64748b;font-size:12px;">${dt}</td>
      <td style="padding:8px 0;text-align:right;font-size:12px;font-weight:${strong ? 700 : 500};color:#0f172a;">${dd}</td>
    </tr>`;

  // Cor de destaque por marca (faixa de cabeçalho e rodapé).
  const BRAND_COLOR = { Fiat: '#b0161d', Jeep: '#17171a', Ram: '#141b24' };
  const accent = BRAND_COLOR[r.brand] || '#003366';

  // Logo da marca (imagem clara, boa sobre a faixa colorida).
  const tk = (typeof BRAND_TAKEOVER !== 'undefined') ? BRAND_TAKEOVER[r.brand] : null;
  const logoSrc = (tk && tk.logo) ? tk.logo : '';

  // Foto do veículo já carregada na página (reaproveita o cache).
  const photoEl = document.getElementById('modelPhoto');
  const photoSrc = (photoEl && photoEl.getAttribute('src') &&
    photoEl.complete && photoEl.naturalWidth > 0) ? photoEl.src : '';

  const sheet = document.getElementById('printSheet');
  sheet.innerHTML = `
    <div style="max-width:720px;margin:0 auto;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#0f172a;">

      <!-- Cabeçalho na cor da marca com a logo -->
      <div style="background:${accent};border-radius:14px 14px 0 0;padding:18px 22px;display:flex;align-items:center;justify-content:space-between;gap:18px;">
        ${logoSrc
          ? `<img src="${logoSrc}" alt="${r.brand}" style="height:36px;width:auto;max-width:160px;object-fit:contain;">`
          : `<div style="font-size:20px;font-weight:900;color:#fff;letter-spacing:.04em;">${r.brand}</div>`}
        <div style="text-align:right;color:#fff;">
          <div style="font-size:15px;font-weight:800;line-height:1.15;">Reembolso de Revisão FlexCare</div>
          <div style="font-size:10px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;opacity:.85;margin-top:3px;">Consulta de LOP</div>
        </div>
      </div>

      <!-- Corpo -->
      <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 14px 14px;padding:20px 22px;">
        <div style="font-size:11px;color:#94a3b8;text-align:right;margin-bottom:12px;">Emitido em ${dataStr}</div>

        <!-- Container do veículo: imagem primeiro -->
        <div style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          ${photoSrc
            ? `<div style="background:#f8fafc;padding:16px;text-align:center;">
                 <img src="${photoSrc}" alt="${r.brand} ${r.model}" style="max-height:180px;max-width:100%;object-fit:contain;">
               </div>`
            : ''}
          <div style="padding:14px 16px;${photoSrc ? 'border-top:1px solid #eef2f7;' : ''}">
            <div style="font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8;">Veículo</div>
            <div style="font-size:17px;font-weight:800;margin-top:3px;">${r.brand} ${r.model}</div>
            <div style="font-size:12px;color:#475569;margin-top:2px;">${r.versionName}${r.year ? ' &middot; Ano-modelo ' + r.year : ''}</div>
            <div style="font-size:12px;color:#475569;margin-top:7px;"><strong style="color:#0f172a;">Revisão:</strong> ${r.revLabel}</div>
          </div>
        </div>

        <!-- Valores -->
        <table style="width:100%;border-collapse:collapse;margin-top:18px;">
          ${linha('Valor de serviço no eSigi', brl(r.nf))}
          <tr><td colspan="2" style="border-top:1px solid #f1f5f9;"></td></tr>
          ${linha('Reembolso dos serviços', semCalculo ? 'não informado' : brl(r.tableValue))}
        </table>

        <!-- Valor para complementar (destaque) -->
        <div style="margin-top:16px;border:1px solid #a7f3d0;background:#ecfdf5;border-radius:12px;padding:16px 18px;display:flex;justify-content:space-between;align-items:center;">
          <div style="font-size:12px;font-weight:700;color:#047857;text-transform:uppercase;letter-spacing:.04em;">Valor para complementar</div>
          <div style="font-size:26px;font-weight:900;color:#047857;letter-spacing:-.02em;">${semCalculo ? '—' : brl(complemento)}</div>
        </div>

        <!-- LOP -->
        <div style="margin-top:16px;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;">
          <div style="font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8;">LOP (operação de mão de obra)</div>
          <div style="font-size:17px;font-weight:800;font-family:'Courier New',monospace;margin-top:3px;">${r.pnFixo}</div>
          ${r.opNote ? `<div style="font-size:11px;color:#475569;margin-top:8px;line-height:1.5;">${r.opNote}</div>` : ''}
        </div>

        <div style="margin-top:16px;font-size:10px;color:#94a3b8;line-height:1.55;">
          Concessionária, use a LOP da marca com o valor acima para complementar o reembolso FlexCare na SG,
          para emissão da NF de serviços. Cálculo: reembolso dos serviços da revisão &minus; valor de serviço no eSigi.
        </div>
      </div>

      <!-- Rodapé na cor da marca -->
      <div style="margin-top:14px;background:${accent};border-radius:12px;padding:13px 18px;text-align:center;color:#fff;">
        <div style="font-size:11px;font-weight:700;">Reembolso de Revisão FlexCare</div>
        <div style="font-size:10px;opacity:.82;margin-top:2px;">Desenvolvido por Gabriel Lucas &middot; @31biel</div>
      </div>
    </div>`;

  const prevTitle = document.title;
  const slug = `${r.brand}-${r.model}-${r.revLabel}`.replace(/[^\w\-]+/g, '_');
  document.title = `Cotacao-FlexCare-${slug}`;
  function restore() {
    document.title = prevTitle;
    window.removeEventListener('afterprint', restore);
  }
  window.addEventListener('afterprint', restore);

  // Só imprime depois que as imagens (logo e foto) estiverem prontas,
  // senão o PDF pode sair sem elas.
  const imgs = Array.from(sheet.querySelectorAll('img'));
  const pending = imgs.filter((im) => !(im.complete && im.naturalWidth > 0));
  if (!pending.length) { window.print(); return; }

  let done = 0, fired = false;
  const go = () => { if (!fired) { fired = true; window.print(); } };
  pending.forEach((im) => {
    im.addEventListener('load', () => { if (++done >= pending.length) go(); });
    im.addEventListener('error', () => { if (++done >= pending.length) go(); });
  });
  setTimeout(go, 1500); // fallback caso alguma imagem demore/falhe
}

// Modal de informações rápido
function openInfoModal() {
  alert(
    'Reembolso de Revisão FlexCare\n\n' +
    'Selecione marca, modelo, versão e a revisão, informe o valor da NF ' +
    'e o app mostra a LOP (operação de mão de obra) e o valor a complementar ' +
    '(valor da NF menos o reembolso da tabela daquela revisão) ' +
    'para emissão da NF de serviços na SG.'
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
