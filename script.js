
const balanceEl = document.getElementById("balance");
const transactionsList = document.getElementById("transactions");
const form = document.getElementById("transaction-form");
const textInput = document.getElementById("text");
const amountInput = document.getElementById("amount");
const categoryInput = document.getElementById("category");
const toggleDarkBtn = document.getElementById("toggle-dark");
const chartCanvas = document.getElementById("expenseChart");

const analyzeBtn = document.getElementById("analyze-btn");
const impactMessageEl = document.getElementById("impact-message");
const impactBreakdownEl = document.getElementById("impact-breakdown");
const impactActionsEl = document.getElementById("impact-actions");

// STEP 2: Load & save transactions
let transactions = JSON.parse(localStorage.getItem("transactions")) || [];

function saveTransactions() {
  localStorage.setItem("transactions", JSON.stringify(transactions));
}

// Helper: format currency (INR)
function formatCurrency(value) {
  // Ensure numeric then format
  const num = Number(value) || 0;
  return "₹" + num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

// STEP 3: Render transactions with animations
function renderTransactions() {
  transactionsList.innerHTML = "";
  let total = 0;

  transactions.forEach((transaction, index) => {
    const li = document.createElement("li");

    const sign = transaction.amount > 0 ? "+" : "-";
    const color = transaction.amount > 0 ? "text-green-500" : "text-red-500";

    total += transaction.amount;

    li.className = "flex justify-between items-center bg-white dark:bg-gray-700 p-3 rounded-lg shadow-sm hover:shadow-md transition-all fade-slide-in";
    li.innerHTML = `
      <div>
        <div class="font-medium">${transaction.text} <span class="text-sm text-gray-500 dark:text-gray-300">(${transaction.category})</span></div>
        <div class="text-xs text-gray-400">${transaction.date || ''}</div>
      </div>
      <div class="flex items-center gap-3">
        <div class="${color} font-semibold text-lg">${sign}${formatCurrency(Math.abs(transaction.amount))}</div>
        <button class="delete-btn bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-lg transition">Delete</button>
      </div>
    `;

    // Attach delete handler that animates out
    li.querySelector('.delete-btn').addEventListener('click', () => {
      li.classList.add('fade-slide-out');
      setTimeout(() => {
        transactions.splice(index, 1);
        saveTransactions();
        renderTransactions();
      }, 300);
    });

    transactionsList.appendChild(li);
  });

  balanceEl.textContent = formatCurrency(total);
  updateChart();
}

// STEP 4: Add new transaction
form.addEventListener("submit", (e) => {
  e.preventDefault();

  const text = textInput.value.trim();
  const amount = Number(amountInput.value);
  const category = categoryInput.value || "Other";

  if (!text || !category || isNaN(amount)) {
    alert('Please enter a valid description, amount (use negative for expenses), and category.');
    return;
  }

  const newTx = {
    text,
    amount,
    category,
    date: new Date().toLocaleString()
  };

  transactions.push(newTx);
  saveTransactions();

  // Clear inputs
  textInput.value = '';
  amountInput.value = '';
  categoryInput.value = '';

  renderTransactions();
});

// STEP 5: Chart.js with dark mode support & animations
let expenseChart;

function getChartColors() {
  const isDark = document.documentElement.classList.contains('dark');
  return {
    background: ['#f87171', '#60a5fa', '#34d399', '#fbbf24', '#a78bfa', '#fb7185', '#60a5fa'],
    text: isDark ? '#e5e7eb' : '#111827'
  };
}

function updateChart() {
  const categoryTotals = {};

  transactions.forEach((transaction) => {
    if (transaction.amount < 0) {
      categoryTotals[transaction.category] = (categoryTotals[transaction.category] || 0) + Math.abs(transaction.amount);
    }
  });

  const labels = Object.keys(categoryTotals);
  const data = Object.values(categoryTotals);
  const colors = getChartColors();

  if (expenseChart) {
    expenseChart.data.labels = labels;
    expenseChart.data.datasets[0].data = data;
    expenseChart.data.datasets[0].backgroundColor = colors.background.slice(0, labels.length);
    expenseChart.options.plugins.legend.labels.color = colors.text;
    expenseChart.options.plugins.title.color = colors.text;
    expenseChart.update();
  } else {
    const ctx = chartCanvas.getContext('2d');
    expenseChart = new Chart(ctx, {
      type: 'pie',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          backgroundColor: colors.background.slice(0, labels.length)
        }]
      },
      options: {
        responsive: true,
        animation: {
          animateScale: true,
          animateRotate: true,
          duration: 800,
          easing: 'easeOutQuart'
        },
        plugins: {
          legend: { position: 'bottom', labels: { color: colors.text } },
          title: { display: true, text: 'Expenses by Category', color: colors.text }
        }
      }
    });
  }
}

// STEP 6: Social Impact Analysis
// Basic offline classifier + impact calculator (no external API)
function categorizeTransaction(tx) {
  // Lowercase category and text for naive matching
  const cat = (tx.category || '').toLowerCase();
  const text = (tx.text || '').toLowerCase();

  // Needs: bills, food, transport, health, education, salary (income)
  const needs = ['bills', 'food', 'transport', 'health', 'education'];
  // Wants: shopping, entertainment, luxury
  const wants = ['shopping', 'entertainment', 'luxury', 'dining', 'restaurants'];
  // Eco-friendly hints
  const eco = ['eco', 'organic', 'sustainable'];

  if (needs.some(k => cat.includes(k) || text.includes(k))) return 'Need';
  if (wants.some(k => cat.includes(k) || text.includes(k))) return 'Want';
  if (eco.some(k => cat.includes(k) || text.includes(k))) return 'Eco';
  // Fallback: if amount positive -> Income, negative -> Want by default
  return tx.amount > 0 ? 'Income' : 'Want';
}

function analyzeSpending() {
  if (transactions.length === 0) {
    impactMessageEl.textContent = "No transactions to analyze yet. Add some expenses and try again!";
    impactBreakdownEl.innerHTML = '';
    impactActionsEl.innerHTML = '';
    return;
  }

  // Accumulators
  let totalExpenses = 0;
  let needsTotal = 0;
  let wantsTotal = 0;
  let ecoTotal = 0;
  let wastefulTotal = 0;

  transactions.forEach(t => {
    if (t.amount >= 0) return; // only consider expenses (negative amounts)
    const absAmt = Math.abs(t.amount);
    totalExpenses += absAmt;

    const cat = categorizeTransaction(t);
    if (cat === 'Need') needsTotal += absAmt;
    else if (cat === 'Eco') ecoTotal += absAmt;
    else if (cat === 'Want') wantsTotal += absAmt;
    else wastefulTotal += absAmt;
  });

  // Strategy: suggest redirecting a fraction of Wants/Wasteful to social causes
  const redirectable = wantsTotal * 0.25 + wastefulTotal * 0.5; // 25% of wants + 50% of clear waste
  const redirect = Math.round((redirectable + Number.EPSILON) * 100) / 100; // round to 2 decimals

  // Real-world impact conversions (configurable)
  const impactCosts = {
    meal: 50,         // ₹50 -> one meal for a child
    tree: 100,        // ₹100 -> one sapling planted & cared for
    medKit: 250       // ₹250 -> basic medical kit / supplies
  };

  const meals = Math.floor(redirect / impactCosts.meal);
  const trees = Math.floor(redirect / impactCosts.tree);
  const medKits = Math.floor(redirect / impactCosts.medKit);

  // Build message
  let message = `Total monthly expenses: ${formatCurrency(totalExpenses)}. `;
  message += `Estimated needs: ${formatCurrency(needsTotal)}; wants: ${formatCurrency(wantsTotal)}; eco-friendly: ${formatCurrency(ecoTotal)}. `;
  if (redirect > 0) {
    message += `If you redirected ${formatCurrency(redirect)} (about 25% of non-essential spending) — you could:`;
  } else {
    message += `We couldn't find much non-essential spending to redirect right now.`;
  }

  // Populate breakdown list
  const breakdownItems = [
    `Provide ~${meals} meals (₹${impactCosts.meal} each).`,
    `Plant ~${trees} trees (₹${impactCosts.tree} each).`,
    `Provide ~${medKits} basic medical kits (₹${impactCosts.medKit} each).`
  ];

  // Show on UI
  impactMessageEl.textContent = message;
  impactBreakdownEl.innerHTML = breakdownItems.map(i => `<li>• ${i}</li>`).join('');

  // Action buttons: quick simulate donation / "apply suggestion"
  impactActionsEl.innerHTML = ''; // clear
  if (redirect > 0) {
    // Simulate donate button — creates a "donation" transaction and removes from wants proportionally
    const donateBtn = document.createElement('button');
    donateBtn.className = 'bg-blue-500 text-white px-3 py-2 rounded hover:bg-blue-600 transition text-sm';
    donateBtn.textContent = `Simulate Donate ${formatCurrency(redirect)}`;
    donateBtn.addEventListener('click', () => {
      // Create a donation (expense) entry for the redirect amount
      transactions.push({
        text: 'Donation (simulated)',
        amount: -redirect,
        category: 'Donation',
        date: new Date().toLocaleString()
      });
      // Optionally reduce some wants proportionally (lightweight simulation: do nothing to previous entries)
      saveTransactions();
      renderTransactions();
      impactMessageEl.textContent = `Thanks! Simulated donating ${formatCurrency(redirect)}. You can replace simulated action with a real donation outside the app.`;
      impactBreakdownEl.innerHTML = '';
      impactActionsEl.innerHTML = '';
    });

    const tipsBtn = document.createElement('button');
    tipsBtn.className = 'bg-gray-200 dark:bg-gray-700 px-3 py-2 rounded text-sm';
    tipsBtn.textContent = 'Practical Tips to Save';
    tipsBtn.addEventListener('click', () => {
      alert(`Tips:\n• Reduce dining out by 1 meal/week.\n• Delay one non-essential purchase.\n• Compare cheaper transport options.\nThese small moves add up — try redirecting 10-25% of your wants.`);
    });

    impactActionsEl.appendChild(donateBtn);
    impactActionsEl.appendChild(tipsBtn);
  } else {
    const encourage = document.createElement('div');
    encourage.className = 'text-sm text-gray-600 dark:text-gray-300';
    encourage.textContent = 'Keep tracking! The Social Impact analyzer will find redirectable amounts when non-essential spending grows.';
    impactActionsEl.appendChild(encourage);
  }
}

// Analyze button handler
analyzeBtn.addEventListener('click', analyzeSpending);

// STEP 7: Dark mode toggle
function applyDarkMode(isDark) {
  if (isDark) {
    document.documentElement.classList.add('dark');
    localStorage.setItem('darkMode', 'enabled');
  } else {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('darkMode', 'disabled');
  }
  updateChart();
  document.getElementById('dark-icon').textContent = isDark ? '🌜' : '🌙';
}

// Load preference
if (localStorage.getItem('darkMode') === 'enabled') applyDarkMode(true);
else applyDarkMode(false);

// Toggle handler
toggleDarkBtn.addEventListener('click', () => {
  const isDark = document.documentElement.classList.contains('dark');
  applyDarkMode(!isDark);
});

// Initialization
renderTransactions();

// Optional: keyboard shortcut Ctrl/Cmd + D toggles theme
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
    const isDark = document.documentElement.classList.contains('dark');
    applyDarkMode(!isDark);
  }
});
