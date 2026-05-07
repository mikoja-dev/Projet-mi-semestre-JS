// ================= STATE & STORAGE =================
const Store = {
  get: (key, def = []) => JSON.parse(localStorage.getItem(key)) || def,
  set: (key, val) => localStorage.setItem(key, JSON.stringify(val)),
  init() {
    if (!localStorage.getItem('pfm_categories')) {
      this.set('pfm_categories', [
        { id: 'c1', name: 'Alimentation', color: '#ef4444', subs: [{ id: 's1', name: 'Courses' }, { id: 's2', name: 'Restaurant' }] },
        { id: 'c2', name: 'Transport', color: '#3b82f6', subs: [{ id: 's3', name: 'Essence' }, { id: 's4', name: 'Taxi/Bus' }] },
        { id: 'c3', name: 'Logement', color: '#10b981', subs: [{ id: 's5', name: 'Loyer' }, { id: 's6', name: 'Électricité' }] },
        { id: 'c4', name: 'Salaire', color: '#8b5cf6', subs: [{ id: 's7', name: 'Fixe' }, { id: 's8', name: 'Bonus' }] }
      ]);
    }
    ['pfm_transactions', 'pfm_upcoming', 'pfm_goals', 'pfm_settings'].forEach(k => {
      if (!localStorage.getItem(k)) this.set(k, []);
    });
  }
};

// ================= UTILS =================
const U = {
  id: () => Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
  fmt: (n) => new Intl.NumberFormat('fr-MG', { style: 'currency', currency: 'MGA', maximumFractionDigits: 0 }).format(n || 0),
  dateStr: (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }),
  getMonthKey: (d) => {
    const date = new Date(d);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  },
  monthNav(current, delta) {
    const d = new Date(current);
    d.setMonth(d.getMonth() + delta);
    return d.toISOString().slice(0, 7);
  },
  formatMonth(dateStr) {
    const [y, m] = dateStr.split('-');
    return new Date(y, m - 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }
};

// ================= CHARTS (CANVAS) =================
const Charts = {
  drawDonut(canvasId, data) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const cx = width / 2, cy = height / 2, r = Math.min(cx, cy) - 10;
    
    ctx.clearRect(0, 0, width, height);
    const total = data.reduce((s, d) => s + d.value, 0);
    if (total === 0) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 20; ctx.stroke();
      return;
    }
    let start = -Math.PI / 2;
    data.forEach(d => {
      const slice = (d.value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, start + slice);
      ctx.fillStyle = d.color;
      ctx.fill();
      start += slice;
    });
    // Inner circle
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.font = 'bold 16px system-ui'; ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(U.fmt(total), cx, cy);
  },
  drawRing(canvasId, percent) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const cx = width / 2, cy = height / 2, r = Math.min(cx, cy) - 4;
    ctx.clearRect(0, 0, width, height);
    const p = Math.min(Math.max(percent / 100, 0), 1);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 8; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (p * Math.PI * 2)); ctx.strokeStyle = '#10b981'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.stroke();
    ctx.font = 'bold 12px system-ui'; ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(percent)}%`, cx, cy);
  }
};

// ================= APP LOGIC =================
const App = {
  currentMonth: new Date().toISOString().slice(0, 7),
  
  init() {
    Store.init();
    this.bindNav();
    this.bindMonthSelectors();
    this.bindForms();
    this.bindFilters();
    this.renderAll();
  },

  bindNav() {
    document.querySelectorAll('.nav-item').forEach(el => {
      el.addEventListener('click', () => {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        el.classList.add('active');
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(`view-${el.dataset.view}`).classList.add('active');
        this.renderAll();
      });
    });
  },

  bindMonthSelectors() {
    const update = () => {
      const txt = U.formatMonth(this.currentMonth);
      document.getElementById('current-month-display').textContent = txt;
      document.getElementById('budget-month-display').textContent = txt;
    };
    ['prev', 'next'].forEach(dir => {
      const delta = dir === 'prev' ? -1 : 1;
      document.getElementById(`${dir}-month`).onclick = () => { this.currentMonth = U.monthNav(this.currentMonth, delta); update(); this.renderDashboard(); this.renderBudget(); };
      document.getElementById(`budget-${dir}-month`).onclick = () => { this.currentMonth = U.monthNav(this.currentMonth, delta); update(); this.renderDashboard(); this.renderBudget(); };
    });
    update();
  },

  bindForms() {
    document.getElementById('transaction-form').onsubmit = e => {
      e.preventDefault();
      const tx = {
        id: U.id(),
        type: document.getElementById('tx-type').value,
        label: document.getElementById('tx-label').value,
        amount: +document.getElementById('tx-amount').value,
        categoryId: document.getElementById('tx-category').value,
        subCategoryId: document.getElementById('tx-subcategory').value,
        date: document.getElementById('tx-date').value || new Date().toISOString().slice(0, 10)
      };
      const list = Store.get('pfm_transactions'); list.push(tx); Store.set('pfm_transactions', list);
      e.target.reset(); this.renderAll();
    };

    document.getElementById('upcoming-form').onsubmit = e => {
      e.preventDefault();
      const up = { id: U.id(), label: document.getElementById('up-label').value, amount: +document.getElementById('up-amount').value, categoryId: document.getElementById('up-category').value, frequency: document.getElementById('up-frequency').value, nextDate: document.getElementById('up-date').value, autoDebit: document.getElementById('up-autodebit').checked };
      const list = Store.get('pfm_upcoming'); list.push(up); Store.set('pfm_upcoming', list);
      e.target.reset(); this.renderUpcoming();
    };

    document.getElementById('goal-form').onsubmit = e => {
      e.preventDefault();
      const g = { id: U.id(), name: document.getElementById('goal-name').value, targetAmount: +document.getElementById('goal-target').value, savedAmount: 0, deadline: document.getElementById('goal-deadline').value, deposits: [], status: 'active' };
      const list = Store.get('pfm_goals'); list.push(g); Store.set('pfm_goals', list);
      e.target.reset(); this.renderGoals();
    };

    document.getElementById('add-category-form').onsubmit = e => {
      e.preventDefault();
      const cats = Store.get('pfm_categories');
      cats.push({ id: U.id(), name: document.getElementById('new-cat-name').value, color: document.getElementById('new-cat-color').value, subs: [] });
      Store.set('pfm_categories', cats);
      e.target.reset(); this.renderCategories(); this.populateDropdowns();
    };

    document.getElementById('export-csv').onclick = () => {
      const txs = Store.get('pfm_transactions');
      let csv = 'Date,Type,Libellé,Montant,Catégorie,Sous-catégorie\n';
      txs.forEach(t => {
        const cat = Store.get('pfm_categories').find(c => c.id === t.categoryId)?.name || '-';
        const sub = Store.get('pfm_categories').find(c => c.id === t.categoryId)?.subs.find(s => s.id === t.subCategoryId)?.name || '-';
        csv += `${t.date},${t.type},${t.label},${t.amount},${cat},${sub}\n`;
      });
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'finmgr_historique.csv'; a.click();
    };

    document.getElementById('reset-data').onclick = () => {
      if(confirm('Supprimer toutes les données ?')) {
        localStorage.clear(); location.reload();
      }
    };
  },

  bindFilters() {
    const update = () => {
      this.renderHistory();
    };
    document.querySelectorAll('#filter-period, #filter-category, #filter-type, #filter-start, #filter-end').forEach(el => el.onchange = update);
    document.getElementById('filter-period').onchange = function() {
      document.getElementById('filter-start').classList.toggle('hidden', this.value !== 'custom');
      document.getElementById('filter-end').classList.toggle('hidden', this.value !== 'custom');
      update();
    };
    document.getElementById('clear-filters').onclick = () => {
      document.querySelectorAll('#filter-period, #filter-category, #filter-type').forEach(s => s.value = 'all');
      document.getElementById('filter-start').value = ''; document.getElementById('filter-end').value = '';
      document.getElementById('active-filters').innerHTML = '';
      update();
    };
  },

  populateDropdowns() {
    const cats = Store.get('pfm_categories');
    const fill = (selId, includeAll = false) => {
      const sel = document.getElementById(selId); if(!sel) return;
      sel.innerHTML = includeAll ? '<option value="all">Toutes</option>' : '';
      cats.forEach(c => {
        const opt = document.createElement('option'); opt.value = c.id; opt.textContent = c.name; sel.appendChild(opt);
      });
    };
    fill('tx-category'); fill('up-category'); fill('filter-category', true);

    const updateSubs = () => {
      const sub = document.getElementById('tx-subcategory');
      const catId = document.getElementById('tx-category').value;
      const cat = cats.find(c => c.id === catId);
      sub.innerHTML = '';
      cat?.subs.forEach(s => {
        const opt = document.createElement('option'); opt.value = s.id; opt.textContent = s.name; sub.appendChild(opt);
      });
    };
    document.getElementById('tx-category').onchange = updateSubs;
    updateSubs();
  },

  renderAll() {
    this.populateDropdowns();
    this.renderDashboard();
    this.renderBudget();
    this.renderUpcoming();
    this.renderGoals();
    this.renderHistory();
    this.renderCategories();
  },

  renderDashboard() {
    const txs = Store.get('pfm_transactions').filter(t => U.getMonthKey(t.date) === this.currentMonth);
    let inc = 0, exp = 0;
    const catMap = {};
    txs.forEach(t => {
      if (t.type === 'income') inc += t.amount; else exp += t.amount;
      if (!catMap[t.categoryId]) catMap[t.categoryId] = 0;
      if (t.type === 'expense') catMap[t.categoryId] += t.amount;
    });
    document.getElementById('dash-balance').textContent = U.fmt(inc - exp);
    document.getElementById('dash-income').textContent = U.fmt(inc);
    document.getElementById('dash-expense').textContent = U.fmt(exp);
    
    const goals = Store.get('pfm_goals');
    const saved = goals.reduce((s, g) => s + g.savedAmount, 0);
    document.getElementById('dash-savings').textContent = U.fmt(saved);

    const cats = Store.get('pfm_categories');
    const chartData = Object.keys(catMap).map(cid => ({ value: catMap[cid], color: cats.find(c => c.id === cid)?.color || '#ccc' }));
    Charts.drawDonut('dashboard-chart', chartData);

    const preview = document.getElementById('dash-goals-list');
    preview.innerHTML = goals.slice(0, 3).map(g => `
      <div class="goal-item">
        <canvas id="ring-${g.id}" class="goal-ring" width="50" height="50"></canvas>
        <div class="goal-info"><h4>${g.name}</h4><div class="goal-bar"><div class="goal-progress" style="width:${Math.min(100, (g.savedAmount/g.targetAmount)*100)}%"></div></div></div>
        <div style="font-weight:700">${U.fmt(g.savedAmount)}</div>
      </div>
    `).join('') || '<p style="color:#64748b">Aucun objectif</p>';
    setTimeout(() => goals.forEach(g => Charts.drawRing(`ring-${g.id}`, (g.savedAmount/g.targetAmount)*100)), 50);
  },

  renderBudget() {
    const txs = Store.get('pfm_transactions').filter(t => U.getMonthKey(t.date) === this.currentMonth).sort((a,b) => new Date(b.date) - new Date(a.date));
    const cats = Store.get('pfm_categories');
    const list = document.getElementById('budget-list');
    list.innerHTML = txs.map(t => {
      const c = cats.find(x => x.id === t.categoryId);
      const s = c?.subs.find(x => x.id === t.subCategoryId);
      return `<div class="tx-row">
        <div class="tx-info"><h4>${t.label}</h4><div class="tx-meta">${c?.name} › ${s?.name || '-'} • ${U.dateStr(t.date)}</div></div>
        <div class="tx-amount ${t.type}">${t.type==='income'?'+':'-'} ${U.fmt(t.amount)}</div>
        <div class="tx-actions">
          <button onclick="App.deleteTx('${t.id}')">🗑️</button>
        </div>
      </div>`;
    }).join('') || '<p style="text-align:center;color:#64748b;padding:1rem">Aucune transaction ce mois</p>';
  },

  deleteTx(id) {
    if(!confirm('Supprimer ?')) return;
    Store.set('pfm_transactions', Store.get('pfm_transactions').filter(t => t.id !== id));
    this.renderAll();
  },

  renderUpcoming() {
    const ups = Store.get('pfm_upcoming').sort((a,b) => new Date(a.nextDate) - new Date(b.nextDate));
    const cats = Store.get('pfm_categories');
    document.getElementById('upcoming-timeline').innerHTML = ups.map(u => {
      const c = cats.find(x => x.id === u.categoryId);
      return `<div class="timeline-item">
        <div class="timeline-date">${U.dateStr(u.nextDate)}</div>
        <div class="timeline-info"><b>${u.label}</b> (${c?.name})<br><small>${u.frequency} • ${u.autoDebit?'Auto':'Manuel'}</small></div>
        <div class="timeline-amount">-${U.fmt(u.amount)}</div>
        <button class="btn-sm" onclick="App.deleteUp('${u.id}')">✕</button>
      </div>`;
    }).join('') || '<p style="text-align:center;color:#64748b">Aucune charge planifiée</p>';
  },

  deleteUp(id) {
    Store.set('pfm_upcoming', Store.get('pfm_upcoming').filter(u => u.id !== id));
    this.renderUpcoming();
  },

  renderGoals() {
    const goals = Store.get('pfm_goals');
    const grid = document.getElementById('goals-grid');
    grid.innerHTML = goals.map(g => {
      const pct = Math.min(100, (g.savedAmount / g.targetAmount) * 100);
      return `<div class="card">
        <h3>${g.name} ${pct>=100?'🎉':'📈'}</h3>
        <canvas id="goal-canvas-${g.id}" width="100" height="100" style="display:block;margin:0 auto 1rem"></canvas>
        <div style="display:flex;justify-content:space-between;margin-bottom:0.5rem"><span>Cible: ${U.fmt(g.targetAmount)}</span><span>${Math.round(pct)}%</span></div>
        <div style="display:flex;gap:0.5rem">
          <input type="number" id="dep-${g.id}" placeholder="Montant" style="flex:1">
          <button class="btn btn-sm" onclick="App.deposit('${g.id}')">+</button>
          <button class="btn btn-sm btn-outline" onclick="App.deleteGoal('${g.id}')">🗑️</button>
        </div>
      </div>`;
    }).join('') || '<p style="color:#64748b">Créez votre premier objectif</p>';
    setTimeout(() => goals.forEach(g => Charts.drawRing(`goal-canvas-${g.id}`, (g.savedAmount/g.targetAmount)*100)), 50);
  },

  deposit(id) {
    const val = +document.getElementById(`dep-${id}`).value;
    if(!val || val<=0) return;
    const goals = Store.get('pfm_goals');
    const g = goals.find(x => x.id === id);
    g.savedAmount += val;
    if(g.savedAmount >= g.targetAmount) g.status = 'completed';
    Store.set('pfm_goals', goals);
    this.renderGoals(); this.renderDashboard();
  },

  deleteGoal(id) {
    if(!confirm('Supprimer cet objectif ?')) return;
    Store.set('pfm_goals', Store.get('pfm_goals').filter(g => g.id !== id));
    this.renderGoals(); this.renderDashboard();
  },

  renderHistory() {
    let txs = Store.get('pfm_transactions');
    const p = document.getElementById('filter-period').value;
    const cat = document.getElementById('filter-category').value;
    const type = document.getElementById('filter-type').value;
    const start = document.getElementById('filter-start').value;
    const end = document.getElementById('filter-end').value;

    if(p !== 'all') {
      const now = new Date();
      let d = new Date();
      if(p==='1m') d.setMonth(now.getMonth()-1);
      else if(p==='3m') d.setMonth(now.getMonth()-3);
      else if(p==='1y') d.setFullYear(now.getFullYear()-1);
      txs = txs.filter(t => new Date(t.date) >= d);
    }
    if(start) txs = txs.filter(t => t.date >= start);
    if(end) txs = txs.filter(t => t.date <= end);
    if(cat !== 'all') txs = txs.filter(t => t.categoryId === cat);
    if(type !== 'all') txs = txs.filter(t => t.type === type);

    txs.sort((a,b) => new Date(b.date) - new Date(a.date));
    const cats = Store.get('pfm_categories');
    const list = document.getElementById('history-list');
    list.innerHTML = txs.map(t => {
      const c = cats.find(x => x.id === t.categoryId);
      const s = c?.subs.find(x => x.id === t.subCategoryId);
      return `<div class="tx-row">
        <div class="tx-info"><h4>${t.label}</h4><div class="tx-meta">${c?.name} › ${s?.name} • ${U.dateStr(t.date)}</div></div>
        <div class="tx-amount ${t.type}">${t.type==='income'?'+':'-'} ${U.fmt(t.amount)}</div>
      </div>`;
    }).join('') || '<p style="text-align:center;color:#64748b;padding:1rem">Aucun résultat</p>';

    const inc = txs.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
    const exp = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
    document.getElementById('hist-income').textContent = U.fmt(inc);
    document.getElementById('hist-expense').textContent = U.fmt(exp);
    document.getElementById('hist-net').textContent = U.fmt(inc-exp);
    
    const months = new Set(txs.map(t => t.date.slice(0,7))).size || 1;
    document.getElementById('hist-avg').textContent = U.fmt(exp/months);

    // Chips
    const chips = document.getElementById('active-filters');
    chips.innerHTML = '';
    if(cat!=='all') chips.innerHTML += `<span class="chip">Cat: ${cats.find(c=>c.id===cat)?.name} <button onclick="document.getElementById('filter-category').value='all';App.bindFilters()">✕</button></span>`;
    if(type!=='all') chips.innerHTML += `<span class="chip">Type: ${type==='income'?'Revenu':'Dépense'} <button onclick="document.getElementById('filter-type').value='all';App.bindFilters()">✕</button></span>`;
    if(p!=='all') chips.innerHTML += `<span class="chip">Période: ${p} <button onclick="document.getElementById('filter-period').value='all';App.bindFilters()">✕</button></span>`;
  },

  renderCategories() {
    const cats = Store.get('pfm_categories');
    document.getElementById('categories-list').innerHTML = cats.map(c => `
      <div class="cat-card">
        <span><span class="cat-color" style="background:${c.color}"></span>${c.name}</span>
        <button class="btn-sm" onclick="App.deleteCat('${c.id}')">✕</button>
      </div>
    `).join('');
  },

  deleteCat(id) {
    const cats = Store.get('pfm_categories');
    const updated = cats.filter(c => c.id !== id);
    Store.set('pfm_categories', updated);
    this.renderCategories(); this.populateDropdowns();
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());