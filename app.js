// Finance App - Main JavaScript

// State Management
let state = {
    accounts: {},
    accountsMeta: {}, // Store account names and icons
    profits: [],
    debts: [],
    spendings: [],
    goals: [], // Financial goals
    completedGoals: [],
    goalsStorageAccount: null, // The account where all goals money is stored
    obligations: {
        tithe: 0,
        seed1: 0,
        seed2: 0,
        churchBuilding: 0,
        mum: 0
    },
    calcHistory: [],
    transactions: [],
    expectedMoney: [] // Notes for expected money/reimbursements
};

// Current action tracking
let currentAction = {
    type: null, // 'add' or 'subtract'
    account: null
};

let currentDebtId = null;
let currentProfitId = null;
let selectedIcon = '💰';
let currentObligation = null; // 'tithe' or 'seed'
let confirmAction = null; // Store the function to execute after confirmation
let currentSpendingId = null;
let currentGoalId = null;
let currentSavingsKey = null;
let savingsEditMode = false;

// Calculator state
let calcCurrent = '0';
let calcPrevious = null;
let calcOperator = null;
let calcNewNumber = true;
let currentTransactionFilter = 'all';

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    loadState();
    initializeDefaultAccounts();
    initializeSectionStates();
    render();
    setupEventListeners();
    registerServiceWorker();
});

// Initialize section collapse states
function initializeSectionStates() {
    const savedStates = localStorage.getItem('sectionStates');
    if (savedStates) {
        const states = JSON.parse(savedStates);
        Object.keys(states).forEach(section => {
            if (states[section].collapsed) {
                const content = document.getElementById(`${section}Content`);
                const icon = document.getElementById(`${section}ToggleIcon`);
                if (content && icon) {
                    content.classList.add('collapsed');
                    icon.textContent = '▶';
                }
            }
        });
    }
}

// Initialize default accounts if none exist
function initializeDefaultAccounts() {
    if (Object.keys(state.accounts).length === 0) {
        state.accounts = {
            bank: 0,
            cash: 0,
            savings1: 0,
            savings2: 0
        };
        state.accountsMeta = {
            bank: { name: 'Bank', icon: '🏦', order: 0 },
            cash: { name: 'Cash', icon: '💵', order: 1 },
            savings1: { name: 'Savings 1', icon: '🔒', order: 2 },
            savings2: { name: 'Savings 2', icon: '🔐', order: 3 }
        };
        saveState();
    }
    // Ensure accountsMeta exists for legacy data
    if (!state.accountsMeta) {
        state.accountsMeta = {};
        Object.keys(state.accounts).forEach((key, index) => {
            state.accountsMeta[key] = {
                name: getAccountName(key),
                icon: getDefaultIcon(key),
                order: index
            };
        });
        saveState();
    }
    // Ensure obligations exists
    if (!state.obligations) {
        state.obligations = { tithe: 0, seed1: 0, seed2: 0, churchBuilding: 0, mum: 0 };
        saveState();
    }
    // Migrate old seed to seed1 for backwards compatibility
    if (state.obligations.seed !== undefined && state.obligations.seed1 === undefined) {
        state.obligations.seed1 = state.obligations.seed;
        state.obligations.seed2 = 0;
        state.obligations.churchBuilding = 0;
        state.obligations.mum = 0;
        delete state.obligations.seed;
        saveState();
    }
    // Ensure expectedMoney exists
    if (!state.expectedMoney) {
        state.expectedMoney = [];
        saveState();
    }
}

function getDefaultIcon(accountKey) {
    const icons = {
        bank: '🏦',
        cash: '💵',
        savings1: '🔒',
        savings2: '🔐'
    };
    return icons[accountKey] || '💰';
}

// Setup event listeners
function setupEventListeners() {
    // Modal background click to close
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeAllModals();
            }
        });
    });

    // Icon picker
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('icon-option')) {
            document.querySelectorAll('.icon-option').forEach(opt => opt.classList.remove('selected'));
            e.target.classList.add('selected');
            selectedIcon = e.target.dataset.icon;
        }
    });

    // Profit paid checkbox
    const profitPaidCheck = document.getElementById('profitPaidCheck');
    if (profitPaidCheck) {
        profitPaidCheck.addEventListener('change', (e) => {
            const select = document.getElementById('profitAccountSelect');
            select.style.display = e.target.checked ? 'block' : 'none';
            if (e.target.checked) {
                select.innerHTML = generateAccountSelect();
            }
        });
    }

    // Payment type radio buttons
    document.querySelectorAll('input[name="paymentType"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            document.getElementById('partialAmount').disabled = e.target.value === 'full';
        });
    });

    // Share button
    document.getElementById('shareBtn').addEventListener('click', openShareModal);

    // Enter key handlers
    document.getElementById('moneyInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') confirmMoneyAction();
    });

    document.getElementById('profitAmount').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') confirmAddProfit();
    });
}

// LocalStorage functions
function saveState() {
    localStorage.setItem('financialLifeData', JSON.stringify(state));
}

function loadState() {
    const saved = localStorage.getItem('financialLifeData');
    if (saved) {
        state = JSON.parse(saved);
    }
}

// Render functions
function render() {
    renderAccounts();
    renderProfits();
    renderSpendings();
    renderGoals();
    renderDebts();
    renderTotal();
    renderObligations();
    renderExpectedMoneyTicker();
}

function renderTotal() {
    const total = Object.values(state.accounts).reduce((sum, val) => sum + val, 0);
    
    // Calculate liquid (available) total - EXCLUDE goals storage account
    const liquidTotal = Object.entries(state.accounts)
        .filter(([key]) => {
            // Exclude locked savings accounts
            if (state.accountsMeta[key]?.type === 'locked') return false;
            // Exclude the goals storage account
            if (key === state.goalsStorageAccount) return false;
            return true;
        })
        .reduce((sum, [, val]) => sum + val, 0);
    
    // Calculate total savings (locked accounts) - EXCLUDE goals storage account
    const savingsTotal = Object.entries(state.accounts)
        .filter(([key]) => {
            if (state.accountsMeta[key]?.type !== 'locked') return false;
            // Exclude goals storage account from savings display
            if (key === state.goalsStorageAccount) return false;
            return true;
        })
        .reduce((sum, [, val]) => sum + val, 0);
    
    document.getElementById('totalAmount').textContent = formatCurrency(liquidTotal);
    
    // Show total savings if there are any locked accounts
    const savingsDiv = document.getElementById('totalSavingsDiv');
    if (savingsTotal > 0) {
        document.getElementById('totalSavingsAmount').textContent = formatCurrency(savingsTotal);
        savingsDiv.style.display = 'block';
    } else {
        savingsDiv.style.display = 'none';
    }
    
    // Calculate goals progress
    const goalsAllocated = (state.goals || []).reduce((sum, g) => sum + g.current, 0);
    const goalsTarget = (state.goals || []).reduce((sum, g) => sum + g.target, 0);
    
    const goalsDiv = document.getElementById('goalsAmount');
    if (goalsTarget > 0) {
        const goalsPercent = Math.round((goalsAllocated / goalsTarget) * 100);
        document.getElementById('goalsAllocatedValue').textContent = formatCurrency(goalsAllocated);
        document.getElementById('goalsTargetValue').textContent = formatCurrency(goalsTarget);
        document.getElementById('goalsPercent').textContent = goalsPercent;
        goalsDiv.style.display = 'block';
    } else {
        goalsDiv.style.display = 'none';
    }
    
    // Calculate pending obligations
    const totalDebts = state.debts.reduce((sum, d) => sum + d.amount, 0);
    const pendingObligations = (state.obligations?.tithe || 0) + (state.obligations?.seed1 || 0) + 
                                (state.obligations?.seed2 || 0) + (state.obligations?.churchBuilding || 0) + 
                                (state.obligations?.mum || 0);
    
    const totalOwed = totalDebts + pendingObligations;
    
    // Show "After Bills & Tithe" only if there are obligations
    if (totalOwed > 0) {
        const afterObligations = liquidTotal - totalOwed;
        document.getElementById('afterObligationsAmount').textContent = formatCurrency(afterObligations);
        document.getElementById('afterObligations').style.display = 'block';
    } else {
        document.getElementById('afterObligations').style.display = 'none';
    }
}

function renderObligations() {
    const tithe = state.obligations?.tithe || 0;
    const seed1 = state.obligations?.seed1 || 0;
    const seed2 = state.obligations?.seed2 || 0;
    const churchBuilding = state.obligations?.churchBuilding || 0;
    const mum = state.obligations?.mum || 0;
    const total = tithe + seed1 + seed2 + churchBuilding + mum;
    
    // Format with color coding: green for negative (credit), normal for positive (owed)
    const formatObligation = (amount) => {
        if (amount < 0) {
            return `<span style="color: var(--success);">${formatCurrency(amount)}</span>`;
        }
        return formatCurrency(amount);
    };
    
    document.getElementById('pendingTithe').innerHTML = formatObligation(tithe);
    document.getElementById('pendingSeed1').innerHTML = formatObligation(seed1);
    document.getElementById('pendingSeed2').innerHTML = formatObligation(seed2);
    document.getElementById('pendingChurchBuilding').innerHTML = formatObligation(churchBuilding);
    document.getElementById('pendingMum').innerHTML = formatObligation(mum);
    document.getElementById('totalPendingObligations').innerHTML = formatObligation(total);
    
    // Show indicator if there are obligations
    const toggleBtn = document.getElementById('sidebarToggle');
    const warningBadge = document.getElementById('titheWarningBadge');
    
    if (total > 0) {
        toggleBtn.style.background = 'var(--danger)';
    } else if (total < 0) {
        toggleBtn.style.background = 'var(--success)'; // Green if in credit
    } else {
        toggleBtn.style.background = 'var(--warning)';
    }
    
    // Show warning badge if tithe >= 5000
    if (tithe >= 5000) {
        warningBadge.style.display = 'flex';
    } else {
        warningBadge.style.display = 'none';
    }
}

function renderAccounts() {
    const accountsGrid = document.getElementById('accountsGrid');
    const accountEntries = Object.entries(state.accounts)
        .map(([key, value]) => ({
            key,
            value,
            meta: state.accountsMeta[key] || { name: key, icon: '💰', order: 999 }
        }))
        .sort((a, b) => a.meta.order - b.meta.order);

    accountsGrid.innerHTML = accountEntries.map(({ key, value, meta }, index) => `
        <div class="account-card" data-account="${key}">
            <button class="delete-btn" onclick="deleteAccount('${key}')" title="Delete account">×</button>
            <div class="account-reorder-buttons">
                <button class="btn-reorder" onclick="moveAccountUp('${key}')" ${index === 0 ? 'disabled' : ''} title="Move up">▲</button>
                <button class="btn-reorder" onclick="moveAccountDown('${key}')" ${index === accountEntries.length - 1 ? 'disabled' : ''} title="Move down">▼</button>
            </div>
            <div class="account-icon">${meta.icon}</div>
            <div class="account-name">${meta.name}</div>
            <div class="account-amount">${formatCurrency(value)}</div>
            <div class="account-actions">
                <button class="btn-small btn-success" onclick="addMoney('${key}')">+</button>
                <button class="btn-small btn-danger" onclick="subtractMoney('${key}')">-</button>
            </div>
            <div class="account-bottom-actions">
                <button class="btn-small btn-primary" onclick="openTransferModal('${key}')" title="Transfer">↔️</button>
                <button class="btn-small btn-warning" onclick="openEditAccountModal('${key}')" title="Edit Amount">✏️</button>
            </div>
        </div>
    `).join('');
}

function renderProfits() {
    const profitsList = document.getElementById('profitsList');
    
    if (state.profits.length === 0) {
        profitsList.innerHTML = '<div class="empty-state">No profits recorded yet</div>';
    } else {
        profitsList.innerHTML = state.profits.map(profit => {
            const isWorkMoney = profit.isWorkMoney || false;
            const tithe = profit.amount * 0.1;
            let seed1, seed2, churchBuilding, mum, forYou;
            
            if (isWorkMoney) {
                seed1 = profit.amount * 0.06;
                seed2 = profit.amount * 0.04;
                churchBuilding = profit.amount * 0.1;
                mum = profit.amount * 0.2;
                forYou = profit.amount * 0.5;
            } else {
                seed1 = 0;
                seed2 = 0;
                churchBuilding = 0;
                mum = 0;
                forYou = profit.amount * 0.9;
            }
            
            let paidToText = '';
            if (profit.paid) {
                if (profit.paidTo === 'multiple' && profit.splits) {
                    paidToText = `Split: ${profit.splits.map(s => `${getAccountName(s.account)} (${formatCurrency(s.amount)})`).join(', ')}`;
                } else {
                    paidToText = `Added to ${getAccountName(profit.paidTo)}`;
                }
            }
            
            const detailsHTML = isWorkMoney ? `
                <span>Amount: ${formatCurrency(profit.amount)} <span style="color: var(--warning);">(Work Money)</span></span>
                <span class="profit-tithe">Tithe (10%): ${formatCurrency(tithe)}</span>
                <span class="profit-tithe">Seed 1 (6%): ${formatCurrency(seed1)}</span>
                <span class="profit-tithe">Seed 2 (4%): ${formatCurrency(seed2)}</span>
                <span class="profit-tithe">Church Building (10%): ${formatCurrency(churchBuilding)}</span>
                <span class="profit-tithe">Mum (20%): ${formatCurrency(mum)}</span>
                <span class="profit-tithe">For You (50%): ${formatCurrency(forYou)}</span>
            ` : `
                <span>Amount: ${formatCurrency(profit.amount)} <span style="color: var(--success);">(Free Money)</span></span>
                <span class="profit-tithe">Tithe (10%): ${formatCurrency(tithe)}</span>
                <span class="profit-tithe">For You (90%): ${formatCurrency(forYou)}</span>
            `;
            
            return `
                <div class="profit-item ${profit.paid ? 'paid' : ''}">
                    <div class="profit-content">
                        <div class="profit-info">
                            <div class="profit-desc">${profit.description || 'Profit'}</div>
                            <div class="profit-details">
                                ${detailsHTML}
                            </div>
                            ${profit.paid ? `<div class="profit-status">✓ ${paidToText}</div>` : ''}
                        </div>
                        <div class="profit-actions">
                            ${!profit.paid ? `<button class="btn-small btn-success" onclick="markProfitPaid('${profit.id}')">Mark Paid</button>` : ''}
                            <button class="btn-small btn-danger" onclick="deleteProfit('${profit.id}')">Delete</button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Update totals
    const totalProfits = state.profits.reduce((sum, p) => sum + p.amount, 0);
    const totalTithe = totalProfits * 0.1;
    const totalSeed1 = totalProfits * 0.06;
    const totalSeed2 = totalProfits * 0.04;
    const totalChurchBuilding = totalProfits * 0.1;
    const totalMum = totalProfits * 0.2;
    const totalForYou = totalProfits * 0.5;
    const totalSetAside = totalTithe + totalSeed1 + totalSeed2 + totalChurchBuilding + totalMum;
    
    document.getElementById('totalProfits').textContent = formatCurrency(totalProfits);
    document.getElementById('totalTithe').textContent = formatCurrency(totalTithe);
    document.getElementById('totalSeed1').textContent = formatCurrency(totalSeed1);
    document.getElementById('totalSeed2').textContent = formatCurrency(totalSeed2);
    document.getElementById('totalChurchBuilding').textContent = formatCurrency(totalChurchBuilding);
    document.getElementById('totalMum').textContent = formatCurrency(totalMum);
    document.getElementById('totalForYou').textContent = formatCurrency(totalForYou);
    document.getElementById('totalSetAside').textContent = formatCurrency(totalSetAside);
}

function renderDebts() {
    const debtsList = document.getElementById('debtsList');
    
    if (state.debts.length === 0) {
        debtsList.innerHTML = '<div class="empty-state">No debts or bills to track</div>';
        document.getElementById('debtsTotal').style.display = 'none';
        document.getElementById('payAllDebtsBtn').style.display = 'none';
    } else {
        debtsList.innerHTML = state.debts.map(debt => `
            <div class="debt-item">
                <div class="debt-content">
                    <div class="debt-info">
                        <h4>${debt.description}</h4>
                        <div class="debt-amount">${formatCurrency(debt.amount)}</div>
                    </div>
                    <div class="debt-actions">
                        <button class="btn-small btn-success" onclick="openPayDebtModal('${debt.id}')">Pay</button>
                        <button class="btn-small btn-danger" onclick="deleteDebt('${debt.id}')">Delete</button>
                    </div>
                </div>
            </div>
        `).join('');
        
        // Show total debts
        const totalDebts = state.debts.reduce((sum, d) => sum + d.amount, 0);
        document.getElementById('totalDebts').textContent = formatCurrency(totalDebts);
        document.getElementById('debtsTotal').style.display = 'block';
        
        // Show "Pay All" button if there are multiple debts
        document.getElementById('payAllDebtsBtn').style.display = state.debts.length > 1 ? 'block' : 'none';
    }
}

// Spending Tracker
function renderSpendings() {
    const spendingsList = document.getElementById('spendingsList');
    
    if (!state.spendings || state.spendings.length === 0) {
        spendingsList.innerHTML = '<div class="empty-state">No spending recorded yet</div>';
        document.getElementById('spendingsTotal').style.display = 'none';
    } else {
        spendingsList.innerHTML = state.spendings.map(spending => {
            const isPending = !spending.paid;
            return `
            <div class="spending-item ${isPending ? 'pending-spending' : ''}">
                <div class="spending-content">
                    <div class="spending-info">
                        <h4>${spending.description}</h4>
                        <div class="spending-details">
                            <span class="spending-amount">${formatCurrency(spending.amount)}</span>
                            ${spending.account ? 
                                `<span class="spending-from">from ${getAccountName(spending.account)}</span>` :
                                `<span class="spending-pending">⏳ Not assigned</span>`
                            }
                        </div>
                        <div class="spending-date">${formatDate(spending.date)}</div>
                    </div>
                    <div class="spending-actions">
                        ${isPending ? 
                            `<button class="btn-small btn-success" onclick="assignSpendingAccount('${spending.id}')">Assign</button>` : 
                            ''
                        }
                        <button class="btn-small btn-danger" onclick="deleteSpending('${spending.id}')">Delete</button>
                    </div>
                </div>
            </div>
        `;
        }).join('');
        
        // Show total spending (only paid ones)
        const totalSpending = state.spendings
            .filter(s => s.paid)
            .reduce((sum, s) => sum + s.amount, 0);
        const pendingSpending = state.spendings
            .filter(s => !s.paid)
            .reduce((sum, s) => sum + s.amount, 0);
            
        document.getElementById('totalSpending').textContent = formatCurrency(totalSpending);
        
        if (pendingSpending > 0) {
            document.getElementById('pendingSpending').textContent = formatCurrency(pendingSpending);
            document.getElementById('pendingSpendingRow').style.display = 'flex';
        } else {
            document.getElementById('pendingSpendingRow').style.display = 'none';
        }
        
        document.getElementById('spendingsTotal').style.display = 'block';
    }
}

function assignSpendingAccount(spendingId) {
    const spending = state.spendings.find(s => s.id === spendingId);
    if (!spending) return;
    
    document.getElementById('assignSpendingDescription').textContent = `"${spending.description}" - ${formatCurrency(spending.amount)}`;
    
    const select = document.getElementById('assignSpendingAccountSelect');
    select.innerHTML = generateAccountSelect();
    
    currentSpendingId = spendingId;
    showModal('assignSpendingModal');
}

function confirmAssignSpending() {
    const spending = state.spendings.find(s => s.id === currentSpendingId);
    if (!spending) return;
    
    const account = document.getElementById('assignSpendingAccountSelect').value;
    
    // Check if account has sufficient funds
    if (state.accounts[account] < spending.amount) {
        const accountName = getAccountName(account);
        showConfirmModal(
            'Insufficient Funds',
            `${accountName} has ${formatCurrency(state.accounts[account])} but you're assigning ${formatCurrency(spending.amount)}.`,
            'Continue anyway?',
            () => {
                spending.account = account;
                spending.paid = true;
                state.accounts[account] -= spending.amount;
                saveState();
                render();
                closeAssignSpendingModal();
            },
            'Continue'
        );
        return;
    }
    
    spending.account = account;
    spending.paid = true;
    state.accounts[account] -= spending.amount;
    
    saveState();
    render();
    closeAssignSpendingModal();
}

function closeAssignSpendingModal() {
    closeAllModals();
    currentSpendingId = null;
}

// Financial Goals Management
function renderGoals() {
    const goalsList = document.getElementById('goalsList');
    
    // Update storage account dropdown
    const storageSelect = document.getElementById('goalsStorageAccountSelect');
    storageSelect.innerHTML = '<option value="">Storage account...</option>' + generateAccountSelect();
    if (state.goalsStorageAccount) {
        storageSelect.value = state.goalsStorageAccount;
    }
    
    if (!state.goals || state.goals.length === 0) {
        goalsList.innerHTML = '<div class="empty-state">No financial goals set yet</div>';
        document.getElementById('goalsTotal').style.display = 'none';
    } else {
        goalsList.innerHTML = state.goals.map(goal => {
            const percent = Math.round((goal.current / goal.target) * 100);
            const isComplete = goal.current >= goal.target;
            const contributionCount = goal.contributions ? goal.contributions.length : 0;
            return `
            <div class="goal-item ${isComplete ? 'goal-complete' : ''}">
                <div class="goal-header">
                    <div class="goal-info">
                        <h4>${goal.name}</h4>
                        <div class="goal-progress-text">
                            <span class="goal-current">${formatCurrency(goal.current)}</span>
                            <span class="goal-separator">/</span>
                            <span class="goal-target">${formatCurrency(goal.target)}</span>
                            <span class="goal-percent">(${percent}%)</span>
                        </div>
                    </div>
                    <div class="goal-progress-bar">
                        <div class="goal-progress-fill" style="width: ${Math.min(percent, 100)}%"></div>
                    </div>
                    <div class="goal-actions">
                        ${!isComplete ? 
                            `<button class="btn-small btn-success" onclick="addMoneyToGoal('${goal.id}')">Add ₦</button>` : 
                            `<button class="btn-small btn-primary" onclick="completeGoal('${goal.id}')">Complete</button>`
                        }
                        <button class="btn-small btn-secondary" onclick="editGoal('${goal.id}')">Edit</button>
                        ${contributionCount > 0 ? 
                            `<button class="btn-small btn-secondary" onclick="viewGoalContributions('${goal.id}')" style="flex: 2;">📊 Contributions (${contributionCount})</button>` 
                        : ''}
                        <button class="btn-small btn-danger" onclick="deleteGoal('${goal.id}')">Delete</button>
                    </div>
                </div>
            </div>
        `;
        }).join('');
        
        // Show totals
        const totalAllocated = state.goals.reduce((sum, g) => sum + g.current, 0);
        const totalTarget = state.goals.reduce((sum, g) => sum + g.target, 0);
        const totalPercent = Math.round((totalAllocated / totalTarget) * 100);
        
        document.getElementById('goalsAllocated').textContent = formatCurrency(totalAllocated);
        document.getElementById('goalsTarget').textContent = formatCurrency(totalTarget);
        document.getElementById('goalsTotalPercent').textContent = totalPercent + '%';
        document.getElementById('goalsTotal').style.display = 'block';
    }
}

function addGoal() {
    currentGoalId = null;
    document.getElementById('goalName').value = '';
    document.getElementById('goalTarget').value = '';
    document.getElementById('goalModalTitle').textContent = 'Add Financial Goal';
    document.getElementById('goalSubmitBtn').textContent = 'Add Goal';
    showModal('goalModal');
    setTimeout(() => document.getElementById('goalName').focus(), 100);
}

function confirmAddGoal() {
    const name = document.getElementById('goalName').value.trim();
    const target = parseFloat(document.getElementById('goalTarget').value);

    if (!name) {
        alert('Please enter a goal name');
        return;
    }

    if (!target || target <= 0) {
        alert('Please enter a valid target amount');
        return;
    }

    if (!state.goals) state.goals = [];
    
    if (currentGoalId) {
        // Update existing goal
        const goal = state.goals.find(g => g.id === currentGoalId);
        if (goal) {
            goal.name = name;
            goal.target = target;
        }
    } else {
        // Create new goal
        const goal = {
            id: generateId(),
            name: name,
            target: target,
            current: 0,
            date: new Date().toISOString(),
            contributions: [] // Track individual contributions
        };
        state.goals.push(goal);
    }

    saveState();
    render();
    closeGoalModal();
}

function editGoal(goalId) {
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return;

    currentGoalId = goalId;
    
    document.getElementById('goalName').value = goal.name;
    document.getElementById('goalTarget').value = goal.target;
    document.getElementById('goalModalTitle').textContent = 'Edit Goal';
    document.getElementById('goalSubmitBtn').textContent = 'Update';
    
    showModal('goalModal');
    setTimeout(() => document.getElementById('goalName').focus(), 100);
}

function addMoneyToGoal(goalId) {
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return;

    // Check if storage account is set
    if (!state.goalsStorageAccount) {
        alert('Please select a storage account for goals first (dropdown at the top of Goals section)');
        return;
    }

    currentGoalId = goalId;
    const remaining = goal.target - goal.current;
    
    document.getElementById('addGoalName').textContent = goal.name;
    document.getElementById('addGoalRemaining').textContent = formatCurrency(remaining);
    document.getElementById('addGoalAmount').value = '';
    
    const select = document.getElementById('addGoalAccountSelect');
    select.innerHTML = generateAccountSelect();
    
    showModal('addGoalMoneyModal');
    setTimeout(() => document.getElementById('addGoalAmount').focus(), 100);
}

function confirmAddGoalMoney() {
    const goal = state.goals.find(g => g.id === currentGoalId);
    if (!goal) return;
    
    const amount = parseFloat(document.getElementById('addGoalAmount').value);
    const account = document.getElementById('addGoalAccountSelect').value;

    if (!amount || amount <= 0) {
        alert('Please enter a valid amount');
        return;
    }

    // Check if account has sufficient funds
    if (state.accounts[account] < amount) {
        const accountName = getAccountName(account);
        showConfirmModal(
            'Insufficient Funds',
            `${accountName} has ${formatCurrency(state.accounts[account])} but you're adding ${formatCurrency(amount)}.`,
            'Continue anyway?',
            () => {
                processGoalDeposit(goal, amount, account);
            },
            'Continue'
        );
        return;
    }

    processGoalDeposit(goal, amount, account);
}

function processGoalDeposit(goal, amount, fromAccount) {
    goal.current += amount;
    
    // Deduct from source account
    state.accounts[fromAccount] -= amount;
    
    // Add to goals storage account
    if (state.goalsStorageAccount) {
        state.accounts[state.goalsStorageAccount] += amount;
    }
    
    // Track contribution
    if (!goal.contributions) goal.contributions = [];
    goal.contributions.push({
        amount: amount,
        account: getAccountName(fromAccount),
        date: new Date().toISOString()
    });
    
    // Log transaction
    logTransaction('goal_deposit', goal.name, amount, getAccountName(fromAccount));
    
    saveState();
    render();
    closeAddGoalMoneyModal();
}

function viewGoalContributions(goalId) {
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return;
    
    currentGoalId = goalId;
    
    document.getElementById('goalContributionsTitle').textContent = `${goal.name} - Contributions`;
    
    const contributionsList = document.getElementById('goalContributionsList');
    
    if (!goal.contributions || goal.contributions.length === 0) {
        contributionsList.innerHTML = '<div class="empty-state">No contributions yet</div>';
    } else {
        contributionsList.innerHTML = goal.contributions.map((contrib, index) => `
            <div class="contribution-item">
                <div class="contribution-info">
                    <div class="contribution-amount">${formatCurrency(contrib.amount)}</div>
                    <div class="contribution-details">
                        <span>From ${contrib.account}</span>
                        <span>•</span>
                        <span>${formatDate(contrib.date)}</span>
                    </div>
                </div>
                <button class="btn-icon-small" onclick="deleteContribution('${goalId}', ${index})" style="background: var(--danger);">×</button>
            </div>
        `).join('');
    }
    
    showModal('goalContributionsModal');
}

function deleteContribution(goalId, contributionIndex) {
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal || !goal.contributions) return;
    
    const contribution = goal.contributions[contributionIndex];
    
    showConfirmModal(
        'Delete Contribution',
        `Remove ${formatCurrency(contribution.amount)} contribution?`,
        'This will reduce the goal progress and remove money from the storage account.',
        () => {
            goal.current -= contribution.amount;
            
            // Remove from storage account
            if (state.goalsStorageAccount) {
                state.accounts[state.goalsStorageAccount] -= contribution.amount;
            }
            
            goal.contributions.splice(contributionIndex, 1);
            
            saveState();
            render();
            viewGoalContributions(goalId); // Refresh the modal
        }
    );
}

function closeGoalContributionsModal() {
    closeAllModals();
    currentGoalId = null;
}

function completeGoal(goalId) {
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return;
    
    showConfirmModal(
        'Complete Goal',
        `Mark "${goal.name}" as complete?`,
        'Money will remain in the goals storage account. You can manually transfer it out if needed.',
        () => {
            if (!state.completedGoals) state.completedGoals = [];
            
            goal.completedDate = new Date().toISOString();
            state.completedGoals.push(goal);
            state.goals = state.goals.filter(g => g.id !== goalId);
            
            // Remove money from storage account when completing
            if (state.goalsStorageAccount && goal.current > 0) {
                state.accounts[state.goalsStorageAccount] -= goal.current;
            }
            
            saveState();
            render();
        },
        'Complete'
    );
}

function deleteGoal(goalId) {
    const goal = state.goals.find(g => g.id === goalId);
    
    showConfirmModal(
        'Delete Goal',
        `Delete "${goal.name}"?`,
        goal.current > 0 ? `You have ${formatCurrency(goal.current)} allocated. This will be removed from the storage account.` : '',
        () => {
            // Remove money from storage account
            if (state.goalsStorageAccount && goal.current > 0) {
                state.accounts[state.goalsStorageAccount] -= goal.current;
            }
            
            state.goals = state.goals.filter(g => g.id !== goalId);
            saveState();
            render();
        }
    );
}

function openCompletedGoals() {
    renderCompletedGoals();
    showModal('completedGoalsModal');
}

function renderCompletedGoals() {
    const completedList = document.getElementById('completedGoalsList');
    
    if (!state.completedGoals || state.completedGoals.length === 0) {
        completedList.innerHTML = '<div class="empty-state">No completed goals yet</div>';
        return;
    }
    
    completedList.innerHTML = state.completedGoals.map(goal => `
        <div class="completed-goal-item">
            <div class="completed-goal-header">
                <div class="completed-goal-info">
                    <h4>✅ ${goal.name}</h4>
                    <div class="completed-goal-details">
                        <span>Target: ${formatCurrency(goal.target)}</span>
                        <span>•</span>
                        <span>Saved: ${formatCurrency(goal.current)}</span>
                    </div>
                    <div class="completed-goal-date">Completed ${formatDate(goal.completedDate)}</div>
                </div>
                <button class="btn-small btn-danger" onclick="deleteCompletedGoal('${goal.id}')">Delete</button>
            </div>
        </div>
    `).join('');
}

function deleteCompletedGoal(goalId) {
    showConfirmModal(
        'Delete Completed Goal',
        'Remove this goal from history?',
        '',
        () => {
            state.completedGoals = state.completedGoals.filter(g => g.id !== goalId);
            saveState();
            renderCompletedGoals();
        }
    );
}

function closeGoalModal() {
    closeAllModals();
}

function closeAddGoalMoneyModal() {
    closeAllModals();
    currentGoalId = null;
}

function changeGoalsStorageAccount() {
    const newAccount = document.getElementById('goalsStorageAccountSelect').value;
    
    if (!newAccount) {
        state.goalsStorageAccount = null;
        saveState();
        return;
    }
    
    const oldAccount = state.goalsStorageAccount;
    const totalGoalsMoney = (state.goals || []).reduce((sum, g) => sum + g.current, 0);
    
    // If changing from an existing account, transfer the money
    if (oldAccount && oldAccount !== newAccount && totalGoalsMoney > 0) {
        const oldName = getAccountName(oldAccount);
        const newName = getAccountName(newAccount);
        
        if (confirm(`Transfer ${formatCurrency(totalGoalsMoney)} in goals from ${oldName} to ${newName}?`)) {
            // Transfer money between accounts
            state.accounts[oldAccount] -= totalGoalsMoney;
            state.accounts[newAccount] += totalGoalsMoney;
            
            // Log the transfer
            logTransaction('transfer', `Goals money: ${oldName} → ${newName}`, totalGoalsMoney, oldName);
        } else {
            // User cancelled, revert the selection
            document.getElementById('goalsStorageAccountSelect').value = oldAccount || '';
            return;
        }
    }
    
    // If setting for the first time and there's existing goals money, add it to the account
    if (!oldAccount && newAccount && totalGoalsMoney > 0) {
        state.accounts[newAccount] += totalGoalsMoney;
    }
    
    state.goalsStorageAccount = newAccount;
    saveState();
    render();
}

function closeCompletedGoalsModal() {
    closeAllModals();
}

// Manage Savings Functions
function openManageSavings() {
    renderSavingsList();
    showModal('manageSavingsModal');
}

function closeManageSavings() {
    closeAllModals();
}

function renderSavingsList() {
    const savingsList = document.getElementById('savingsList');
    
    // Get all locked accounts (savings)
    const savingsAccounts = Object.entries(state.accounts)
        .filter(([key]) => state.accountsMeta[key]?.type === 'locked')
        .map(([key, value]) => ({
            key,
            value,
            meta: state.accountsMeta[key]
        }))
        .sort((a, b) => a.meta.order - b.meta.order);
    
    if (savingsAccounts.length === 0) {
        savingsList.innerHTML = '<div class="empty-state">No savings accounts yet</div>';
        return;
    }
    
    savingsList.innerHTML = savingsAccounts.map(({ key, value, meta }) => {
        const depositCount = meta.deposits ? meta.deposits.length : 0;
        return `
        <div class="savings-account-item">
            <div class="savings-top-row">
                <div class="savings-icon">${meta.icon}</div>
                <div class="savings-details">
                    <div class="savings-name">${meta.name}</div>
                    <div class="savings-balance">${formatCurrency(value)}</div>
                </div>
            </div>
            <div class="savings-actions-row">
                <button class="btn-small btn-success" onclick="addMoneyToSavings('${key}')">Add ₦</button>
                <button class="btn-small btn-secondary" onclick="editSavingsAccount('${key}')">Edit</button>
                <button class="btn-small btn-danger" onclick="deleteSavingsAccount('${key}')">Delete</button>
            </div>
            ${depositCount > 0 ? 
                `<div class="savings-history-row">
                    <button class="savings-history-btn" onclick="viewSavingsDeposits('${key}')">
                        📊 View Deposits (${depositCount})
                    </button>
                </div>` 
            : ''}
        </div>
    `;
    }).join('');
}

function addMoneyToSavings(accountKey) {
    const meta = state.accountsMeta[accountKey];
    const currentAmount = state.accounts[accountKey];
    
    currentSavingsKey = accountKey;
    
    document.getElementById('addSavingsMoneyTitle').textContent = `Add Money to ${meta.name}`;
    document.getElementById('addSavingsCurrentAmount').textContent = formatCurrency(currentAmount);
    document.getElementById('addSavingsMoneyAmount').value = '';
    
    const select = document.getElementById('addSavingsMoneyAccountSelect');
    select.innerHTML = generateAccountSelect(true); // Only show liquid accounts
    
    showModal('addSavingsMoneyModal');
    setTimeout(() => document.getElementById('addSavingsMoneyAmount').focus(), 100);
}

function confirmAddSavingsMoneyDeposit() {
    const amount = parseFloat(document.getElementById('addSavingsMoneyAmount').value);
    const sourceAccount = document.getElementById('addSavingsMoneyAccountSelect').value;
    
    if (!amount || amount <= 0) {
        alert('Please enter a valid amount');
        return;
    }
    
    // Check if source account has sufficient funds
    if (state.accounts[sourceAccount] < amount) {
        const accountName = getAccountName(sourceAccount);
        showConfirmModal(
            'Insufficient Funds',
            `${accountName} has ${formatCurrency(state.accounts[sourceAccount])} but you're depositing ${formatCurrency(amount)}.`,
            'Continue anyway?',
            () => {
                processSavingsDeposit(amount, sourceAccount);
            },
            'Continue'
        );
        return;
    }
    
    processSavingsDeposit(amount, sourceAccount);
}

function processSavingsDeposit(amount, sourceAccount) {
    const savingsKey = currentSavingsKey;
    const meta = state.accountsMeta[savingsKey];
    
    // Transfer money
    state.accounts[savingsKey] += amount;
    state.accounts[sourceAccount] -= amount;
    
    // Track deposit
    if (!meta.deposits) meta.deposits = [];
    meta.deposits.push({
        amount: amount,
        from: getAccountName(sourceAccount),
        date: new Date().toISOString()
    });
    
    // Log transaction
    logTransaction('savings_deposit', meta.name, amount, getAccountName(sourceAccount));
    
    saveState();
    render();
    renderSavingsList();
    closeAddSavingsMoneyModal();
}

function viewSavingsDeposits(accountKey) {
    const meta = state.accountsMeta[accountKey];
    currentSavingsKey = accountKey;
    
    document.getElementById('savingsDepositsTitle').textContent = `${meta.name} - Deposits`;
    
    const depositsList = document.getElementById('savingsDepositsList');
    
    if (!meta.deposits || meta.deposits.length === 0) {
        depositsList.innerHTML = '<div class="empty-state">No deposits yet</div>';
    } else {
        depositsList.innerHTML = meta.deposits.map((deposit, index) => `
            <div class="contribution-item">
                <div class="contribution-info">
                    <div class="contribution-amount">${formatCurrency(deposit.amount)}</div>
                    <div class="contribution-details">
                        <span>From ${deposit.from}</span>
                        <span>•</span>
                        <span>${formatDate(deposit.date)}</span>
                    </div>
                </div>
                <button class="btn-icon-small" onclick="deleteSavingsDeposit('${accountKey}', ${index})" style="background: var(--danger);">×</button>
            </div>
        `).join('');
    }
    
    showModal('savingsDepositsModal');
}

function deleteSavingsDeposit(accountKey, depositIndex) {
    const meta = state.accountsMeta[accountKey];
    if (!meta.deposits) return;
    
    const deposit = meta.deposits[depositIndex];
    
    showConfirmModal(
        'Delete Deposit',
        `Remove ${formatCurrency(deposit.amount)} deposit?`,
        'This will reduce the savings balance.',
        () => {
            state.accounts[accountKey] -= deposit.amount;
            meta.deposits.splice(depositIndex, 1);
            
            saveState();
            render();
            renderSavingsList();
            viewSavingsDeposits(accountKey); // Refresh the modal
        }
    );
}

function closeAddSavingsMoneyModal() {
    closeAllModals();
    currentSavingsKey = null;
}

function closeSavingsDepositsModal() {
    closeAllModals();
    currentSavingsKey = null;
}

// Expected Money Functions
let currentExpectedMoneyId = null;

function openExpectedMoneyModal() {
    renderExpectedMoneyList();
    showModal('expectedMoneyModal');
}

function closeExpectedMoneyModal() {
    closeAllModals();
}

function renderExpectedMoneyList() {
    const list = document.getElementById('expectedMoneyList');
    
    if (!state.expectedMoney) {
        state.expectedMoney = [];
    }
    
    if (state.expectedMoney.length === 0) {
        list.innerHTML = '<div class="empty-state">No expected money notes yet</div>';
        document.getElementById('expectedMoneyTotal').style.display = 'none';
    } else {
        list.innerHTML = state.expectedMoney.map(note => `
            <div class="expected-money-item">
                <div class="expected-money-top">
                    <div class="expected-money-icon">📝</div>
                    <div class="expected-money-details">
                        <div class="expected-money-note">${note.note}</div>
                        <div class="expected-money-amount">${formatCurrency(note.amount)}</div>
                        <div class="expected-money-date">${formatDate(note.date)}</div>
                    </div>
                </div>
                <div class="expected-money-actions">
                    <button class="btn-small btn-primary" onclick="editExpectedMoney('${note.id}')">Edit</button>
                    <button class="btn-small btn-danger" onclick="deleteExpectedMoney('${note.id}')">Delete</button>
                </div>
            </div>
        `).join('');
        
        // Show total
        const total = state.expectedMoney.reduce((sum, n) => sum + n.amount, 0);
        document.getElementById('totalExpected').textContent = formatCurrency(total);
        document.getElementById('expectedMoneyTotal').style.display = 'block';
    }
    
    // Update ticker
    renderExpectedMoneyTicker();
}

function renderExpectedMoneyTicker() {
    const ticker = document.getElementById('expectedMoneyTicker');
    const content = document.getElementById('tickerContent');
    
    if (!state.expectedMoney || state.expectedMoney.length === 0) {
        ticker.style.display = 'none';
        return;
    }
    
    ticker.style.display = 'block';
    
    // Create ticker items - duplicate for seamless loop
    const items = state.expectedMoney.map(note => {
        const truncatedNote = note.note.split(' ').slice(0, 10).join(' ') + (note.note.split(' ').length > 10 ? '...' : '');
        return `
            <span class="ticker-item">
                <span class="ticker-icon">📢</span>
                <span class="ticker-note">${truncatedNote}</span>
                <span class="ticker-amount">${formatCurrency(note.amount)}</span>
            </span>
        `;
    }).join('');
    
    // Duplicate items for seamless scrolling
    content.innerHTML = items + items;
}

function addExpectedMoney() {
    currentExpectedMoneyId = null;
    document.getElementById('expectedMoneyModalTitle').textContent = 'Add Expected Money';
    document.getElementById('expectedMoneyNote').value = '';
    document.getElementById('expectedMoneyAmount').value = '';
    document.getElementById('expectedMoneySubmitBtn').textContent = 'Add';
    
    showModal('addExpectedMoneyModal');
    setTimeout(() => document.getElementById('expectedMoneyNote').focus(), 100);
}

function editExpectedMoney(id) {
    const note = state.expectedMoney.find(n => n.id === id);
    if (!note) return;
    
    currentExpectedMoneyId = id;
    document.getElementById('expectedMoneyModalTitle').textContent = 'Edit Expected Money';
    document.getElementById('expectedMoneyNote').value = note.note;
    document.getElementById('expectedMoneyAmount').value = note.amount;
    document.getElementById('expectedMoneySubmitBtn').textContent = 'Update';
    
    // Close the list modal first
    closeExpectedMoneyModal();
    
    showModal('addExpectedMoneyModal');
    setTimeout(() => document.getElementById('expectedMoneyNote').focus(), 100);
}

function confirmAddExpectedMoney() {
    const note = document.getElementById('expectedMoneyNote').value.trim();
    const amount = parseFloat(document.getElementById('expectedMoneyAmount').value);
    
    if (!note) {
        alert('Please enter a note');
        return;
    }
    
    if (!amount || amount <= 0) {
        alert('Please enter a valid amount');
        return;
    }
    
    if (!state.expectedMoney) {
        state.expectedMoney = [];
    }
    
    if (currentExpectedMoneyId) {
        // Update existing
        const existing = state.expectedMoney.find(n => n.id === currentExpectedMoneyId);
        if (existing) {
            existing.note = note;
            existing.amount = amount;
        }
    } else {
        // Add new
        state.expectedMoney.push({
            id: generateId(),
            note: note,
            amount: amount,
            date: new Date().toISOString()
        });
    }
    
    saveState();
    renderExpectedMoneyTicker();
    closeAddExpectedMoneyModal();
    
    // Reopen the list modal to show updates
    openExpectedMoneyModal();
}

function deleteExpectedMoney(id) {
    const note = state.expectedMoney.find(n => n.id === id);
    if (!note) return;
    
    showConfirmModal(
        'Delete Expected Money Note',
        `Delete "${note.note}"?`,
        '',
        () => {
            state.expectedMoney = state.expectedMoney.filter(n => n.id !== id);
            saveState();
            renderExpectedMoneyList();
        },
        'Delete'
    );
}

function closeAddExpectedMoneyModal() {
    closeAllModals();
    currentExpectedMoneyId = null;
}

function addSavingsAccount() {
    savingsEditMode = false;
    currentSavingsKey = null;
    
    document.getElementById('savingsAccountTitle').textContent = 'Add Savings Account';
    document.getElementById('savingsAccountName').value = '';
    document.getElementById('savingsAccountAmount').value = '';
    document.getElementById('savingsAccountAmount').disabled = false;
    document.getElementById('savingsAccountAmount').style.background = '';
    document.getElementById('savingsAmountLabel').textContent = 'Initial Balance (optional)';
    document.getElementById('savingsAccountSubmitBtn').textContent = 'Add';
    
    selectedIcon = '💰';
    document.querySelectorAll('#savingsIconPicker .icon-option').forEach(opt => {
        opt.classList.toggle('selected', opt.dataset.icon === '💰');
    });
    
    showModal('savingsAccountModal');
    setTimeout(() => document.getElementById('savingsAccountName').focus(), 100);
}

function editSavingsAccount(accountKey) {
    savingsEditMode = true;
    currentSavingsKey = accountKey;
    
    const meta = state.accountsMeta[accountKey];
    const amount = state.accounts[accountKey];
    
    document.getElementById('savingsAccountTitle').textContent = 'Edit Savings Account';
    document.getElementById('savingsAccountName').value = meta.name;
    document.getElementById('savingsAccountAmount').value = amount;
    document.getElementById('savingsAccountAmount').disabled = true;
    document.getElementById('savingsAccountAmount').style.background = 'var(--bg)';
    document.getElementById('savingsAmountLabel').innerHTML = 'Current Balance: <strong>' + formatCurrency(amount) + '</strong> (use "Add ₦" to deposit more)';
    document.getElementById('savingsAccountSubmitBtn').textContent = 'Update';
    
    selectedIcon = meta.icon;
    document.querySelectorAll('#savingsIconPicker .icon-option').forEach(opt => {
        opt.classList.toggle('selected', opt.dataset.icon === meta.icon);
    });
    
    showModal('savingsAccountModal');
    setTimeout(() => document.getElementById('savingsAccountName').focus(), 100);
}

function confirmSavingsAccount() {
    const name = document.getElementById('savingsAccountName').value.trim();
    const amount = parseFloat(document.getElementById('savingsAccountAmount').value) || 0;
    
    if (!name) {
        alert('Please enter a savings account name');
        return;
    }
    
    if (isNaN(amount) || amount < 0) {
        alert('Please enter a valid amount');
        return;
    }
    
    if (savingsEditMode) {
        // Update existing savings account (only name and icon, not amount)
        state.accountsMeta[currentSavingsKey].name = name;
        state.accountsMeta[currentSavingsKey].icon = selectedIcon;
    } else {
        // Create new savings account
        const key = name.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now();
        
        state.accounts[key] = amount;
        state.accountsMeta[key] = {
            name: name,
            icon: selectedIcon,
            order: Object.keys(state.accounts).length,
            type: 'locked',
            deposits: [] // Initialize empty deposits array
        };
        
        // If initial amount > 0, record it as first deposit
        if (amount > 0) {
            state.accountsMeta[key].deposits.push({
                amount: amount,
                from: 'Initial Balance',
                date: new Date().toISOString()
            });
        }
    }
    
    saveState();
    render();
    renderSavingsList();
    closeSavingsAccountModal();
}

function deleteSavingsAccount(accountKey) {
    const meta = state.accountsMeta[accountKey];
    const balance = state.accounts[accountKey];
    
    const message = balance !== 0 
        ? `"${meta.name}" has ${formatCurrency(balance)}.`
        : `Delete "${meta.name}"?`;
    
    const warning = balance !== 0 
        ? 'This will remove this savings account and its balance from your total.'
        : '';
    
    showConfirmModal(
        'Delete Savings Account',
        message,
        warning,
        () => {
            delete state.accounts[accountKey];
            delete state.accountsMeta[accountKey];
            saveState();
            render();
            renderSavingsList();
        }
    );
}

function closeSavingsAccountModal() {
    closeAllModals();
    currentSavingsKey = null;
    savingsEditMode = false;
}

// Icon picker for savings
document.addEventListener('click', (e) => {
    if (e.target.closest('#savingsIconPicker') && e.target.classList.contains('icon-option')) {
        document.querySelectorAll('#savingsIconPicker .icon-option').forEach(opt => opt.classList.remove('selected'));
        e.target.classList.add('selected');
        selectedIcon = e.target.dataset.icon;
    }
});

function addSpending() {
    document.getElementById('spendingDescription').value = '';
    document.getElementById('spendingAmount').value = '';
    document.getElementById('spendingJournalModeCheck').checked = false;
    document.getElementById('spendingAccountCheck').checked = false;
    document.getElementById('spendingAccountSelectDiv').style.display = 'none';
    document.getElementById('spendingAccountSection').style.display = 'block';
    document.getElementById('spendingPreview').style.display = 'none';
    
    // Populate account select
    const select = document.getElementById('spendingAccountSelect');
    select.innerHTML = generateAccountSelect();
    
    showModal('spendingModal');
    setTimeout(() => document.getElementById('spendingDescription').focus(), 100);
}

function toggleSpendingJournalMode() {
    const isJournal = document.getElementById('spendingJournalModeCheck').checked;
    document.getElementById('spendingAccountSection').style.display = isJournal ? 'none' : 'block';
}

function confirmAddSpending() {
    const description = document.getElementById('spendingDescription').value.trim();
    const amount = parseFloat(document.getElementById('spendingAmount').value);
    const isJournalMode = document.getElementById('spendingJournalModeCheck').checked;
    const assignNow = document.getElementById('spendingAccountCheck').checked;
    const account = assignNow ? document.getElementById('spendingAccountSelect').value : null;

    if (!description) {
        alert('Please enter a description');
        return;
    }

    if (!amount || amount <= 0) {
        alert('Please enter a valid amount');
        return;
    }

    const spending = {
        id: generateId(),
        description: description,
        amount: amount,
        isJournalMode: isJournalMode,
        account: account,
        paid: isJournalMode ? true : (account !== null), // Journal mode is always "paid" (recorded)
        date: new Date().toISOString()
    };

    if (!state.spendings) {
        state.spendings = [];
    }

    state.spendings.push(spending);
    
    // Only debit if NOT journal mode and account is assigned
    if (!isJournalMode && account) {
        // If assigning now, check if account has sufficient funds
        if (state.accounts[account] < amount) {
            const accountName = getAccountName(account);
            showConfirmModal(
                'Insufficient Funds',
                `${accountName} has ${formatCurrency(state.accounts[account])} but you're spending ${formatCurrency(amount)}.`,
                'Continue anyway?',
                () => {
                    state.accounts[account] -= amount;
                    saveState();
                    render();
                    closeSpendingModal();
                },
                'Continue'
            );
            return;
        }
        state.accounts[account] -= amount;
    }

    saveState();
    render();
    closeSpendingModal();
}

function deleteSpending(spendingId) {
    const spending = state.spendings.find(s => s.id === spendingId);
    
    showConfirmModal(
        'Delete Spending',
        `Delete "${spending.description}" (${formatCurrency(spending.amount)})?`,
        '',
        () => {
            state.spendings = state.spendings.filter(s => s.id !== spendingId);
            saveState();
            render();
        }
    );
}

function closeSpendingModal() {
    closeAllModals();
}

function toggleSpendingAccountSelect() {
    const checkbox = document.getElementById('spendingAccountCheck');
    const div = document.getElementById('spendingAccountSelectDiv');
    div.style.display = checkbox.checked ? 'block' : 'none';
}

// Account Management
function openAddAccountModal() {
    document.getElementById('accountName').value = '';
    selectedIcon = '💰';
    document.querySelectorAll('.icon-option').forEach(opt => {
        opt.classList.toggle('selected', opt.dataset.icon === '💰');
    });
    showModal('addAccountModal');
    setTimeout(() => document.getElementById('accountName').focus(), 100);
}

function confirmAddAccount() {
    const name = document.getElementById('accountName').value.trim();
    
    if (!name) {
        alert('Please enter an account name');
        return;
    }

    // Create a unique key from the name
    const key = name.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now();

    state.accounts[key] = 0;
    state.accountsMeta[key] = {
        name: name,
        icon: selectedIcon,
        order: Object.keys(state.accounts).length
    };

    saveState();
    render();
    closeAddAccountModal();
}

function deleteAccount(accountKey) {
    const meta = state.accountsMeta[accountKey];
    const balance = state.accounts[accountKey];
    
    const message = balance !== 0 
        ? `"${meta.name}" has a balance of ${formatCurrency(balance)}.`
        : `Delete "${meta.name}"?`;
    
    const warning = balance !== 0 
        ? 'This account has a balance. Deleting it will remove this amount from your total.'
        : '';
    
    showConfirmModal(
        'Delete Account',
        message,
        warning,
        () => {
            delete state.accounts[accountKey];
            delete state.accountsMeta[accountKey];
            saveState();
            render();
        }
    );
}

function moveAccountUp(accountKey) {
    const accounts = Object.entries(state.accountsMeta)
        .map(([key, meta]) => ({ key, ...meta }))
        .sort((a, b) => a.order - b.order);
    
    const currentIndex = accounts.findIndex(acc => acc.key === accountKey);
    if (currentIndex <= 0) return; // Already at top
    
    // Remove the account from its current position
    const [movedAccount] = accounts.splice(currentIndex, 1);
    
    // Insert it one position up
    accounts.splice(currentIndex - 1, 0, movedAccount);
    
    // Reassign all orders sequentially
    accounts.forEach((acc, index) => {
        state.accountsMeta[acc.key].order = index;
    });
    
    saveState();
    renderAccounts();
}

function moveAccountDown(accountKey) {
    const accounts = Object.entries(state.accountsMeta)
        .map(([key, meta]) => ({ key, ...meta }))
        .sort((a, b) => a.order - b.order);
    
    const currentIndex = accounts.findIndex(acc => acc.key === accountKey);
    if (currentIndex >= accounts.length - 1) return; // Already at bottom
    
    // Remove the account from its current position
    const [movedAccount] = accounts.splice(currentIndex, 1);
    
    // Insert it one position down
    accounts.splice(currentIndex + 1, 0, movedAccount);
    
    // Reassign all orders sequentially
    accounts.forEach((acc, index) => {
        state.accountsMeta[acc.key].order = index;
    });
    
    saveState();
    renderAccounts();
}

function addMoney(account) {
    currentAction = { type: 'add', account };
    const accountName = state.accountsMeta[account]?.name || account;
    document.getElementById('moneyModalTitle').textContent = `Add Money to ${accountName}`;
    document.getElementById('moneyInput').value = '';
    showModal('moneyModal');
    setTimeout(() => document.getElementById('moneyInput').focus(), 100);
}

function subtractMoney(account) {
    currentAction = { type: 'subtract', account };
    const accountName = state.accountsMeta[account]?.name || account;
    document.getElementById('moneyModalTitle').textContent = `Subtract Money from ${accountName}`;
    document.getElementById('moneyInput').value = '';
    showModal('moneyModal');
    setTimeout(() => document.getElementById('moneyInput').focus(), 100);
}

function confirmMoneyAction() {
    const amount = parseFloat(document.getElementById('moneyInput').value);
    
    if (!amount || amount <= 0) {
        alert('Please enter a valid amount');
        return;
    }

    const accountName = getAccountName(currentAction.account);

    if (currentAction.type === 'add') {
        state.accounts[currentAction.account] += amount;
        // Log transaction for add operation
        logTransaction('add', `Added ${formatCurrency(amount)} to ${accountName}`, amount, accountName);
    } else {
        if (state.accounts[currentAction.account] < amount) {
            showConfirmModal(
                'Insufficient Funds',
                `${accountName} has ${formatCurrency(state.accounts[currentAction.account])} but you're trying to subtract ${formatCurrency(amount)}.`,
                'This will result in a negative balance. Continue anyway?',
                () => {
                    state.accounts[currentAction.account] -= amount;
                    // Log transaction for subtract operation
                    logTransaction('subtract', `Subtracted ${formatCurrency(amount)} from ${accountName}`, amount, accountName);
                    saveState();
                    render();
                    closeMoneyModal();
                },
                'Continue'
            );
            return;
        }
        state.accounts[currentAction.account] -= amount;
        // Log transaction for subtract operation
        logTransaction('subtract', `Subtracted ${formatCurrency(amount)} from ${accountName}`, amount, accountName);
    }

    saveState();
    render();
    closeMoneyModal();
}

// Profit Management
function addProfit() {
    document.getElementById('profitDescription').value = '';
    document.getElementById('profitAmount').value = '';
    document.getElementById('profitJournalModeCheck').checked = false;
    document.getElementById('profitWorkMoneyCheck').checked = false;
    document.getElementById('profitPreview').style.display = 'none';
    document.getElementById('profitPaidCheck').checked = false;
    document.getElementById('profitPaidNowSection').style.display = 'none';
    document.getElementById('profitObligationsSection').style.display = 'block';
    
    // Reset splits
    const splitsContainer = document.getElementById('profitAddAccountSplits');
    splitsContainer.innerHTML = `
        <div class="split-row">
            <select class="account-select">${generateAccountSelect()}</select>
            <div class="split-amount-wrapper">
                <input type="number" class="split-amount" placeholder="Amount" min="0" step="0.01" id="profitAddSplitAmount0">
                <button class="btn-max" onclick="setProfitAddMaxAmount(0)" title="Set to full amount">Max</button>
            </div>
            <button class="btn-icon-small" onclick="removeProfitAddSplit(this)" style="display: none;">×</button>
        </div>
    `;
    
    showModal('profitModal');
    setTimeout(() => document.getElementById('profitDescription').focus(), 100);
}

function toggleProfitPaidNowSection() {
    const isChecked = document.getElementById('profitPaidCheck').checked;
    const section = document.getElementById('profitPaidNowSection');
    section.style.display = isChecked ? 'block' : 'none';
    
    if (isChecked) {
        // Populate account selects
        const selects = section.querySelectorAll('.account-select');
        selects.forEach(select => {
            select.innerHTML = generateAccountSelect();
        });
    }
}

function setProfitAddMaxAmount(index) {
    const amount = parseFloat(document.getElementById('profitAmount').value) || 0;
    const input = document.getElementById(`profitAddSplitAmount${index}`);
    if (input) {
        input.value = amount;
    }
}

function addProfitAddSplit() {
    const splitsContainer = document.getElementById('profitAddAccountSplits');
    const currentCount = splitsContainer.querySelectorAll('.split-row').length;
    const splitRow = document.createElement('div');
    splitRow.className = 'split-row';
    splitRow.innerHTML = `
        <select class="account-select">${generateAccountSelect()}</select>
        <input type="number" class="split-amount" placeholder="Amount" min="0" step="0.01">
        <button class="btn-icon-small" onclick="removeProfitAddSplit(this)">×</button>
    `;
    splitsContainer.appendChild(splitRow);

    // Show remove button on all rows if more than one
    const removeButtons = splitsContainer.querySelectorAll('.btn-icon-small');
    if (removeButtons.length > 1) {
        removeButtons.forEach(btn => btn.style.display = 'flex');
    }
}

function removeProfitAddSplit(button) {
    const splitsContainer = document.getElementById('profitAddAccountSplits');
    const splitRow = button.closest('.split-row');
    splitRow.remove();

    // Hide remove buttons if only one row left
    const removeButtons = splitsContainer.querySelectorAll('.btn-icon-small');
    if (removeButtons.length === 1) {
        removeButtons[0].style.display = 'none';
    }
}

function toggleProfitJournalMode() {
    const isJournal = document.getElementById('profitJournalModeCheck').checked;
    document.getElementById('profitObligationsSection').style.display = isJournal ? 'none' : 'block';
}

function confirmAddProfit() {
    const description = document.getElementById('profitDescription').value.trim();
    const amount = parseFloat(document.getElementById('profitAmount').value);
    const isJournalMode = document.getElementById('profitJournalModeCheck').checked;
    const isWorkMoney = document.getElementById('profitWorkMoneyCheck').checked;
    const markPaidNow = document.getElementById('profitPaidCheck').checked;

    if (!amount || amount <= 0) {
        alert('Please enter a valid amount');
        return;
    }

    const profit = {
        id: generateId(),
        description: description || 'Profit',
        amount: amount,
        isJournalMode: isJournalMode,
        isWorkMoney: isWorkMoney,
        paid: markPaidNow,
        paidTo: null,
        date: new Date().toISOString()
    };

    // If journal mode, just record without money movement
    if (isJournalMode) {
        state.profits.push(profit);
        saveState();
        render();
        closeProfitModal();
        return;
    }

    // If marking as paid now, get splits and add to accounts
    if (markPaidNow) {
        const splits = [];
        const splitRows = document.querySelectorAll('#profitAddAccountSplits .split-row');
        
        splitRows.forEach(row => {
            const account = row.querySelector('.account-select').value;
            const splitAmount = parseFloat(row.querySelector('.split-amount').value);
            if (splitAmount && splitAmount > 0) {
                splits.push({ account, amount: splitAmount });
            }
        });

        if (splits.length === 0) {
            alert('Please enter amounts to add to your accounts');
            return;
        }

        // Verify total matches full profit amount
        const totalSplits = splits.reduce((sum, split) => sum + split.amount, 0);
        if (Math.abs(totalSplits - amount) > 0.01) {
            alert(`Total amounts (${formatCurrency(totalSplits)}) must equal profit amount (${formatCurrency(amount)})`);
            return;
        }

        // Add money to accounts
        splits.forEach(split => {
            state.accounts[split.account] += split.amount;
        });

        profit.paid = true;
        profit.paidTo = splits.length === 1 ? splits[0].account : 'multiple';
        profit.splits = splits;
    }

    state.profits.push(profit);
    
    if (!state.obligations) {
        state.obligations = { tithe: 0, seed1: 0, seed2: 0, churchBuilding: 0, mum: 0 };
    }
    
    // Always add tithe
    const tithe = amount * 0.1;
    state.obligations.tithe += tithe;
    
    if (isWorkMoney) {
        // Work money - add all obligations (50% total)
        const seed1 = amount * 0.06;
        const seed2 = amount * 0.04;
        const churchBuilding = amount * 0.1;
        const mum = amount * 0.2;
        
        state.obligations.seed1 += seed1;
        state.obligations.seed2 += seed2;
        state.obligations.churchBuilding += churchBuilding;
        state.obligations.mum += mum;
    }
    // Free money - only tithe (already added above)
    
    saveState();
    render();
    closeProfitModal();
}

function markProfitPaid(profitId) {
    const profit = state.profits.find(p => p.id === profitId);
    if (!profit) return;

    currentProfitId = profitId;

    document.getElementById('markProfitDescription').textContent = profit.description;
    document.getElementById('markProfitAmount').textContent = formatCurrency(profit.amount);
    document.getElementById('markProfitTithe').textContent = formatCurrency(profit.amount * 0.5) + ' (50% tracked in sidebar)';

    // Reset splits with dynamic accounts and Max button (FULL profit amount)
    const splitsContainer = document.getElementById('profitAccountSplits');
    splitsContainer.innerHTML = `
        <div class="split-row">
            <select class="account-select">${generateAccountSelect()}</select>
            <div class="split-amount-wrapper">
                <input type="number" class="split-amount" placeholder="Amount" min="0" step="0.01" id="profitSplitAmount0">
                <button class="btn-max" onclick="setProfitMaxAmount(0, ${profit.amount})" title="Set to full profit amount">Max</button>
            </div>
            <button class="btn-icon-small" onclick="removeProfitSplit(this)" style="display: none;">×</button>
        </div>
    `;

    showModal('markProfitPaidModal');
}

function setProfitMaxAmount(index, amount) {
    const input = document.getElementById(`profitSplitAmount${index}`);
    if (input) {
        input.value = amount;
    }
}

function addProfitSplit() {
    const splitsContainer = document.getElementById('profitAccountSplits');
    const splitRow = document.createElement('div');
    splitRow.className = 'split-row';
    splitRow.innerHTML = `
        <select class="account-select">${generateAccountSelect()}</select>
        <input type="number" class="split-amount" placeholder="Amount" min="0" step="0.01">
        <button class="btn-icon-small" onclick="removeProfitSplit(this)">×</button>
    `;
    splitsContainer.appendChild(splitRow);

    // Show remove button on all rows if more than one
    const removeButtons = splitsContainer.querySelectorAll('.btn-icon-small');
    if (removeButtons.length > 1) {
        removeButtons.forEach(btn => btn.style.display = 'flex');
    }
}

function removeProfitSplit(button) {
    const splitsContainer = document.getElementById('profitAccountSplits');
    const splitRow = button.closest('.split-row');
    splitRow.remove();

    // Hide remove buttons if only one row left
    const removeButtons = splitsContainer.querySelectorAll('.btn-icon-small');
    if (removeButtons.length === 1) {
        removeButtons[0].style.display = 'none';
    }
}

function confirmMarkProfitPaid() {
    const profit = state.profits.find(p => p.id === currentProfitId);
    if (!profit) return;

    // Get splits
    const splits = [];
    const splitRows = document.querySelectorAll('#profitAccountSplits .split-row');
    
    splitRows.forEach(row => {
        const account = row.querySelector('.account-select').value;
        const amount = parseFloat(row.querySelector('.split-amount').value);
        if (amount && amount > 0) {
            splits.push({ account, amount });
        }
    });

    if (splits.length === 0) {
        alert('Please enter amounts to add to your accounts');
        return;
    }

    // Verify total matches FULL profit amount
    const totalSplits = splits.reduce((sum, split) => sum + split.amount, 0);
    if (Math.abs(totalSplits - profit.amount) > 0.01) {
        alert(`Total amounts (${formatCurrency(totalSplits)}) must equal full profit amount (${formatCurrency(profit.amount)})`);
        return;
    }

    // Add money to accounts
    splits.forEach(split => {
        state.accounts[split.account] += split.amount;
    });

    // Mark profit as paid
    profit.paid = true;
    profit.paidTo = splits.length === 1 ? splits[0].account : 'multiple';
    profit.splits = splits;

    saveState();
    render();
    closeMarkProfitPaidModal();
}

function deleteProfit(profitId) {
    const profit = state.profits.find(p => p.id === profitId);
    
    showConfirmModal(
        'Delete Profit Entry',
        `Delete "${profit.description || 'Profit'}" (${formatCurrency(profit.amount)})?`,
        '',
        () => {
            state.profits = state.profits.filter(p => p.id !== profitId);
            saveState();
            render();
        }
    );
}

// Debt Management
function addDebt() {
    document.getElementById('debtDescription').value = '';
    document.getElementById('debtAmount').value = '';
    document.getElementById('debtPreview').style.display = 'none';
    showModal('debtModal');
    setTimeout(() => document.getElementById('debtDescription').focus(), 100);
}

function confirmAddDebt() {
    const description = document.getElementById('debtDescription').value.trim();
    const amount = parseFloat(document.getElementById('debtAmount').value);

    if (!description) {
        alert('Please enter a description');
        return;
    }

    if (!amount || amount <= 0) {
        alert('Please enter a valid amount');
        return;
    }

    const debt = {
        id: generateId(),
        description: description,
        amount: amount,
        date: new Date().toISOString()
    };

    state.debts.push(debt);
    saveState();
    render();
    closeDebtModal();
}

function openPayDebtModal(debtId) {
    const debt = state.debts.find(d => d.id === debtId);
    if (!debt) return;

    currentDebtId = debtId;
    document.getElementById('payDebtTitle').textContent = 'Pay Debt';
    document.getElementById('payDebtDescription').textContent = debt.description;
    document.getElementById('payFullAmount').textContent = formatCurrency(debt.amount);
    
    // Reset form
    document.querySelector('input[value="full"]').checked = true;
    document.getElementById('partialAmount').value = '';
    document.getElementById('partialAmount').disabled = true;
    
    // Reset splits with dynamic accounts
    const splitsContainer = document.getElementById('accountSplits');
    splitsContainer.innerHTML = `
        <div class="split-row">
            <select class="account-select">${generateAccountSelect()}</select>
            <input type="number" class="split-amount" placeholder="Amount" min="0" step="0.01">
            <button class="btn-icon-small" onclick="removeSplit(this)" style="display: none;">×</button>
        </div>
    `;

    showModal('payDebtModal');
}

function generateAccountSelect(liquidOnly = false) {
    const accounts = Object.entries(state.accountsMeta)
        .filter(([key, meta]) => !liquidOnly || meta.type !== 'locked')
        .map(([key, meta]) => ({ key, ...meta }))
        .sort((a, b) => a.order - b.order);
    
    const options = accounts.map(acc => 
        `<option value="${acc.key}">${acc.icon} ${acc.name}</option>`
    ).join('');
    
    return options;
}

function addSplit() {
    const splitsContainer = document.getElementById('accountSplits');
    const splitRow = document.createElement('div');
    splitRow.className = 'split-row';
    splitRow.innerHTML = `
        <select class="account-select">${generateAccountSelect()}</select>
        <input type="number" class="split-amount" placeholder="Amount" min="0" step="0.01">
        <button class="btn-icon-small" onclick="removeSplit(this)">×</button>
    `;
    splitsContainer.appendChild(splitRow);

    // Show remove button on all rows if more than one
    const removeButtons = splitsContainer.querySelectorAll('.btn-icon-small');
    if (removeButtons.length > 1) {
        removeButtons.forEach(btn => btn.style.display = 'flex');
    }
}

function removeSplit(button) {
    const splitsContainer = document.getElementById('accountSplits');
    const splitRow = button.closest('.split-row');
    splitRow.remove();

    // Hide remove buttons if only one row left
    const removeButtons = splitsContainer.querySelectorAll('.btn-icon-small');
    if (removeButtons.length === 1) {
        removeButtons[0].style.display = 'none';
    }
}

function confirmPayDebt() {
    const debt = state.debts.find(d => d.id === currentDebtId);
    if (!debt) return;

    const paymentType = document.querySelector('input[name="paymentType"]:checked').value;
    let paymentAmount;

    if (paymentType === 'full') {
        paymentAmount = debt.amount;
    } else {
        paymentAmount = parseFloat(document.getElementById('partialAmount').value);
        if (!paymentAmount || paymentAmount <= 0) {
            alert('Please enter a valid payment amount');
            return;
        }
        if (paymentAmount > debt.amount) {
            alert('Payment amount cannot exceed debt amount');
            return;
        }
    }

    // Get payment splits
    const splits = [];
    const splitRows = document.querySelectorAll('#accountSplits .split-row');
    
    splitRows.forEach(row => {
        const account = row.querySelector('.account-select').value;
        const amount = parseFloat(row.querySelector('.split-amount').value);
        if (amount && amount > 0) {
            splits.push({ account, amount });
        }
    });

    if (splits.length === 0) {
        alert('Please enter payment amounts');
        return;
    }

    // Verify total matches payment amount
    const totalSplits = splits.reduce((sum, split) => sum + split.amount, 0);
    if (Math.abs(totalSplits - paymentAmount) > 0.01) {
        alert(`Payment splits (${formatCurrency(totalSplits)}) must equal payment amount (${formatCurrency(paymentAmount)})`);
        return;
    }

    // Check if accounts have sufficient funds
    for (const split of splits) {
        if (state.accounts[split.account] < split.amount) {
            if (!confirm(`${getAccountName(split.account)} has insufficient funds. Continue anyway?`)) {
                return;
            }
        }
    }

    // Process payment
    splits.forEach(split => {
        state.accounts[split.account] -= split.amount;
        // Log transaction for each split
        logTransaction('debt_payment', debt.description, split.amount, getAccountName(split.account));
    });

    // Update or remove debt
    if (paymentType === 'full' || paymentAmount >= debt.amount) {
        state.debts = state.debts.filter(d => d.id !== currentDebtId);
    } else {
        debt.amount -= paymentAmount;
    }

    saveState();
    render();
    closePayDebtModal();
}

function deleteDebt(debtId) {
    const debt = state.debts.find(d => d.id === debtId);
    
    showConfirmModal(
        'Delete Debt',
        `Delete "${debt.description}" (${formatCurrency(debt.amount)})?`,
        '',
        () => {
            state.debts = state.debts.filter(d => d.id !== debtId);
            saveState();
            render();
        }
    );
}

// Export/Import
function openShareModal() {
    showModal('shareModal');
}

function exportData() {
    const dataStr = JSON.stringify(state, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `financial-life-backup-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
}

function resetAllData() {
    showConfirmModal(
        '⚠️ Reset All Data',
        'This will permanently delete ALL your data including accounts, profits, debts, spending, tithe, and seed.',
        'This action cannot be undone! Are you absolutely sure?',
        () => {
            localStorage.removeItem('financialLifeData');
            state = {
                accounts: {},
                accountsMeta: {},
                profits: [],
                debts: [],
                spendings: [],
                obligations: { tithe: 0, seed: 0 }
            };
            initializeDefaultAccounts();
            render();
            closeShareModal();
        },
        'Reset Everything'
    );
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const importedState = JSON.parse(e.target.result);
            
            if (!importedState.accounts || !importedState.profits || !importedState.debts) {
                throw new Error('Invalid data format');
            }

            if (confirm('This will replace all current data. Continue?')) {
                state = importedState;
                saveState();
                render();
                closeShareModal();
                alert('Data imported successfully!');
            }
        } catch (error) {
            alert('Error importing data. Please check the file format.');
            console.error(error);
        }
    };
    reader.readAsText(file);
    
    // Reset file input
    event.target.value = '';
}

// Modal helpers
function showModal(modalId) {
    document.getElementById(modalId).classList.add('show');
}

function closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.classList.remove('show');
    });
}

function closeMoneyModal() {
    closeAllModals();
    currentAction = { type: null, account: null };
}

function closeAddAccountModal() {
    closeAllModals();
}

function closeProfitModal() {
    closeAllModals();
}

function closeMarkProfitPaidModal() {
    closeAllModals();
    currentProfitId = null;
}

function closeDebtModal() {
    closeAllModals();
}

function closePayDebtModal() {
    closeAllModals();
    currentDebtId = null;
}

function closeShareModal() {
    closeAllModals();
}

// Obligations Management
function toggleSidebar() {
    const sidebar = document.getElementById('obligationsSidebar');
    const arrow = document.getElementById('toggleArrow');
    sidebar.classList.toggle('open');
    arrow.textContent = sidebar.classList.contains('open') ? '▶' : '◀';
}

function toggleSection(sectionName) {
    const content = document.getElementById(`${sectionName}Content`);
    const icon = document.getElementById(`${sectionName}ToggleIcon`);
    
    if (!content || !icon) return;
    
    content.classList.toggle('collapsed');
    icon.textContent = content.classList.contains('collapsed') ? '▶' : '▼';
    
    // Save state
    const savedStates = localStorage.getItem('sectionStates');
    const states = savedStates ? JSON.parse(savedStates) : {};
    states[sectionName] = { collapsed: content.classList.contains('collapsed') };
    localStorage.setItem('sectionStates', JSON.stringify(states));
}

function editObligation(type) {
    currentObligation = type;
    const amount = state.obligations[type] || 0;
    const title = type === 'tithe' ? 'Tithe' : 'Seed';
    
    document.getElementById('editObligationTitle').textContent = `Edit ${title} Amount`;
    document.getElementById('currentObligationAmount').textContent = formatCurrency(amount);
    document.getElementById('editObligationInput').value = amount;
    
    showModal('editObligationModal');
    setTimeout(() => document.getElementById('editObligationInput').focus(), 100);
}

function confirmEditObligation() {
    const amount = parseFloat(document.getElementById('editObligationInput').value);
    
    if (isNaN(amount) || amount < 0) {
        alert('Please enter a valid amount');
        return;
    }
    
    if (!state.obligations) {
        state.obligations = { tithe: 0, seed: 0 };
    }
    
    state.obligations[currentObligation] = amount;
    saveState();
    render();
    closeEditObligationModal();
}

function payObligation(type) {
    currentObligation = type;
    const amount = state.obligations[type] || 0;
    
    if (amount <= 0) {
        alert('No pending amount to pay');
        return;
    }
    
    const title = type === 'tithe' ? '🙏 Tithe' : '🌱 Seed';
    
    document.getElementById('payObligationTitle').textContent = `Pay ${title}`;
    document.getElementById('payObligationDescription').textContent = `Amount to pay: ${formatCurrency(amount)}`;
    
    // Reset splits with dynamic accounts
    const splitsContainer = document.getElementById('obligationAccountSplits');
    splitsContainer.innerHTML = `
        <div class="split-row">
            <select class="account-select">${generateAccountSelect()}</select>
            <input type="number" class="split-amount" placeholder="Amount" min="0" step="0.01" value="${amount}">
            <button class="btn-icon-small" onclick="removeObligationSplit(this)" style="display: none;">×</button>
        </div>
    `;
    
    showModal('payObligationModal');
}

function addObligationSplit() {
    const splitsContainer = document.getElementById('obligationAccountSplits');
    const splitRow = document.createElement('div');
    splitRow.className = 'split-row';
    splitRow.innerHTML = `
        <select class="account-select">${generateAccountSelect()}</select>
        <input type="number" class="split-amount" placeholder="Amount" min="0" step="0.01">
        <button class="btn-icon-small" onclick="removeObligationSplit(this)">×</button>
    `;
    splitsContainer.appendChild(splitRow);

    const removeButtons = splitsContainer.querySelectorAll('.btn-icon-small');
    if (removeButtons.length > 1) {
        removeButtons.forEach(btn => btn.style.display = 'flex');
    }
}

function removeObligationSplit(button) {
    const splitsContainer = document.getElementById('obligationAccountSplits');
    const splitRow = button.closest('.split-row');
    splitRow.remove();

    const removeButtons = splitsContainer.querySelectorAll('.btn-icon-small');
    if (removeButtons.length === 1) {
        removeButtons[0].style.display = 'none';
    }
}

function confirmPayObligation() {
    const obligationAmount = state.obligations[currentObligation] || 0;
    
    // Get splits
    const splits = [];
    const splitRows = document.querySelectorAll('#obligationAccountSplits .split-row');
    
    splitRows.forEach(row => {
        const account = row.querySelector('.account-select').value;
        const amount = parseFloat(row.querySelector('.split-amount').value);
        if (amount && amount > 0) {
            splits.push({ account, amount });
        }
    });

    if (splits.length === 0) {
        alert('Please enter payment amounts');
        return;
    }

    const totalSplits = splits.reduce((sum, split) => sum + split.amount, 0);
    
    // REMOVED: No longer require exact match - allow partial or overpayments
    // User can pay any amount they want

    // Check sufficient funds
    for (const split of splits) {
        if (state.accounts[split.account] < split.amount) {
            const accountName = state.accountsMeta[split.account]?.name || split.account;
            if (!confirm(`${accountName} has insufficient funds. Continue anyway?`)) {
                return;
            }
        }
    }

    // Process payment
    splits.forEach(split => {
        state.accounts[split.account] -= split.amount;
    });

    // Reduce obligation by payment amount (can go negative for overpayments)
    state.obligations[currentObligation] -= totalSplits;

    saveState();
    render();
    closePayObligationModal();
}

function closeEditObligationModal() {
    closeAllModals();
    currentObligation = null;
}

function closePayObligationModal() {
    closeAllModals();
    currentObligation = null;
}

// Confirmation Modal
function showConfirmModal(title, message, warning, onConfirm, buttonText = 'Delete') {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmWarning').textContent = warning;
    document.getElementById('confirmButton').textContent = buttonText;
    
    confirmAction = onConfirm;
    showModal('confirmModal');
}

function executeConfirmAction() {
    if (confirmAction) {
        confirmAction();
        confirmAction = null;
    }
    closeConfirmModal();
}

function closeConfirmModal() {
    closeAllModals();
    confirmAction = null;
}

// Calculator Functions
function openCalculator() {
    renderCalcHistory();
    showModal('calculatorModal');
}

function closeCalculator() {
    closeAllModals();
}

function numberCalc(num) {
    if (calcNewNumber) {
        calcCurrent = num;
        calcNewNumber = false;
    } else {
        calcCurrent = calcCurrent === '0' ? num : calcCurrent + num;
    }
    updateCalcDisplay();
}

function operatorCalc(op) {
    if (calcOperator && !calcNewNumber) {
        equalsCalc();
    }
    calcPrevious = calcCurrent;
    calcOperator = op;
    calcNewNumber = true;
}

function equalsCalc() {
    if (!calcOperator || !calcPrevious) return;
    
    const prev = parseFloat(calcPrevious);
    const curr = parseFloat(calcCurrent);
    let result;
    
    switch (calcOperator) {
        case '+': result = prev + curr; break;
        case '-': result = prev - curr; break;
        case '*': result = prev * curr; break;
        case '/': result = prev / curr; break;
        default: return;
    }
    
    // Save to history
    const calculation = {
        expression: `${prev} ${getOperatorSymbol(calcOperator)} ${curr}`,
        result: result,
        timestamp: new Date().toISOString()
    };
    
    if (!state.calcHistory) state.calcHistory = [];
    state.calcHistory.unshift(calculation);
    if (state.calcHistory.length > 10) state.calcHistory.pop();
    
    saveState();
    renderCalcHistory();
    
    calcCurrent = result.toString();
    calcPrevious = null;
    calcOperator = null;
    calcNewNumber = true;
    updateCalcDisplay();
}

function clearCalc() {
    calcCurrent = '0';
    calcPrevious = null;
    calcOperator = null;
    calcNewNumber = true;
    updateCalcDisplay();
}

function deleteCalc() {
    if (calcCurrent.length > 1) {
        calcCurrent = calcCurrent.slice(0, -1);
    } else {
        calcCurrent = '0';
    }
    updateCalcDisplay();
}

function percentCalc() {
    calcCurrent = (parseFloat(calcCurrent) / 100).toString();
    updateCalcDisplay();
}

function updateCalcDisplay() {
    const display = document.getElementById('calcDisplay');
    display.textContent = calcCurrent;
}

function getOperatorSymbol(op) {
    const symbols = { '+': '+', '-': '−', '*': '×', '/': '÷' };
    return symbols[op] || op;
}

function renderCalcHistory() {
    const historyList = document.getElementById('calcHistoryList');
    
    if (!state.calcHistory || state.calcHistory.length === 0) {
        historyList.innerHTML = '<div class="calc-history-empty">No calculations yet</div>';
        return;
    }
    
    historyList.innerHTML = state.calcHistory.map(calc => `
        <div class="calc-history-item" onclick="useCalcResult('${calc.result}')">
            <span class="calc-expression">${calc.expression}</span>
            <span class="calc-result">= ${formatNumber(calc.result)}</span>
        </div>
    `).join('');
}

function useCalcResult(result) {
    calcCurrent = result;
    calcNewNumber = false;
    updateCalcDisplay();
}

function formatNumber(num) {
    const number = parseFloat(num);
    return number % 1 === 0 ? number.toFixed(0) : number.toFixed(2);
}

// Recent Transactions Functions
function openRecentTransactions() {
    currentTransactionFilter = 'all';
    renderRecentTransactions();
    showModal('transactionsModal');
}

function closeRecentTransactions() {
    closeAllModals();
}

function filterTransactions(filter) {
    currentTransactionFilter = filter;
    
    // Update active button
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    
    renderRecentTransactions();
}

function renderRecentTransactions() {
    const transactionsList = document.getElementById('transactionsList');
    
    // Gather all transactions
    let transactions = [];
    
    // Add paid profits
    if (state.profits) {
        state.profits.filter(p => p.paid).forEach(p => {
            transactions.push({
                type: 'profit',
                icon: '📈',
                description: p.description || 'Profit',
                amount: p.amount,
                account: p.paidTo === 'multiple' ? 'Multiple' : getAccountName(p.paidTo),
                date: p.date,
                color: 'success'
            });
        });
    }
    
    // Add assigned spendings
    if (state.spendings) {
        state.spendings.filter(s => s.paid).forEach(s => {
            transactions.push({
                type: 'spending',
                icon: '💸',
                description: s.description,
                amount: -s.amount,
                account: getAccountName(s.account),
                date: s.date,
                color: 'danger'
            });
        });
    }
    
    // Add debt payments, transfers, edits, adds, subtracts
    if (state.transactions) {
        state.transactions.forEach(t => {
            let icon = '📋';
            let color = 'warning';
            let sign = '-';
            
            if (t.type === 'debt_payment') {
                icon = '📋';
                color = 'warning';
                sign = '-';
            } else if (t.type === 'goal_deposit') {
                icon = '🎯';
                color = 'primary';
                sign = '-';
            } else if (t.type === 'savings_deposit') {
                icon = '💰';
                color = 'success';
                sign = '-';
            } else if (t.type === 'transfer') {
                icon = '↔️';
                color = 'primary';
                sign = '';
            } else if (t.type === 'edit') {
                icon = '✏️';
                color = 'primary';
                sign = '';
            } else if (t.type === 'add') {
                icon = '➕';
                color = 'success';
                sign = '+';
            } else if (t.type === 'subtract') {
                icon = '➖';
                color = 'danger';
                sign = '-';
            }
            
            transactions.push({
                type: t.type,
                icon: icon,
                description: t.description,
                amount: sign === '-' ? -t.amount : t.amount,
                account: t.account,
                date: t.date,
                color: color
            });
        });
    }
    
    // Filter by type
    if (currentTransactionFilter !== 'all') {
        if (currentTransactionFilter === 'profits') {
            transactions = transactions.filter(t => t.type === 'profit');
        } else if (currentTransactionFilter === 'spendings') {
            transactions = transactions.filter(t => t.type === 'spending');
        } else if (currentTransactionFilter === 'debts') {
            transactions = transactions.filter(t => t.type === 'debt');
        }
    }
    
    // Sort by date (newest first) and limit to 20
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
    transactions = transactions.slice(0, 20);
    
    if (transactions.length === 0) {
        transactionsList.innerHTML = '<div class="empty-state">No transactions found</div>';
        return;
    }
    
    transactionsList.innerHTML = transactions.map(t => `
        <div class="transaction-item transaction-${t.color}">
            <div class="transaction-icon">${t.icon}</div>
            <div class="transaction-info">
                <div class="transaction-desc">${t.description}</div>
                <div class="transaction-account">${t.account}</div>
            </div>
            <div class="transaction-right">
                <div class="transaction-amount ${t.amount > 0 ? 'positive' : 'negative'}">
                    ${t.amount > 0 ? '+' : ''}${formatCurrency(Math.abs(t.amount))}
                </div>
                <div class="transaction-date">${formatDate(t.date)}</div>
            </div>
        </div>
    `).join('');
}

// Helper to log debt payments as transactions
function logTransaction(type, description, amount, account) {
    if (!state.transactions) state.transactions = [];
    
    state.transactions.push({
        type: type,
        description: description,
        amount: amount,
        account: account,
        date: new Date().toISOString()
    });
    
    saveState();
}

// Utility functions
function formatCurrency(amount) {
    return '₦' + amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function getAccountName(account) {
    return state.accountsMeta[account]?.name || account;
}

// Preview calculation functions
function calculateCurrentAfterBillsAndTithe() {
    // Calculate liquid total (non-locked accounts)
    const liquidTotal = Object.entries(state.accounts)
        .filter(([key]) => state.accountsMeta[key]?.type !== 'locked')
        .reduce((sum, [, val]) => sum + val, 0);
    
    // Calculate total debts
    const totalDebts = state.debts.reduce((sum, d) => sum + d.amount, 0);
    
    // Calculate pending obligations
    const pendingObligations = (state.obligations?.tithe || 0) + (state.obligations?.seed1 || 0) + 
                                (state.obligations?.seed2 || 0) + (state.obligations?.churchBuilding || 0) + 
                                (state.obligations?.mum || 0);
    
    // Calculate total owed
    const totalOwed = totalDebts + pendingObligations;
    
    return liquidTotal - totalOwed;
}

function updateProfitPreview() {
    const amount = parseFloat(document.getElementById('profitAmount').value) || 0;
    const isWorkMoney = document.getElementById('profitWorkMoneyCheck').checked;
    const previewBox = document.getElementById('profitPreview');
    
    if (amount <= 0) {
        previewBox.style.display = 'none';
        return;
    }
    
    previewBox.style.display = 'block';
    
    const tithe = amount * 0.1;
    let seed1, seed2, churchBuilding, mum, forYou, forYouPercent;
    
    if (isWorkMoney) {
        // Work money - pay all obligations (50% total)
        seed1 = amount * 0.06;
        seed2 = amount * 0.04;
        churchBuilding = amount * 0.1;
        mum = amount * 0.2;
        forYou = amount * 0.5;
        forYouPercent = '50%';
        
        // Show all rows
        document.getElementById('profitPreviewSeed1Row').style.display = 'flex';
        document.getElementById('profitPreviewSeed2Row').style.display = 'flex';
        document.getElementById('profitPreviewChurchBuildingRow').style.display = 'flex';
        document.getElementById('profitPreviewMumRow').style.display = 'flex';
    } else {
        // Free money - only tithe (10% total)
        seed1 = 0;
        seed2 = 0;
        churchBuilding = 0;
        mum = 0;
        forYou = amount * 0.9;
        forYouPercent = '90%';
        
        // Hide other rows
        document.getElementById('profitPreviewSeed1Row').style.display = 'none';
        document.getElementById('profitPreviewSeed2Row').style.display = 'none';
        document.getElementById('profitPreviewChurchBuildingRow').style.display = 'none';
        document.getElementById('profitPreviewMumRow').style.display = 'none';
    }
    
    const currentAfter = calculateCurrentAfterBillsAndTithe();
    const netProfit = forYou;
    const newAfter = currentAfter + netProfit;
    
    document.getElementById('profitPreviewTithe').textContent = formatCurrency(tithe);
    document.getElementById('profitPreviewSeed1').textContent = formatCurrency(seed1);
    document.getElementById('profitPreviewSeed2').textContent = formatCurrency(seed2);
    document.getElementById('profitPreviewChurchBuilding').textContent = formatCurrency(churchBuilding);
    document.getElementById('profitPreviewMum').textContent = formatCurrency(mum);
    document.getElementById('profitPreviewForYou').textContent = formatCurrency(forYou);
    document.getElementById('profitPreviewForYouLabel').textContent = `For You (${forYouPercent}):`;
    document.getElementById('profitPreviewAfter').textContent = formatCurrency(newAfter);
    document.getElementById('profitPreviewCurrent').textContent = formatCurrency(currentAfter);
}

function updateSpendingPreview() {
    const amount = parseFloat(document.getElementById('spendingAmount').value) || 0;
    const previewBox = document.getElementById('spendingPreview');
    
    if (amount <= 0) {
        previewBox.style.display = 'none';
        return;
    }
    
    previewBox.style.display = 'block';
    
    const currentAfter = calculateCurrentAfterBillsAndTithe();
    const newAfter = currentAfter - amount;
    
    document.getElementById('spendingPreviewAfter').textContent = formatCurrency(newAfter);
    document.getElementById('spendingPreviewCurrent').textContent = formatCurrency(currentAfter);
}

function updateDebtPreview() {
    const amount = parseFloat(document.getElementById('debtAmount').value) || 0;
    const previewBox = document.getElementById('debtPreview');
    
    if (amount <= 0) {
        previewBox.style.display = 'none';
        return;
    }
    
    previewBox.style.display = 'block';
    
    const currentAfter = calculateCurrentAfterBillsAndTithe();
    const newAfter = currentAfter - amount;
    
    document.getElementById('debtPreviewAfter').textContent = formatCurrency(newAfter);
    document.getElementById('debtPreviewCurrent').textContent = formatCurrency(currentAfter);
}

// Service Worker Registration
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('Service Worker registered'))
            .catch(err => console.log('Service Worker registration failed', err));
    }
}

// Transfer between accounts
let transferFromAccount = null;

function openTransferModal(fromAccount) {
    transferFromAccount = fromAccount;
    const fromMeta = state.accountsMeta[fromAccount];
    const fromBalance = state.accounts[fromAccount];
    
    document.getElementById('transferFromName').textContent = `${fromMeta.icon} ${fromMeta.name}`;
    document.getElementById('transferFromBalance').textContent = formatCurrency(fromBalance);
    document.getElementById('transferAmount').value = '';
    
    // Populate "to" account select (exclude the from account)
    const toSelect = document.getElementById('transferToAccount');
    const accounts = Object.entries(state.accountsMeta)
        .filter(([key]) => key !== fromAccount)
        .map(([key, meta]) => ({ key, ...meta }))
        .sort((a, b) => a.order - b.order);
    
    toSelect.innerHTML = accounts.map(acc => 
        `<option value="${acc.key}">${acc.icon} ${acc.name}</option>`
    ).join('');
    
    showModal('transferModal');
    setTimeout(() => document.getElementById('transferAmount').focus(), 100);
}

function confirmTransfer() {
    const amount = parseFloat(document.getElementById('transferAmount').value);
    const toAccount = document.getElementById('transferToAccount').value;
    
    if (!amount || amount <= 0) {
        alert('Please enter a valid amount');
        return;
    }
    
    // Check if from account has sufficient funds
    if (state.accounts[transferFromAccount] < amount) {
        const fromName = getAccountName(transferFromAccount);
        showConfirmModal(
            'Insufficient Funds',
            `${fromName} has ${formatCurrency(state.accounts[transferFromAccount])} but you're transferring ${formatCurrency(amount)}.`,
            'Continue anyway?',
            () => {
                processTransfer(amount, toAccount);
            },
            'Continue'
        );
        return;
    }
    
    processTransfer(amount, toAccount);
}

function processTransfer(amount, toAccount) {
    const fromName = getAccountName(transferFromAccount);
    const toName = getAccountName(toAccount);
    
    // Transfer money
    state.accounts[transferFromAccount] -= amount;
    state.accounts[toAccount] += amount;
    
    // Log transaction
    logTransaction('transfer', `${fromName} → ${toName}`, amount, fromName);
    
    saveState();
    render();
    closeTransferModal();
}

function closeTransferModal() {
    closeAllModals();
    transferFromAccount = null;
}

// Edit Account Amount
let editAccountKey = null;

function openEditAccountModal(accountKey) {
    editAccountKey = accountKey;
    const meta = state.accountsMeta[accountKey];
    const currentAmount = state.accounts[accountKey];
    
    document.getElementById('editAccountTitle').textContent = `Edit ${meta.icon} ${meta.name}`;
    document.getElementById('editAccountCurrentAmount').textContent = formatCurrency(currentAmount);
    document.getElementById('editAccountNewAmount').value = currentAmount;
    
    showModal('editAccountModal');
    setTimeout(() => document.getElementById('editAccountNewAmount').focus(), 100);
}

function confirmEditAccountAmount() {
    const newAmount = parseFloat(document.getElementById('editAccountNewAmount').value);
    
    if (isNaN(newAmount) || newAmount < 0) {
        alert('Please enter a valid amount (must be 0 or greater)');
        return;
    }
    
    const oldAmount = state.accounts[editAccountKey];
    const accountName = getAccountName(editAccountKey);
    
    // Update account amount
    state.accounts[editAccountKey] = newAmount;
    
    // Log transaction
    const difference = newAmount - oldAmount;
    if (difference > 0) {
        logTransaction('edit', `${accountName} balance adjusted (+${formatCurrency(difference)})`, newAmount, accountName);
    } else if (difference < 0) {
        logTransaction('edit', `${accountName} balance adjusted (${formatCurrency(difference)})`, newAmount, accountName);
    }
    
    saveState();
    render();
    closeEditAccountModal();
}

function closeEditAccountModal() {
    closeAllModals();
    editAccountKey = null;
}

// Pay All Debts at Once
function payAllDebts() {
    if (!state.debts || state.debts.length === 0) {
        alert('No debts to pay');
        return;
    }
    
    const totalAmount = state.debts.reduce((sum, d) => sum + d.amount, 0);
    const debtCount = state.debts.length;
    
    document.getElementById('payAllDebtsCount').textContent = `${debtCount} bill${debtCount > 1 ? 's' : ''}`;
    document.getElementById('payAllDebtsTotal').textContent = formatCurrency(totalAmount);
    
    // List all debts
    const debtsList = document.getElementById('payAllDebtsList');
    debtsList.innerHTML = state.debts.map(debt => `
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem; padding-bottom: 0.5rem; border-bottom: 1px solid var(--border);">
            <span>${debt.description}</span>
            <strong>${formatCurrency(debt.amount)}</strong>
        </div>
    `).join('');
    
    // Populate account select
    const select = document.getElementById('payAllDebtsAccount');
    select.innerHTML = generateAccountSelect();
    
    showModal('payAllDebtsModal');
}

function confirmPayAllDebts() {
    const account = document.getElementById('payAllDebtsAccount').value;
    const totalAmount = state.debts.reduce((sum, d) => sum + d.amount, 0);
    
    // Check if account has sufficient funds
    if (state.accounts[account] < totalAmount) {
        const accountName = getAccountName(account);
        showConfirmModal(
            'Insufficient Funds',
            `${accountName} has ${formatCurrency(state.accounts[account])} but total bills are ${formatCurrency(totalAmount)}.`,
            'Continue anyway? This will result in a negative balance.',
            () => {
                processPayAllDebts(account);
            },
            'Continue'
        );
        return;
    }
    
    processPayAllDebts(account);
}

function processPayAllDebts(account) {
    const totalAmount = state.debts.reduce((sum, d) => sum + d.amount, 0);
    
    // Log each debt payment
    state.debts.forEach(debt => {
        logTransaction('debt_payment', debt.description, debt.amount, getAccountName(account));
    });
    
    // Deduct total from account
    state.accounts[account] -= totalAmount;
    
    // Clear all debts
    state.debts = [];
    
    saveState();
    render();
    closePayAllDebtsModal();
}

function closePayAllDebtsModal() {
    closeAllModals();
}
