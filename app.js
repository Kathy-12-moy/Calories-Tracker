/* =========================================
   CaloriQ — Application Logic
   ========================================= */

(function () {
    'use strict';

    // ---- Constants ----
    const STORAGE_KEYS = {
        MEALS: 'caloriq_meals',
        SETTINGS: 'caloriq_settings',
    };

    const MEAL_ICONS = {
        breakfast: '🌅',
        lunch: '☀️',
        dinner: '🌙',
        snack: '🍿',
    };

    const DEFAULT_SETTINGS = {
        calorieGoal: 2000,
        proteinGoal: 150,
        carbsGoal: 250,
        fatGoal: 65,
    };

    // ---- State ----
    let settings = { ...DEFAULT_SETTINGS };
    let allMeals = []; // All meals across all dates

    // ---- Utilities ----
    function getTodayKey() {
        return new Date().toISOString().slice(0, 10); // 'YYYY-MM-DD'
    }

    function formatDate(dateStr) {
        const d = new Date(dateStr + 'T00:00:00');
        const options = { weekday: 'long', month: 'long', day: 'numeric' };
        return d.toLocaleDateString('en-US', options);
    }

    function formatShortDate(dateStr) {
        const d = new Date(dateStr + 'T00:00:00');
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    function formatDayName(dateStr) {
        const d = new Date(dateStr + 'T00:00:00');
        const today = getTodayKey();
        if (dateStr === today) return 'Today';
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        if (dateStr === yesterday.toISOString().slice(0, 10)) return 'Yest.';
        return d.toLocaleDateString('en-US', { weekday: 'short' });
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    }

    // ---- Storage ----
    function loadSettings() {
        try {
            const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
            if (stored) settings = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        } catch (e) {
            console.warn('Failed to load settings:', e);
        }
    }

    function saveSettings() {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    }

    function loadMeals() {
        try {
            const stored = localStorage.getItem(STORAGE_KEYS.MEALS);
            if (stored) allMeals = JSON.parse(stored);
        } catch (e) {
            console.warn('Failed to load meals:', e);
            allMeals = [];
        }
    }

    function saveMeals() {
        localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(allMeals));
    }

    function getTodayMeals() {
        const today = getTodayKey();
        return allMeals.filter(m => m.date === today);
    }

    function getMealsForDate(dateStr) {
        return allMeals.filter(m => m.date === dateStr);
    }

    // ---- DOM References ----
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const dom = {
        headerDate: $('#header-date'),
        // Ring
        ringProgress: $('#ring-progress'),
        ringCalories: $('#ring-calories'),
        statGoal: $('#stat-goal'),
        statRemaining: $('#stat-remaining'),
        statBurned: $('#stat-burned'),
        // Macros
        macroProtein: $('#macro-protein'),
        macroCarbs: $('#macro-carbs'),
        macroFat: $('#macro-fat'),
        barProtein: $('#bar-protein'),
        barCarbs: $('#bar-carbs'),
        barFat: $('#bar-fat'),
        // Meals
        mealsList: $('#meals-list'),
        mealCount: $('#meal-count'),
        emptyMeals: $('#empty-meals'),
        // Views
        viewDashboard: $('#view-dashboard'),
        viewHistory: $('#view-history'),
        viewSettings: $('#view-settings'),
        // Buttons
        btnAddMeal: $('#btn-add-meal'),
        btnHistory: $('#btn-history'),
        btnSettings: $('#btn-settings'),
        btnBackHistory: $('#btn-back-history'),
        btnBackSettings: $('#btn-back-settings'),
        // Modal
        modalOverlay: $('#modal-overlay'),
        modalForm: $('#form-add-meal'),
        btnCloseModal: $('#btn-close-modal'),
        mealTypeSelector: $('#meal-type-selector'),
        inputFoodName: $('#input-food-name'),
        inputCalories: $('#input-calories'),
        inputProtein: $('#input-protein'),
        inputCarbs: $('#input-carbs'),
        inputFat: $('#input-fat'),
        // Settings
        inputCalorieGoal: $('#input-calorie-goal'),
        inputProteinGoal: $('#input-protein-goal'),
        inputCarbsGoal: $('#input-carbs-goal'),
        inputFatGoal: $('#input-fat-goal'),
        btnSaveSettings: $('#btn-save-settings'),
        btnClearData: $('#btn-clear-data'),
        // History
        chartContainer: $('#chart-container'),
        historyEntries: $('#history-entries'),
        emptyHistory: $('#empty-history'),
        // Toast
        toast: $('#toast'),
        toastMessage: $('#toast-message'),
    };

    // ---- Toast ----
    let toastTimeout;
    function showToast(message) {
        dom.toastMessage.textContent = message;
        dom.toast.classList.add('show');
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            dom.toast.classList.remove('show');
        }, 2500);
    }

    // ---- Confirm Dialog ----
    function showConfirm(title, message) {
        return new Promise((resolve) => {
            // Create overlay
            const overlay = document.createElement('div');
            overlay.className = 'confirm-overlay';
            overlay.innerHTML = `
                <div class="confirm-dialog">
                    <h3>${title}</h3>
                    <p>${message}</p>
                    <div class="confirm-actions">
                        <button class="btn-confirm-cancel">Cancel</button>
                        <button class="btn-confirm-ok">Confirm</button>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);

            // Trigger reflow then add active class for animation
            requestAnimationFrame(() => overlay.classList.add('active'));

            const close = (result) => {
                overlay.classList.remove('active');
                setTimeout(() => overlay.remove(), 400);
                resolve(result);
            };

            overlay.querySelector('.btn-confirm-cancel').addEventListener('click', () => close(false));
            overlay.querySelector('.btn-confirm-ok').addEventListener('click', () => close(true));
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) close(false);
            });
        });
    }

    // ---- View Navigation ----
    function showView(viewId) {
        $$('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(viewId).classList.add('active');

        // Toggle FAB visibility
        dom.btnAddMeal.style.display = viewId === 'view-dashboard' ? 'flex' : 'none';
    }

    // ---- Update Dashboard ----
    function updateDashboard() {
        const todayMeals = getTodayMeals();

        // Total calories
        const totalCalories = todayMeals.reduce((sum, m) => sum + (m.calories || 0), 0);
        const remaining = Math.max(0, settings.calorieGoal - totalCalories);
        const progress = clamp(totalCalories / settings.calorieGoal, 0, 1);

        // Animate ring
        const circumference = 2 * Math.PI * 85; // r=85
        const offset = circumference * (1 - progress);
        dom.ringProgress.style.strokeDasharray = circumference;
        dom.ringProgress.style.strokeDashoffset = offset;

        // Update numbers with animation
        animateNumber(dom.ringCalories, totalCalories);
        dom.statGoal.textContent = settings.calorieGoal.toLocaleString();
        animateNumber(dom.statRemaining, remaining);

        // Macros
        const totalProtein = todayMeals.reduce((s, m) => s + (m.protein || 0), 0);
        const totalCarbs = todayMeals.reduce((s, m) => s + (m.carbs || 0), 0);
        const totalFat = todayMeals.reduce((s, m) => s + (m.fat || 0), 0);

        dom.macroProtein.textContent = `${Math.round(totalProtein)}g`;
        dom.macroCarbs.textContent = `${Math.round(totalCarbs)}g`;
        dom.macroFat.textContent = `${Math.round(totalFat)}g`;

        const pPct = clamp((totalProtein / settings.proteinGoal) * 100, 0, 100);
        const cPct = clamp((totalCarbs / settings.carbsGoal) * 100, 0, 100);
        const fPct = clamp((totalFat / settings.fatGoal) * 100, 0, 100);

        dom.barProtein.style.width = pPct + '%';
        dom.barCarbs.style.width = cPct + '%';
        dom.barFat.style.width = fPct + '%';

        // Meals list
        renderMealsList(todayMeals);

        // Date
        dom.headerDate.textContent = formatDate(getTodayKey());
    }

    function animateNumber(el, target) {
        const current = parseInt(el.textContent.replace(/,/g, '')) || 0;
        if (current === target) return;
        const diff = target - current;
        const duration = 600;
        const startTime = performance.now();

        function tick(now) {
            const elapsed = now - startTime;
            const t = Math.min(elapsed / duration, 1);
            // Ease out cubic
            const ease = 1 - Math.pow(1 - t, 3);
            const val = Math.round(current + diff * ease);
            el.textContent = val.toLocaleString();
            if (t < 1) requestAnimationFrame(tick);
        }

        requestAnimationFrame(tick);
    }

    function renderMealsList(meals) {
        // Count
        dom.mealCount.textContent = `${meals.length} entr${meals.length === 1 ? 'y' : 'ies'}`;

        if (meals.length === 0) {
            dom.mealsList.innerHTML = '';
            dom.mealsList.appendChild(dom.emptyMeals);
            dom.emptyMeals.style.display = 'block';
            return;
        }

        dom.emptyMeals.style.display = 'none';

        // Group by meal type
        const order = ['breakfast', 'lunch', 'dinner', 'snack'];
        const sorted = [...meals].sort((a, b) => {
            const ai = order.indexOf(a.type);
            const bi = order.indexOf(b.type);
            if (ai !== bi) return ai - bi;
            return a.timestamp - b.timestamp;
        });

        dom.mealsList.innerHTML = sorted.map(meal => `
            <div class="meal-item" data-id="${meal.id}">
                <div class="meal-type-icon">${MEAL_ICONS[meal.type] || '🍽️'}</div>
                <div class="meal-details">
                    <div class="meal-name">${escapeHtml(meal.name)}</div>
                    <div class="meal-macros">
                        ${meal.protein ? `<span>P: ${Math.round(meal.protein)}g</span>` : ''}
                        ${meal.carbs ? `<span>C: ${Math.round(meal.carbs)}g</span>` : ''}
                        ${meal.fat ? `<span>F: ${Math.round(meal.fat)}g</span>` : ''}
                    </div>
                </div>
                <div class="meal-calories">${meal.calories}<span class="meal-cal-unit"> kcal</span></div>
                <button class="btn-delete-meal" data-id="${meal.id}" title="Delete">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14H7L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                </button>
            </div>
        `).join('');
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ---- Add Meal ----
    let selectedMealType = 'breakfast';

    function openModal() {
        dom.modalOverlay.classList.add('active');
        dom.inputFoodName.focus();
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        dom.modalOverlay.classList.remove('active');
        dom.modalForm.reset();
        document.body.style.overflow = '';
        // Reset type to breakfast
        selectedMealType = 'breakfast';
        $$('.meal-type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === 'breakfast'));
    }

    function addMeal(e) {
        e.preventDefault();

        const name = dom.inputFoodName.value.trim();
        const calories = parseInt(dom.inputCalories.value) || 0;
        const protein = parseFloat(dom.inputProtein.value) || 0;
        const carbs = parseFloat(dom.inputCarbs.value) || 0;
        const fat = parseFloat(dom.inputFat.value) || 0;

        if (!name || calories <= 0) {
            showToast('Please enter a food name and calories');
            return;
        }

        const meal = {
            id: generateId(),
            date: getTodayKey(),
            timestamp: Date.now(),
            type: selectedMealType,
            name,
            calories,
            protein,
            carbs,
            fat,
        };

        allMeals.push(meal);
        saveMeals();
        closeModal();
        updateDashboard();
        showToast(`✅ ${name} added`);
    }

    function deleteMeal(id) {
        const meal = allMeals.find(m => m.id === id);
        if (!meal) return;

        allMeals = allMeals.filter(m => m.id !== id);
        saveMeals();
        updateDashboard();
        showToast(`🗑️ ${meal.name} removed`);
    }

    // ---- History ----
    function renderHistory() {
        // Get last 7 days
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            days.push(d.toISOString().slice(0, 10));
        }

        // Chart
        const dailyTotals = days.map(day => {
            const meals = getMealsForDate(day);
            return {
                date: day,
                total: meals.reduce((s, m) => s + (m.calories || 0), 0),
                mealCount: meals.length,
            };
        });

        const maxCal = Math.max(...dailyTotals.map(d => d.total), settings.calorieGoal);

        dom.chartContainer.innerHTML = dailyTotals.map(d => {
            const pct = maxCal > 0 ? (d.total / maxCal) * 100 : 0;
            const isToday = d.date === getTodayKey();
            return `
                <div class="chart-bar-wrap">
                    <div class="chart-bar-value">${d.total > 0 ? d.total : ''}</div>
                    <div class="chart-bar-track">
                        <div class="chart-bar ${isToday ? 'today' : ''}" style="height: ${pct}%"></div>
                    </div>
                    <div class="chart-bar-label ${isToday ? 'today-label' : ''}">${formatDayName(d.date)}</div>
                </div>
            `;
        }).join('');

        // History list — all dates with meals, sorted descending
        const dateSet = [...new Set(allMeals.map(m => m.date))].sort().reverse();

        if (dateSet.length === 0) {
            dom.historyEntries.innerHTML = '';
            dom.historyEntries.appendChild(dom.emptyHistory);
            dom.emptyHistory.style.display = 'block';
            return;
        }

        dom.emptyHistory.style.display = 'none';

        dom.historyEntries.innerHTML = dateSet.map(date => {
            const meals = getMealsForDate(date);
            const total = meals.reduce((s, m) => s + (m.calories || 0), 0);
            const isToday = date === getTodayKey();
            return `
                <div class="history-entry">
                    <div>
                        <div class="history-date">${isToday ? 'Today' : formatShortDate(date)}</div>
                    </div>
                    <div class="history-meta">
                        <span class="history-meals-count">${meals.length} meal${meals.length !== 1 ? 's' : ''}</span>
                        <span class="history-cals">${total.toLocaleString()} kcal</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ---- Settings ----
    function loadSettingsUI() {
        dom.inputCalorieGoal.value = settings.calorieGoal;
        dom.inputProteinGoal.value = settings.proteinGoal;
        dom.inputCarbsGoal.value = settings.carbsGoal;
        dom.inputFatGoal.value = settings.fatGoal;
    }

    function saveSettingsFromUI() {
        settings.calorieGoal = parseInt(dom.inputCalorieGoal.value) || DEFAULT_SETTINGS.calorieGoal;
        settings.proteinGoal = parseInt(dom.inputProteinGoal.value) || DEFAULT_SETTINGS.proteinGoal;
        settings.carbsGoal = parseInt(dom.inputCarbsGoal.value) || DEFAULT_SETTINGS.carbsGoal;
        settings.fatGoal = parseInt(dom.inputFatGoal.value) || DEFAULT_SETTINGS.fatGoal;
        saveSettings();
        updateDashboard();
        showView('view-dashboard');
        showToast('⚙️ Settings saved');
    }

    async function clearAllData() {
        const confirmed = await showConfirm(
            'Clear All Data?',
            'This will permanently delete all your meals and reset your settings. This cannot be undone.'
        );
        if (!confirmed) return;

        localStorage.removeItem(STORAGE_KEYS.MEALS);
        localStorage.removeItem(STORAGE_KEYS.SETTINGS);
        allMeals = [];
        settings = { ...DEFAULT_SETTINGS };
        loadSettingsUI();
        updateDashboard();
        showView('view-dashboard');
        showToast('🗑️ All data cleared');
    }

    // ---- Event Listeners ----
    function bindEvents() {
        // Navigation
        dom.btnHistory.addEventListener('click', () => {
            renderHistory();
            showView('view-history');
        });
        dom.btnSettings.addEventListener('click', () => {
            loadSettingsUI();
            showView('view-settings');
        });
        dom.btnBackHistory.addEventListener('click', () => showView('view-dashboard'));
        dom.btnBackSettings.addEventListener('click', () => showView('view-dashboard'));

        // Modal
        dom.btnAddMeal.addEventListener('click', openModal);
        dom.btnCloseModal.addEventListener('click', closeModal);
        dom.modalOverlay.addEventListener('click', (e) => {
            if (e.target === dom.modalOverlay) closeModal();
        });

        // Meal type selector
        dom.mealTypeSelector.addEventListener('click', (e) => {
            const btn = e.target.closest('.meal-type-btn');
            if (!btn) return;
            $$('.meal-type-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedMealType = btn.dataset.type;
        });

        // Form submit
        dom.modalForm.addEventListener('submit', addMeal);

        // Delete meal (delegation)
        dom.mealsList.addEventListener('click', (e) => {
            const btn = e.target.closest('.btn-delete-meal');
            if (btn) deleteMeal(btn.dataset.id);
        });

        // Settings
        dom.btnSaveSettings.addEventListener('click', saveSettingsFromUI);
        dom.btnClearData.addEventListener('click', clearAllData);

        // Keyboard: Escape to close modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && dom.modalOverlay.classList.contains('active')) {
                closeModal();
            }
        });
    }

    // ---- Init ----
    function init() {
        loadSettings();
        loadMeals();
        bindEvents();
        updateDashboard();
        loadSettingsUI();
    }

    // Run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
