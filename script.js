const STORAGE_KEY = "presupuesto_elkin_final_v1";
const DEFAULT = {
  income: 4427500,
  targetPct: 10,
  categories: ["Necesidades","Ahorro","Educación","Diversión","Inversión","Donaciones"],
  movements: []
};

const MONTHS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

let state = loadState();

// --- DOM refs
const incomeInput = document.getElementById("incomeInput");
const targetInput = document.getElementById("targetInput");
const categoriesList = document.getElementById("categoriesList");
const newCategoryInput = document.getElementById("newCategory");
const addCategoryBtn = document.getElementById("addCategoryBtn");
const debtsListEl = document.getElementById("debtsList");
const addDebtBtn = document.getElementById("addDebtBtn");
const resetBtn = document.getElementById("resetBtn");
const monthSelector = document.getElementById("monthSelector");
const monthsTableBody = document.querySelector("#monthsTable tbody");
const monthDetails = document.getElementById("monthDetails");
const detailTitle = document.getElementById("detailTitle");
const detailContent = document.getElementById("detailContent");
const k_gastado = document.getElementById("k_gastado");
const k_ahorro = document.getElementById("k_ahorro");
const k_objetivo = document.getElementById("k_objetivo");
const ingresoTxt = document.getElementById("ingresoTxt");
const savingsFeedback = document.getElementById("savingsFeedback");
const modal = document.getElementById("modal");
const closeModal = document.getElementById("closeModal");
const formMovement = document.getElementById("formMovement");
const movType = document.getElementById("movType");
const movName = document.getElementById("movName");
const movAmount = document.getElementById("movAmount");
const movCategory = document.getElementById("movCategory");
const movMonth = document.getElementById("movMonth");
const movIsDebt = document.getElementById("movIsDebt");

let donutChart = null, barChart = null;
let currentExpandedRow = null;

initUI();

// ---------- Storage ----------
function loadState(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) {
      const s = JSON.parse(JSON.stringify(DEFAULT));
      s.movements = [
        { id: uid('mov'), type:'ingreso', name:'Prima Mitad de Año', amount:2213750, month:'Junio', category:'Ahorro', isDebt:false, debtPaid:false },
        { id: uid('mov'), type:'ingreso', name:'Prima Diciembre', amount:2213750, month:'Diciembre', category:'Ahorro', isDebt:false, debtPaid:false },
        { id: uid('mov'), type:'gasto', name:'EPM (con deuda)', amount:265000, month:'Enero', category:'Necesidades', isDebt:true, debtPaid:false }
      ];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      return s;
    }
    const parsed = JSON.parse(raw);
    parsed.categories = parsed.categories && parsed.categories.length ? parsed.categories : DEFAULT.categories.slice();
    parsed.movements = parsed.movements || [];
    parsed.income = parsed.income || DEFAULT.income;
    parsed.targetPct = parsed.targetPct || DEFAULT.targetPct;
    return parsed;
  } catch(e) {
    console.error(e);
    return JSON.parse(JSON.stringify(DEFAULT));
  }
}
function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ---------- helpers ----------
function uid(pre='id'){ return pre + Math.random().toString(36).slice(2,9); }
function formatCOP(n){ if(isNaN(n)) return "-"; return n.toLocaleString('es-CO', {style:'currency', currency:'COP', maximumFractionDigits:0}); }

// ---------- UI init ----------
function initUI(){
  incomeInput.value = state.income;
  targetInput.value = state.targetPct;
  k_objetivo.textContent = state.targetPct + "%";
  ingresoTxt.textContent = formatCOP(state.income);

  monthSelector.innerHTML = `<option value="all">Ver todos</option>`;
  MONTHS.forEach(m => { const o = document.createElement('option'); o.value = m; o.textContent = m; monthSelector.appendChild(o); });

  movMonth.innerHTML = `<option value="">Seleccione...</option>`;
  MONTHS.forEach(m => { const o = document.createElement('option'); o.value = m; o.textContent = m; movMonth.appendChild(o); });

  renderCategories();
  renderDebts();
  renderMonthsTable();
  renderChartsAndKpis();
}

// ---------- Categories ----------
function renderCategories(){
  categoriesList.innerHTML = "";
  state.categories.forEach((c,i) => {
    const div = document.createElement('div'); div.className='item';
    div.innerHTML = `<div>${c}</div><div><button data-idx="${i}" class="del-cat secondary">Eliminar</button></div>`;
    categoriesList.appendChild(div);
  });
  document.querySelectorAll('.del-cat').forEach(b=>b.addEventListener('click', async e=>{
    const idx = +e.target.dataset.idx;
    const result = await Swal.fire({
        title: `Eliminar categoría ${state.categories[idx]}?`,
        text: "Los movimientos existentes NO se eliminarán.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, eliminar'
    });
    if(result.isConfirmed){
      state.categories.splice(idx,1);
      saveState(); renderCategories(); renderMovementCategoryOptions();
      Swal.fire('Eliminada!', 'La categoría ha sido eliminada.', 'success');
    }
  }));
  renderMovementCategoryOptions();
}

addCategoryBtn.addEventListener('click', ()=>{
  const v = (document.getElementById('newCategory')||newCategoryInput).value.trim();
  if(!v){ Swal.fire({ icon: 'error', title: 'Error', text: 'Escribe el nombre de la categoría' }); return; }
  if(state.categories.includes(v)){ Swal.fire({ icon: 'warning', title: 'Atención', text: 'La categoría ya existe' }); return; }
  state.categories.push(v);
  document.getElementById('newCategory').value='';
  saveState(); renderCategories();
  Swal.fire({ icon: 'success', title: 'Añadida', text: `Categoría "${v}" agregada.` });
});

function renderMovementCategoryOptions(){
  movCategory.innerHTML = "";
  state.categories.forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = c; movCategory.appendChild(o); });
}

// ---------- Debts ----------
function renderDebts(){
  debtsListEl.innerHTML = "";
  const debts = state.movements.filter(m => m.isDebt);
  if(debts.length === 0){ debtsListEl.innerHTML = '<div class="muted">No hay deudas registradas</div>'; return; }
  debts.forEach((d, i) => {
    const div = document.createElement('div'); div.className='item';
    const paid = d.debtPaid ? '✅ Pagada' : '⏳ Activa';
    const paidBtnClass = d.debtPaid ? 'secondary' : 'primary';
    div.innerHTML = `<div><strong>${d.name}</strong><div class="muted">${formatCOP(d.amount)} • ${d.month}</div></div>
      <div><div class="muted">${paid}</div><button data-i="${i}" class="toggle-paid ${paidBtnClass}">${d.debtPaid ? 'Activar' : 'Pagar'}</button></div>`;
    debtsListEl.appendChild(div);
  });

  document.querySelectorAll('.toggle-paid').forEach(b => b.addEventListener('click', e=>{
    const i = +e.target.dataset.i;
    const debts = state.movements.filter(m => m.isDebt);
    const d = debts[i];
    const idx = state.movements.findIndex(m => m.id === d.id);
    if(idx >= 0){
      state.movements[idx].debtPaid = !state.movements[idx].debtPaid;
      saveState(); renderDebts(); renderMonthsTable(); renderChartsAndKpis();
      Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: `Deuda ${state.movements[idx].debtPaid ? 'marcada como Pagada' : 'marcada como Activa'}`, showConfirmButton: false, timer: 2000 });
    }
  }));
}

addDebtBtn.addEventListener('click', ()=> { openModal(); movType.value = 'gasto'; movIsDebt.checked = true; });

// ---------- Modal behavior ----------
document.getElementById('openModal').addEventListener('click', ()=> openModal());
closeModal.addEventListener('click', ()=> closeModalFunc());
document.getElementById('cancelModal').addEventListener('click', ()=> closeModalFunc());

function openModal(){
  movType.value = 'gasto'; movName.value = ''; movAmount.value = ''; movIsDebt.checked = false;
  movMonth.value = MONTHS[new Date().getMonth()] || 'Enero';
  movCategory.value = state.categories[0] || '';
  modal.setAttribute('aria-hidden','false'); modal.style.display='flex';
  movName.focus();
}

function closeModalFunc(){ modal.setAttribute('aria-hidden','true'); modal.style.display='none'; }

// ---------- Form submit ----------
formMovement.addEventListener('submit', (e)=>{
  e.preventDefault();
  const type = movType.value;
  const name = movName.value.trim();
  const amount = Number(movAmount.value);
  const category = movCategory.value;
  const month = movMonth.value;
  const isDebt = movIsDebt.checked;

  if(!name || !amount || !category || !month || amount <= 0){
    Swal.fire({ icon: 'error', title: 'Error', text: 'Completa todos los campos. El monto debe ser mayor a 0.' });
    return;
  }

  const mov = { id: uid('mov'), type, name, amount, category, month, isDebt, debtPaid:false };
  state.movements.push(mov);
  saveState();
  closeModalFunc();
  renderDebts(); renderMonthsTable(); renderChartsAndKpis();
  formMovement.reset();
  Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Movimiento guardado exitosamente', showConfirmButton: false, timer: 2500 });
});

// ---------- Months table ----------
function renderMonthsTable(){
  monthsTableBody.innerHTML = '';
  MONTHS.forEach(month => {
    const extraIncome = state.movements.filter(m => m.type==='ingreso' && m.month===month).reduce((s,m)=>s+m.amount,0);
    const totalIncome = state.income + extraIncome;
    const gastos = state.movements.filter(m => m.type==='gasto' && m.month===month && !(m.isDebt && m.debtPaid)).reduce((s,m)=>s+m.amount,0);
    const debtActive = state.movements.filter(m=> m.isDebt && m.month===month && !m.debtPaid).reduce((s,m)=>s+m.amount,0);
    const totalGastos = gastos + debtActive;
    const ahorroReal = totalIncome - totalGastos;

    const tr = document.createElement('tr');
    tr.dataset.month = month;
    tr.innerHTML = `<td>${month}</td><td>${formatCOP(totalIncome)}</td><td>${formatCOP(totalGastos)}</td><td>${formatCOP(ahorroReal)}</td>
      <td><button class="detail-toggle" data-month="${month}">Ver</button></td>`;
    monthsTableBody.appendChild(tr);
  });

  document.querySelectorAll('.detail-toggle').forEach(b => b.addEventListener('click', e=>{
    toggleMonthDetails(e.target.dataset.month, e.target.closest('tr'));
  }));
}

// ---------- Toggle month details within table (Expansion) ----------
function toggleMonthDetails(month, mainRow){
    const rowId = `detail-${month}`;
    const existingDetailRow = document.getElementById(rowId);

    if(currentExpandedRow && currentExpandedRow.id !== rowId){
        currentExpandedRow.remove();
        currentExpandedRow = null;
    }
    
    if (existingDetailRow) {
        existingDetailRow.remove();
        currentExpandedRow = null;
        return;
    }
    
    const movs = state.movements.filter(m => m.month === month).sort((a,b) => b.amount - a.amount);
    let detailHTML = '';

    if(movs.length === 0){
        detailHTML = `<div class="month-detail-content"><div class="muted">No hay movimientos registrados para ${month}.</div></div>`;
    } else {
        const lines = movs.map(m => {
            const typeClass = m.type === 'ingreso' ? 'text-success' : 'text-danger';
            const debtLabel = m.isDebt ? ` • DEUDA ${m.debtPaid ? '(PAGADA)' : '(ACTIVA)'}` : '';
            return `<div class="row space" style="border-bottom: 1px dashed var(--input-border); padding: 6px 0;">
                <div><strong>${m.name}</strong> <span class="muted">[${m.category}]</span></div>
                <div class="${typeClass}"><strong>${m.type==='ingreso' ? '+' : '-'} ${formatCOP(m.amount)}</strong>${debtLabel}</div>
            </div>`;
        });
        detailHTML = `<div class="month-detail-content">
            <h4>Detalle de movimientos en ${month}</h4>
            ${lines.join('')}
        </div>`;
    }

    const detailRow = document.createElement('tr');
    detailRow.id = rowId;
    detailRow.className = 'month-detail-row';
    detailRow.innerHTML = `<td colspan="5">${detailHTML}</td>`; 
    mainRow.after(detailRow);

    currentExpandedRow = detailRow;
    detailRow.scrollIntoView({behavior:'smooth', block:'nearest'});
}


// month selector filter + View button
document.getElementById('viewBreakdown').addEventListener('click', ()=>{
  const sel = monthSelector.value;
  if(sel === 'all'){
    if(currentExpandedRow) { currentExpandedRow.remove(); currentExpandedRow = null; }

    detailTitle.textContent = `Movimientos — Todos los meses`;
    const movs = state.movements.slice().sort((a,b)=> MONTHS.indexOf(a.month)-MONTHS.indexOf(b.month));
    if(movs.length===0) detailContent.innerHTML = `<div class="muted">No hay movimientos registrados.</div>`;
    else {
      detailContent.innerHTML = movs.map(m => `<div style="padding:8px;border-bottom:1px solid rgba(0,0,0,0.04)">
        <strong>${m.name}</strong> <span class="muted">[${m.category} • ${m.month}]</span><div>${formatCOP(m.amount)} ${m.isDebt? '• DEUDA':' '}</div></div>`).join('');
    }
    monthDetails.hidden = false;
    monthDetails.scrollIntoView({behavior:'smooth', block:'center'});
  } else {
    detailTitle.textContent = `Movimientos — ${sel}`;
    const movs = state.movements.filter(m => m.month === sel);
    if(movs.length === 0){
      detailContent.innerHTML = `<div class="muted">No hay movimientos adicionales en ${sel}.</div>`;
    } else {
      const lines = movs.map(m => {
        const debtLabel = m.isDebt ? ` • DEUDA ${m.debtPaid ? '(PAGADA)' : '(ACTIVA)'}` : '';
        return `<div style="padding:8px;border-bottom:1px solid rgba(0,0,0,0.04)">
          <strong>${m.name}</strong> <span class="muted">[${m.category}]</span><div>${formatCOP(m.amount)} ${debtLabel}</div>
        </div>`;
      });
      detailContent.innerHTML = lines.join('');
    }
    monthDetails.hidden = false;
    monthDetails.scrollIntoView({behavior:'smooth', block:'center'});
  }
});

// ---------- Charts & KPIs ----------
function renderChartsAndKpis(){
  const totalExtraIncome = state.movements.filter(m=>m.type==='ingreso').reduce((s,m)=>s+m.amount,0);
  const totalGastosAnual = state.movements.filter(m=>m.type==='gasto' && !(m.isDebt && m.debtPaid)).reduce((s,m)=>s+m.amount,0);
  const monthlyGastos = Math.round(totalGastosAnual/12);
  const avgExtraIncomeMonthly = Math.round(totalExtraIncome/12);
  const monthlyIncomeTotal = state.income + avgExtraIncomeMonthly;
  const ahorroMensualReal = Math.round(monthlyIncomeTotal - monthlyGastos);

  k_gastado.textContent = formatCOP(monthlyGastos);
  k_ahorro.textContent = formatCOP(ahorroMensualReal);
  k_objetivo.textContent = state.targetPct + '%';
  ingresoTxt.textContent = formatCOP(state.income);

  const targetAmount = Math.round(monthlyIncomeTotal * (state.targetPct/100));
  if(ahorroMensualReal >= targetAmount){
    savingsFeedback.innerHTML = `<div class="item" style="border-left:4px solid #00b894; padding:10px">¡Perfecto! Ahorro mensual estimado ${formatCOP(ahorroMensualReal)} (objetivo ${formatCOP(targetAmount)} alcanzado).</div>`;
  } else {
    const faltante = targetAmount - ahorroMensualReal;
    const recortarPct = Math.round((faltante / monthlyIncomeTotal) * 10000)/100;
    savingsFeedback.innerHTML = `<div class="item" style="border-left:4px solid #ffb020; padding:10px">
      <strong>No alcanzas el objetivo</strong>
      <div class="muted">Ahorro actual: ${formatCOP(ahorroMensualReal)} / Objetivo: ${formatCOP(targetAmount)}</div>
      <div style="margin-top:8px">Faltan ${formatCOP(faltante)} al mes. Sugerencia: reducir gastos ~${recortarPct}% del ingreso o ajustar meta temporalmente.</div>
    </div>`;
  }

  const gastoForChart = Math.max(0, monthlyGastos);
  const ahorroForChart = Math.max(0, Math.round(monthlyIncomeTotal - gastoForChart));
  const donutCtx = document.getElementById('chartDonut').getContext('2d');
  if(donutChart) donutChart.destroy();
  donutChart = new Chart(donutCtx, {
    type:'doughnut',
    data:{
      labels:['Gastos (mensual)','Ahorro real (mensual)'],
      datasets:[{ data:[gastoForChart, ahorroForChart], backgroundColor:[getComputedStyle(document.body).getPropertyValue('--accent').trim()||'#0f9d8e', '#00b894'] }]
    },
    options:{ plugins:{ legend:{ position:'bottom' } }, maintainAspectRatio:true }
  });

  const barCtx = document.getElementById('chartBar').getContext('2d');
  if(barChart) barChart.destroy();
  const monthlySavings = MONTHS.map(m=>{
    const extraInc = state.movements.filter(x=>x.type==='ingreso' && x.month===m).reduce((s,a)=>s+a.amount,0);
    const inc = state.income + extraInc;
    const expenses = state.movements.filter(x=>x.type==='gasto' && x.month===m && !(x.isDebt && x.debtPaid)).reduce((s,a)=>s+a.amount,0);
    return Math.round(inc - expenses);
  });
  barChart = new Chart(barCtx, {
    type:'bar',
    data:{ labels: MONTHS.map(m=>m.slice(0,3)), datasets:[{ label:'Ahorro mensual', data: monthlySavings, backgroundColor: '#0f9d8e' }] },
    options:{ plugins:{ legend:{ display:false } }, maintainAspectRatio:true }
  });
}

// ---------- events (inputs + reset + theme) ----------
incomeInput.addEventListener('change', e => {
  const v = Number(e.target.value) || DEFAULT.income;
  state.income = v; saveState(); initUI();
});
targetInput.addEventListener('change', e => {
  const v = Number(e.target.value) || DEFAULT.targetPct;
  state.targetPct = v; saveState(); renderChartsAndKpis();
});

resetBtn.addEventListener('click', async ()=>{
  const result = await Swal.fire({
      title: '¿Estás seguro?',
      text: "Esto reseteará el programa a los valores por defecto.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Sí, resetear todo'
  });
  if(result.isConfirmed){
    localStorage.removeItem(STORAGE_KEY);
    state = loadState(); initUI();
    Swal.fire('Reseteado!', 'El programa ha vuelto a la configuración inicial.', 'success');
  }
});

// theme
const themeToggle = document.getElementById('themeToggle');
const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
if(localStorage.getItem('theme') === 'dark' || (!localStorage.getItem('theme') && prefersDark)) document.body.classList.add('dark');
themeToggle.addEventListener('click', ()=>{
  document.body.classList.toggle('dark');
  localStorage.setItem('theme', document.body.classList.contains('dark') ? 'dark' : 'light');
  themeToggle.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
});

// ensure EPM exists
(function ensureEPM(){
  const exists = state.movements.some(m => m.name && m.name.toLowerCase().includes('epm'));
  if(!exists){
    state.movements.push({ id: uid('mov'), type:'gasto', name:'EPM (con deuda)', amount:265000, month:'Enero', category:'Necesidades', isDebt:true, debtPaid:false });
    saveState();
    renderDebts(); renderMonthsTable(); renderChartsAndKpis();
  }
})();

// final render
renderDebts(); renderMonthsTable(); renderChartsAndKpis();