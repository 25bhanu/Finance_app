
let state = {
    role: 'admin',
    theme: 'dark',
    editingTxId: null,
    txFilter: { search: '', type: '', category: '', month: '', sort: 'date-desc' },
    chartPeriod: '6m',
    transactions: [],
    budgets: []
};

function loadState() {
    try {
        const saved = localStorage.getItem('finlo_state');
        if (saved) {
            const parsed = JSON.parse(saved);
            state.transactions = parsed.transactions || [];
            state.budgets = parsed.budgets || [];
            state.theme = parsed.theme || 'dark';
            state.role = parsed.role || 'admin';
        }
    } catch (e) { }
}

function saveState() {
    try {
        localStorage.setItem('finlo_state', JSON.stringify({
            transactions: state.transactions,
            budgets: state.budgets,
            theme: state.theme,
            role: state.role
        }));
    } catch (e) { }
}

function seedData() {
    if (state.transactions.length > 0) return;
    const now = new Date();
    const seed = [];
    const cats = {
        expense: ['Food', 'Transport', 'Housing', 'Entertainment', 'Shopping', 'Health', 'Utilities', 'Education', 'Other'],
        income: ['Salary', 'Investment', 'Other']
    };
    const descs = {
        Food: ['Whole Foods Market', 'Restaurant dinner', 'Grocery pickup', 'Coffee shop', 'Lunch with team', 'Delivery order'],
        Transport: ['Uber ride', 'Monthly transit pass', 'Gas station', 'Lyft', 'Parking fee'],
        Housing: ['Monthly rent', 'Electric bill', 'Internet service', 'Renter insurance'],
        Entertainment: ['Netflix subscription', 'Spotify premium', 'Movie tickets', 'Concert', 'Steam games'],
        Shopping: ['Amazon order', 'Clothing purchase', 'Online shopping', 'Electronics'],
        Health: ['Gym membership', 'Pharmacy', 'Doctor copay', 'Dental cleaning'],
        Utilities: ['Phone bill', 'Water bill', 'Gas bill'],
        Education: ['Udemy course', 'Books', 'Online subscription'],
        Other: ['ATM withdrawal', 'Miscellaneous'],
        Salary: ['Monthly salary', 'Freelance payment', 'Bonus'],
        Investment: ['Dividend payment', 'Interest earned']
    };

    for (let m = 5; m >= 0; m--) {
        const year = now.getFullYear();
        let month = now.getMonth() - m;
        let adjYear = year;
        if (month < 0) { month += 12; adjYear--; }

        seed.push({ id: `tx_${Date.now()}_${Math.random()}`, date: new Date(adjYear, month, 1).toISOString().split('T')[0], description: 'Monthly salary', category: 'Salary', type: 'income', amount: 5800 });
        if (Math.random() > 0.5) seed.push({ id: `tx_${Date.now()}_${Math.random()}`, date: new Date(adjYear, month, 15).toISOString().split('T')[0], description: 'Dividend payment', category: 'Investment', type: 'income', amount: Math.round(200 + Math.random() * 300) });

        const count = 15 + Math.floor(Math.random() * 6);
        for (let i = 0; i < count; i++) {
            const type = 'expense';
            const cat = cats.expense[Math.floor(Math.random() * cats.expense.length)];
            const day = 1 + Math.floor(Math.random() * 28);
            const amounts = { Food: [8, 120], Transport: [5, 80], Housing: [800, 2200], Entertainment: [10, 60], Shopping: [20, 200], Health: [15, 150], Utilities: [30, 200], Education: [15, 80], Other: [10, 100] };
            const [lo, hi] = amounts[cat] || [10, 100];
            const desc = descs[cat][Math.floor(Math.random() * descs[cat].length)];
            seed.push({
                id: `tx_${Date.now()}_${Math.random()}`,
                date: new Date(adjYear, month, day).toISOString().split('T')[0],
                description: desc, category: cat, type, amount: Math.round(lo + Math.random() * (hi - lo))
            });
        }
    }

    seed.sort((a, b) => new Date(b.date) - new Date(a.date));
    state.transactions = seed;

    state.budgets = [
        { category: 'Food', amount: 600 },
        { category: 'Transport', amount: 200 },
        { category: 'Entertainment', amount: 150 },
        { category: 'Shopping', amount: 300 },
        { category: 'Health', amount: 200 },
        { category: 'Utilities', amount: 250 }
    ];

    saveState();
}

const CAT_COLORS = {
    Food: '#4ade80', Transport: '#60a5fa', Housing: '#f472b6',
    Entertainment: '#a78bfa', Shopping: '#fbbf24', Health: '#2dd4bf',
    Utilities: '#fb923c', Education: '#c8f564', Salary: '#4ade80',
    Investment: '#60a5fa', Other: '#9ca3af'
};

function getCatColor(cat) { return CAT_COLORS[cat] || '#9ca3af'; }

function navigate(page, el) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById('page-' + page).classList.add('active');
    if (el) el.classList.add('active');
    const titles = { dashboard: 'Dashboard', transactions: 'Transactions', insights: 'Insights', budget: 'Budget' };
    document.getElementById('topbarTitle').textContent = titles[page] || page;
    if (page === 'dashboard') renderDashboard();
    if (page === 'transactions') renderTransactions();
    if (page === 'insights') renderInsights();
    if (page === 'budget') renderBudget();
    closeSidebar();
}

function changeRole(role) {
    state.role = role;
    saveState();
    const badge = document.getElementById('roleBadge');
    badge.textContent = role === 'admin' ? 'Admin' : 'Viewer';
    badge.className = `role-badge ${role}`;
    document.querySelectorAll('.admin-only').forEach(el => {
        el.style.display = role === 'admin' ? '' : 'none';
    });
    renderTransactions();
    showToast(role === 'admin' ? '👑 Switched to Admin — full access' : '👁 Switched to Viewer — read only', 'success');
}

function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme === 'light' ? 'light' : '');
    document.getElementById('themeLabel').textContent = state.theme === 'dark' ? '☀️ Light mode' : '🌙 Dark mode';
    saveState();
    setTimeout(() => { destroyCharts(); renderDashboard(); }, 50);
}

let charts = {};
function destroyCharts() {
    Object.values(charts).forEach(c => { try { c.destroy(); } catch (e) { } });
    charts = {};
}

function getChartColors() {
    const isDark = state.theme !== 'light';
    return {
        grid: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)',
        text: isDark ? '#9b9aa8' : '#5c5b6a',
        accent: '#c8f564',
        accentDim: isDark ? 'rgba(200,245,100,0.12)' : 'rgba(74,124,10,0.1)',
        red: '#ff5e57',
        green: '#4ade80',
        redDim: 'rgba(255,94,87,0.2)',
        greenDim: 'rgba(74,222,128,0.2)'
    };
}

function renderTrendChart(months) {
    const c = getChartColors();
    const ctx = document.getElementById('trendChart');
    if (!ctx) return;
    if (charts.trend) charts.trend.destroy();

    const n = state.chartPeriod === '3m' ? 3 : state.chartPeriod === '1y' ? 12 : 6;
    const data = months.slice(-n);
    let balance = 8000;
    const balances = data.map(m => { balance += m.income - m.expenses; return Math.round(balance); });

    charts.trend = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map(m => m.label),
            datasets: [{
                label: 'Balance',
                data: balances,
                borderColor: c.accent,
                backgroundColor: c.accentDim,
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: c.accent,
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
                legend: { display: false }, tooltip: {
                    backgroundColor: '#1e1e24',
                    titleColor: '#f0eff4',
                    bodyColor: '#9b9aa8',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderWidth: 1,
                    callbacks: { label: ctx => '$' + ctx.raw.toLocaleString() }
                }
            },
            scales: {
                x: { grid: { color: c.grid }, ticks: { color: c.text, font: { family: 'DM Mono', size: 11 } } },
                y: { grid: { color: c.grid }, ticks: { color: c.text, font: { family: 'DM Mono', size: 11 }, callback: v => '$' + (v / 1000).toFixed(0) + 'k' } }
            }
        }
    });
}

function renderDonutChart(catData) {
    const ctx = document.getElementById('donutChart');
    if (!ctx) return;
    if (charts.donut) charts.donut.destroy();

    const labels = catData.map(d => d.cat);
    const values = catData.map(d => d.amount);
    const colors = catData.map(d => getCatColor(d.cat));

    charts.donut = new Chart(ctx, {
        type: 'doughnut',
        data: { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: state.theme === 'light' ? '#ffffff' : '#111113', hoverOffset: 6 }] },
        options: {
            responsive: true, maintainAspectRatio: false,
            cutout: '68%',
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#1e1e24',
                    titleColor: '#f0eff4',
                    bodyColor: '#9b9aa8',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderWidth: 1,
                    callbacks: { label: ctx => ' $' + ctx.raw.toLocaleString() + ' (' + Math.round(ctx.raw / values.reduce((a, b) => a + b, 0) * 100) + '%)' }
                }
            }
        }
    });

    const total = values.reduce((a, b) => a + b, 0);
    document.getElementById('catLegend').innerHTML = catData.slice(0, 5).map(d => `
    <div class="cat-item">
      <span class="cat-dot" style="background:${getCatColor(d.cat)};"></span>
      <span class="cat-name">${d.cat}</span>
      <span class="cat-amount">$${d.amount.toLocaleString()}</span>
      <span class="cat-pct">${Math.round(d.amount / total * 100)}%</span>
    </div>
  `).join('');
}

function renderBarChart(months) {
    const c = getChartColors();
    const ctx = document.getElementById('barChart');
    if (!ctx) return;
    if (charts.bar) charts.bar.destroy();

    const last4 = months.slice(-4);
    charts.bar = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: last4.map(m => m.label),
            datasets: [
                { label: 'Income', data: last4.map(m => m.income), backgroundColor: c.greenDim, borderColor: c.green, borderWidth: 1.5, borderRadius: 6 },
                { label: 'Expenses', data: last4.map(m => m.expenses), backgroundColor: c.redDim, borderColor: c.red, borderWidth: 1.5, borderRadius: 6 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { backgroundColor: '#1e1e24', titleColor: '#f0eff4', bodyColor: '#9b9aa8', borderColor: 'rgba(255,255,255,0.12)', borderWidth: 1 }
            },
            scales: {
                x: { grid: { display: false }, ticks: { color: getChartColors().text, font: { family: 'DM Mono', size: 11 } } },
                y: { grid: { color: getChartColors().grid }, ticks: { color: getChartColors().text, font: { family: 'DM Mono', size: 11 }, callback: v => '$' + (v / 1000).toFixed(0) + 'k' } }
            }
        }
    });
}

function getMonthlyData() {
    const months = {};
    state.transactions.forEach(tx => {
        const d = new Date(tx.date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (!months[key]) months[key] = { key, label: d.toLocaleString('default', { month: 'short' }) + ' ' + d.getFullYear().toString().slice(2), income: 0, expenses: 0, txCount: 0 };
        if (tx.type === 'income') months[key].income += tx.amount;
        else months[key].expenses += tx.amount;
        months[key].txCount++;
    });
    return Object.values(months).sort((a, b) => a.key.localeCompare(b.key));
}

function getCurrentMonthTx() {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return state.transactions.filter(tx => tx.date.startsWith(ym));
}

function getLastMonthTx() {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return state.transactions.filter(tx => tx.date.startsWith(ym));
}

function sumBy(txs, type) {
    return txs.filter(t => t.type === type).reduce((a, t) => a + t.amount, 0);
}

function getCatData(txs) {
    const cats = {};
    txs.filter(t => t.type === 'expense').forEach(t => { cats[t.category] = (cats[t.category] || 0) + t.amount; });
    return Object.entries(cats).map(([cat, amount]) => ({ cat, amount })).sort((a, b) => b.amount - a.amount);
}

function totalBalance() {
    return state.transactions.reduce((a, t) => t.type === 'income' ? a + t.amount : a - t.amount, 8000);
}

function renderDashboard() {
    const months = getMonthlyData();
    const curTx = getCurrentMonthTx();
    const prevTx = getLastMonthTx();
    const curIncome = sumBy(curTx, 'income');
    const curExpenses = sumBy(curTx, 'expense');
    const prevIncome = sumBy(prevTx, 'income');
    const prevExpenses = sumBy(prevTx, 'expense');
    const balance = totalBalance();
    const savRate = curIncome > 0 ? Math.round((curIncome - curExpenses) / curIncome * 100) : 0;
    const prevSavRate = prevIncome > 0 ? Math.round((prevIncome - prevExpenses) / prevIncome * 100) : 0;

    document.getElementById('statBalance').textContent = '$' + balance.toLocaleString();
    document.getElementById('statIncome').textContent = '$' + curIncome.toLocaleString();
    document.getElementById('statExpenses').textContent = '$' + curExpenses.toLocaleString();
    document.getElementById('statSavings').textContent = savRate + '%';

    const incomeChg = prevIncome > 0 ? Math.round((curIncome - prevIncome) / prevIncome * 100) : 0;
    const expChg = prevExpenses > 0 ? Math.round((curExpenses - prevExpenses) / prevExpenses * 100) : 0;
    const savChg = savRate - prevSavRate;

    document.getElementById('statIncomeChange').textContent = (incomeChg >= 0 ? '↑ ' : '↓ ') + Math.abs(incomeChg) + '% vs last month';
    document.getElementById('statIncomeChange').className = 'stat-change ' + (incomeChg >= 0 ? 'up' : 'down');
    document.getElementById('statExpensesChange').textContent = (expChg >= 0 ? '↑ ' : '↓ ') + Math.abs(expChg) + '% vs last month';
    document.getElementById('statExpensesChange').className = 'stat-change ' + (expChg <= 0 ? 'up' : 'down');
    document.getElementById('statSavingsChange').textContent = (savChg >= 0 ? '↑ ' : '↓ ') + Math.abs(savChg) + '% this month';
    document.getElementById('statSavingsChange').className = 'stat-change ' + (savChg >= 0 ? 'up' : 'down');

    const h = new Date().getHours();
    document.getElementById('greetingTime').textContent = h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';
    document.getElementById('dateDisplay').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    destroyCharts();
    renderTrendChart(months);
    const catData = getCatData(curTx.length ? curTx : state.transactions.slice(0, 20));
    renderDonutChart(catData);
    renderBarChart(months);

    const recent = [...state.transactions].slice(0, 5);
    document.getElementById('recentTxList').innerHTML = recent.length ? recent.map(tx => `
    <div class="cat-item">
      <span class="cat-dot" style="background:${getCatColor(tx.category)};"></span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${tx.description}</div>
        <div style="font-size:11px;color:var(--text3);">${tx.category} · ${formatDate(tx.date)}</div>
      </div>
      <span class="${tx.type === 'income' ? 'tx-amount-pos' : 'tx-amount-neg'}">${tx.type === 'income' ? '+' : '-'}$${tx.amount.toLocaleString()}</span>
    </div>
  `).join('') : '<div class="empty-state"><div class="empty-state-icon">💸</div><p>No transactions yet.</p></div>';

    document.getElementById('txCount').textContent = state.transactions.length;

    const prevBalance = balance - (curIncome - curExpenses);
    const balChg = prevBalance > 0 ? Math.round((balance - prevBalance) / prevBalance * 100) : 0;
    document.getElementById('statBalanceChange').textContent = (balChg >= 0 ? '↑ ' : '↓ ') + Math.abs(balChg) + '% this month';
    document.getElementById('statBalanceChange').className = 'stat-change ' + (balChg >= 0 ? 'up' : 'down');
}

function setChartPeriod(period, btn) {
    state.chartPeriod = period;
    document.querySelectorAll('#page-dashboard .btn-ghost').forEach(b => { b.style.background = ''; b.style.color = ''; });
    if (btn) { btn.style.background = 'var(--bg4)'; btn.style.color = 'var(--text)'; }
    const months = getMonthlyData();
    if (charts.trend) charts.trend.destroy();
    renderTrendChart(months);
}

function filterTransactions() {
    state.txFilter.search = document.getElementById('txSearch').value.toLowerCase();
    state.txFilter.type = document.getElementById('filterType').value;
    state.txFilter.category = document.getElementById('filterCategory').value;
    state.txFilter.month = document.getElementById('filterMonth').value;
    state.txFilter.sort = document.getElementById('sortBy').value;
    renderTransactions();
}

function setSortColumn(col) {
    const cur = state.txFilter.sort;
    const [curCol, curDir] = cur.split('-');
    state.txFilter.sort = curCol === col ? `${col}-${curDir === 'asc' ? 'desc' : 'asc'}` : `${col}-desc`;
    document.getElementById('sortBy').value = state.txFilter.sort;
    renderTransactions();
}

function renderTransactions() {
    const cats = [...new Set(state.transactions.map(t => t.category))].sort();
    const catSel = document.getElementById('filterCategory');
    const curCat = catSel.value;
    catSel.innerHTML = '<option value="">All Categories</option>' + cats.map(c => `<option value="${c}">${c}</option>`).join('');
    catSel.value = curCat;

    const months = [...new Set(state.transactions.map(t => t.date.slice(0, 7)))].sort().reverse();
    const monSel = document.getElementById('filterMonth');
    const curMon = monSel.value;
    monSel.innerHTML = '<option value="">All Months</option>' + months.map(m => {
        const [y, mo] = m.split('-');
        const label = new Date(+y, +mo - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' });
        return `<option value="${m}">${label}</option>`;
    }).join('');
    monSel.value = curMon;

    let txs = [...state.transactions];
    if (state.txFilter.search) txs = txs.filter(t => t.description.toLowerCase().includes(state.txFilter.search) || t.category.toLowerCase().includes(state.txFilter.search));
    if (state.txFilter.type) txs = txs.filter(t => t.type === state.txFilter.type);
    if (state.txFilter.category) txs = txs.filter(t => t.category === state.txFilter.category);
    if (state.txFilter.month) txs = txs.filter(t => t.date.startsWith(state.txFilter.month));

    const [sc, sd] = (state.txFilter.sort || 'date-desc').split('-');
    txs.sort((a, b) => {
        let av = a[sc], bv = b[sc];
        if (sc === 'date') { av = new Date(av); bv = new Date(bv); }
        if (sc === 'amount') { av = +av; bv = +bv; }
        if (av < bv) return sd === 'asc' ? -1 : 1;
        if (av > bv) return sd === 'asc' ? 1 : -1;
        return 0;
    });

    const isAdmin = state.role === 'admin';
    const tbody = document.getElementById('txTableBody');
    const empty = document.getElementById('txEmpty');

    if (txs.length === 0) {
        tbody.innerHTML = '';
        empty.style.display = 'block';
    } else {
        empty.style.display = 'none';
        tbody.innerHTML = txs.map(tx => `
      <tr>
        <td style="color:var(--text2);font-family:'DM Mono',monospace;font-size:12px;">${formatDate(tx.date)}</td>
        <td style="font-weight:500;">${tx.description}</td>
        <td><span class="tx-cat-badge" style="background:${getCatColor(tx.category)}22;color:${getCatColor(tx.category)};">${tx.category}</span></td>
        <td><span style="font-size:11px;font-weight:600;padding:3px 10px;border-radius:20px;background:${tx.type === 'income' ? 'var(--green-bg)' : 'var(--red-bg)'};color:${tx.type === 'income' ? 'var(--green)' : 'var(--red)'};">${tx.type}</span></td>
        <td style="text-align:right;"><span class="${tx.type === 'income' ? 'tx-amount-pos' : 'tx-amount-neg'}">${tx.type === 'income' ? '+' : '-'}$${tx.amount.toLocaleString()}</span></td>
        <td class="admin-only" style="${isAdmin ? '' : 'display:none'}">
          <div class="tx-actions">
            <button class="btn btn-ghost btn-sm" onclick="editTransaction('${tx.id}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteTransaction('${tx.id}')">Del</button>
          </div>
        </td>
      </tr>
    `).join('');
    }

    document.getElementById('txCount2').textContent = `Showing ${txs.length} of ${state.transactions.length} transactions`;
    document.getElementById('txCount').textContent = state.transactions.length;
}

function formatDate(d) {
    return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function openModal(prefill) {
    state.editingTxId = null;
    document.getElementById('modalTitle').textContent = 'Add Transaction';
    document.getElementById('formDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('formType').value = 'expense';
    document.getElementById('formDesc').value = '';
    document.getElementById('formAmount').value = '';
    document.getElementById('formCategory').value = 'Food';
    toggleFormType();
    document.getElementById('txModal').style.display = 'flex';
}

function editTransaction(id) {
    const tx = state.transactions.find(t => t.id === id);
    if (!tx) return;
    state.editingTxId = id;
    document.getElementById('modalTitle').textContent = 'Edit Transaction';
    document.getElementById('formDate').value = tx.date;
    document.getElementById('formType').value = tx.type;
    document.getElementById('formDesc').value = tx.description;
    document.getElementById('formAmount').value = tx.amount;
    document.getElementById('formCategory').value = tx.category;
    toggleFormType();
    document.getElementById('txModal').style.display = 'flex';
}

function toggleFormType() {
    const type = document.getElementById('formType').value;
    const catSel = document.getElementById('formCategory');
    const incCats = ['Salary', 'Investment', 'Other'];
    const expCats = ['Food', 'Transport', 'Housing', 'Entertainment', 'Shopping', 'Health', 'Utilities', 'Education', 'Other'];
    const cats = type === 'income' ? incCats : expCats;
    catSel.innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('');
}

function closeModal() { document.getElementById('txModal').style.display = 'none'; }
function handleModalClick(e) { if (e.target.classList.contains('modal-overlay')) closeModal(); }

function saveTransaction() {
    const date = document.getElementById('formDate').value;
    const desc = document.getElementById('formDesc').value.trim();
    const amount = parseFloat(document.getElementById('formAmount').value);
    const type = document.getElementById('formType').value;
    const category = document.getElementById('formCategory').value;

    if (!date || !desc || !amount || amount <= 0) { showToast('Please fill in all fields correctly.', 'error'); return; }

    if (state.editingTxId) {
        const idx = state.transactions.findIndex(t => t.id === state.editingTxId);
        if (idx !== -1) state.transactions[idx] = { ...state.transactions[idx], date, description: desc, amount, type, category };
        showToast('Transaction updated ✓', 'success');
    } else {
        state.transactions.unshift({ id: 'tx_' + Date.now(), date, description: desc, amount, type, category });
        showToast('Transaction added ✓', 'success');
    }

    state.transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
    saveState();
    closeModal();

    const activePage = document.querySelector('.page.active').id.replace('page-', '');
    if (activePage === 'dashboard') renderDashboard();
    if (activePage === 'transactions') renderTransactions();
}

function deleteTransaction(id) {
    if (!confirm('Delete this transaction?')) return;
    state.transactions = state.transactions.filter(t => t.id !== id);
    saveState();
    renderTransactions();
    showToast('Transaction deleted', 'success');
}

function renderInsights() {
    const curTx = getCurrentMonthTx();
    const prevTx = getLastMonthTx();
    const months = getMonthlyData();

    const catData = getCatData(curTx);
    const topCat = catData[0];
    const curIncome = sumBy(curTx, 'income');
    const curExpenses = sumBy(curTx, 'expense');
    const savRate = curIncome > 0 ? ((curIncome - curExpenses) / curIncome * 100).toFixed(1) : 0;
    const daysInMonth = new Date().getDate();
    const avgDaily = daysInMonth > 0 ? (curExpenses / daysInMonth).toFixed(0) : 0;

    document.getElementById('insightHighCat').textContent = topCat ? topCat.cat : 'N/A';
    document.getElementById('insightHighCatText').textContent = topCat ? `$${topCat.amount.toLocaleString()} spent on ${topCat.cat}` : 'No data';
    document.getElementById('insightSavRate').textContent = savRate + '%';
    document.getElementById('insightDaily').textContent = '$' + parseInt(avgDaily).toLocaleString();

    const last4 = months.slice(-4);
    const maxVal = Math.max(...last4.map(m => Math.max(m.income, m.expenses)));
    document.getElementById('monthComparison').innerHTML = last4.map(m => `
    <div style="margin-bottom:14px;">
      <div style="font-size:11px;font-weight:600;color:var(--text3);margin-bottom:6px;">${m.label}</div>
      <div class="month-bar-row"><span class="month-label" style="font-size:11px;color:var(--green);">In</span><div class="month-bar-outer"><div class="month-bar-inner" style="width:${maxVal > 0 ? m.income / maxVal * 100 : 0}%;background:var(--green);"></div></div><span class="month-val">$${m.income.toLocaleString()}</span></div>
      <div class="month-bar-row" style="margin-top:4px;"><span class="month-label" style="font-size:11px;color:var(--red);">Out</span><div class="month-bar-outer"><div class="month-bar-inner" style="width:${maxVal > 0 ? m.expenses / maxVal * 100 : 0}%;background:var(--red);"></div></div><span class="month-val">$${m.expenses.toLocaleString()}</span></div>
    </div>
  `).join('');

    const total = catData.reduce((a, c) => a + c.amount, 0);
    document.getElementById('catBreakdown').innerHTML = catData.slice(0, 6).map(d => `
    <div class="cat-item">
      <span class="cat-dot" style="background:${getCatColor(d.cat)};"></span>
      <span class="cat-name">${d.cat}</span>
      <div style="flex:2;">
        <div class="progress-bar"><div class="progress-fill" style="width:${total > 0 ? d.amount / total * 100 : 0}%;background:${getCatColor(d.cat)};"></div></div>
      </div>
      <span class="cat-pct">${total > 0 ? Math.round(d.amount / total * 100) : 0}%</span>
    </div>
  `).join('');

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dowSpend = [0, 0, 0, 0, 0, 0, 0];
    state.transactions.filter(t => t.type === 'expense').forEach(t => {
        dowSpend[new Date(t.date + 'T12:00:00').getDay()] += t.amount;
    });
    const maxDow = Math.max(...dowSpend);
    document.getElementById('heatmap').style.gridTemplateColumns = 'repeat(7,1fr)';
    document.getElementById('heatmap').innerHTML = days.map((d, i) => {
        const pct = maxDow > 0 ? dowSpend[i] / maxDow : 0;
        const opacity = 0.1 + pct * 0.9;
        return `
      <div style="text-align:center;">
        <div style="font-size:11px;color:var(--text3);margin-bottom:6px;">${d}</div>
        <div style="height:48px;border-radius:8px;background:var(--red);opacity:${opacity.toFixed(2)};"></div>
        <div style="font-size:11px;color:var(--text2);margin-top:4px;font-family:'DM Mono',monospace;">$${Math.round(dowSpend[i] / 1000).toFixed(0)}k</div>
      </div>
    `;
    }).join('');

    const prevIncome = sumBy(prevTx, 'income');
    const prevExpenses = sumBy(prevTx, 'expense');
    const expChg = prevExpenses > 0 ? ((curExpenses - prevExpenses) / prevExpenses * 100).toFixed(0) : 0;
    document.getElementById('topInsight').textContent = topCat
        ? `Your biggest spend is ${topCat.cat} at $${topCat.amount.toLocaleString()} this month — ${expChg > 0 ? `expenses are up ${Math.abs(expChg)}% vs last month.` : expChg < 0 ? `expenses are down ${Math.abs(expChg)}% vs last month. Great progress!` : 'similar to last month.'}`
        : 'Add some transactions to see insights here.';

    const incChg = prevIncome > 0 ? ((curIncome - prevIncome) / prevIncome * 100).toFixed(1) : 0;
    document.getElementById('momStats').innerHTML = `
    <div class="cat-item"><span class="cat-name">Income change</span><span class="${incChg >= 0 ? 'tx-amount-pos' : 'tx-amount-neg'}">${incChg >= 0 ? '+' : ''}${incChg}%</span></div>
    <div class="cat-item"><span class="cat-name">Expense change</span><span class="${expChg <= 0 ? 'tx-amount-pos' : 'tx-amount-neg'}">${expChg >= 0 ? '+' : ''}${expChg}%</span></div>
    <div class="cat-item"><span class="cat-name">Net savings</span><span class="tx-amount-pos">$${(curIncome - curExpenses).toLocaleString()}</span></div>
    <div class="cat-item"><span class="cat-name">Savings rate</span><span style="font-family:'DM Mono',monospace;">${savRate}%</span></div>
  `;

    document.getElementById('txStats').innerHTML = `
    <div class="cat-item"><span class="cat-name">This month</span><span style="font-family:'DM Mono',monospace;">${curTx.length} tx</span></div>
    <div class="cat-item"><span class="cat-name">Last month</span><span style="font-family:'DM Mono',monospace;">${prevTx.length} tx</span></div>
    <div class="cat-item"><span class="cat-name">All time</span><span style="font-family:'DM Mono',monospace;">${state.transactions.length} tx</span></div>
    <div class="cat-item"><span class="cat-name">Categories</span><span style="font-family:'DM Mono',monospace;">${catData.length} active</span></div>
  `;
}

function renderBudget() {
    const curTx = getCurrentMonthTx();
    const catData = getCatData(curTx);
    const catMap = {};
    catData.forEach(d => catMap[d.cat] = d.amount);

    if (state.budgets.length === 0) {
        document.getElementById('budgetList').innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div class="empty-state-icon">📊</div><p>No budgets set yet. Click "Set Budget" to start.</p></div>`;
        return;
    }

    document.getElementById('budgetList').innerHTML = state.budgets.map(b => {
        const spent = catMap[b.category] || 0;
        const pct = Math.min(spent / b.amount * 100, 100);
        const over = spent > b.amount;
        const color = over ? 'var(--red)' : pct > 75 ? 'var(--amber)' : 'var(--green)';
        return `
      <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <div>
            <div style="font-size:14px;font-weight:700;">${b.category}</div>
            <div style="font-size:11px;color:var(--text3);">Monthly budget</div>
          </div>
          <span class="tx-cat-badge" style="background:${getCatColor(b.category)}22;color:${getCatColor(b.category)};">$${b.amount.toLocaleString()}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px;">
          <span style="color:var(--text2);">Spent: <strong style="color:${color};">$${spent.toLocaleString()}</strong></span>
          <span style="color:var(--text3);">Left: $${Math.max(b.amount - spent, 0).toLocaleString()}</span>
        </div>
        <div class="progress-bar" style="height:8px;">
          <div class="progress-fill" style="width:${pct}%;background:${color};"></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
          <span style="font-size:11px;color:${color};font-weight:600;">${Math.round(pct)}% used${over ? ' — OVER BUDGET' : ''}</span>
          <button class="btn btn-ghost btn-sm admin-only" onclick="deleteBudget('${b.category}')" style="${state.role === 'admin' ? '' : 'display:none'}">Remove</button>
        </div>
      </div>
    `;
    }).join('');
}

function openBudgetModal() { document.getElementById('budgetModal').style.display = 'flex'; }
function closeBudgetModal() { document.getElementById('budgetModal').style.display = 'none'; }
function handleBudgetModalClick(e) { if (e.target.classList.contains('modal-overlay')) closeBudgetModal(); }

function saveBudget() {
    const cat = document.getElementById('budgetCategory').value;
    const amt = parseFloat(document.getElementById('budgetAmount').value);
    if (!amt || amt <= 0) { showToast('Enter a valid amount', 'error'); return; }
    const existing = state.budgets.findIndex(b => b.category === cat);
    if (existing !== -1) state.budgets[existing].amount = amt;
    else state.budgets.push({ category: cat, amount: amt });
    saveState();
    closeBudgetModal();
    renderBudget();
    showToast('Budget saved ✓', 'success');
}

function deleteBudget(cat) {
    state.budgets = state.budgets.filter(b => b.category !== cat);
    saveState();
    renderBudget();
    showToast('Budget removed', 'success');
}

function exportData() {
    const csv = ['Date,Description,Category,Type,Amount',
        ...state.transactions.map(t => `${t.date},"${t.description}",${t.category},${t.type},${t.amount}`)
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'finlo-transactions.csv';
    a.click();
    showToast('Exported as CSV ✓', 'success');
}

function showToast(msg, type = 'success') {
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<span>${type === 'success' ? '✓' : '⚠'}</span> ${msg}`;
    document.getElementById('toastContainer').appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity 0.3s'; setTimeout(() => t.remove(), 300); }, 3000);
}

function openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarOverlay').classList.add('show');
}
function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('show');
}

loadState();
seedData();

if (state.theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
    document.getElementById('themeLabel').textContent = '🌙 Dark mode';
}

document.getElementById('roleSelector').value = state.role;
changeRole(state.role);

renderDashboard();