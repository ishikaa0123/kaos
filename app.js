(() => {
  "use strict";

  const STORAGE_KEYS = {
    tasks: "kaos_v1_tasks",
    expenses: "kaos_v1_expenses",
    view: "kaos_v1_view",
  };

  const VALID_FOCUSES = ["Now", "Today", "Later"];
  const VALID_CATEGORIES = ["Food", "Travel", "Bills", "Misc"];
  const VALID_VIEWS = ["split", "tasks", "expenses"];
  const MOBILE_BREAKPOINT = 900;

  // --- Date & Formatting Helpers ---
  function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getRelativeDateString(offsetDays) {
    const date = new Date();
    date.setDate(date.getDate() + offsetDays);
    return getLocalDateString(date);
  }

  function formatHeaderDate() {
    return new Intl.DateTimeFormat("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date());
  }

  function formatExpenseDate(isoDate) {
    const today = getLocalDateString();
    const yesterday = getRelativeDateString(-1);
    if (isoDate === today) return "Today";
    if (isoDate === yesterday) return "Yesterday";

    const [year, month, day] = isoDate.split("-").map(Number);
    if (!year || !month || !day) return isoDate;

    const date = new Date(year, month - 1, day);
    const sameYear = year === new Date().getFullYear();
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
    }).format(date);
  }

  function formatINR(amount) {
    const isWhole = Math.abs(amount % 1) < 0.001;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  }

  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  // --- Storage Helpers ---
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or private-mode restrictions gracefully
    }
  }

  function loadTasks() {
    const raw = readStorage(STORAGE_KEYS.tasks, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item) => item && typeof item.title === "string" && item.title.trim())
      .map((item) => ({
        id: typeof item.id === "string" ? item.id : generateId(),
        title: item.title.trim(),
        focus: VALID_FOCUSES.includes(item.focus) ? item.focus : "Today",
        completed: Boolean(item.completed),
        createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now(),
      }));
  }

  function loadExpenses() {
    const raw = readStorage(STORAGE_KEYS.expenses, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item) => item && Number.isFinite(Number(item.amount)) && Number(item.amount) > 0)
      .map((item) => ({
        id: typeof item.id === "string" ? item.id : generateId(),
        amount: Math.round(Number(item.amount) * 100) / 100,
        category: VALID_CATEGORIES.includes(item.category) ? item.category : "Misc",
        note: typeof item.note === "string" ? item.note.trim() : "",
        date: typeof item.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
          ? item.date
          : getLocalDateString(),
        createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now(),
      }));
  }

  function loadPreferredView() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.view);
      return VALID_VIEWS.includes(saved) ? saved : "split";
    } catch {
      return "split";
    }
  }

  // --- Application State ---
  const state = {
    tasks: loadTasks(),
    expenses: loadExpenses(),
    preferredView: loadPreferredView(),
    taskFilter: "all",
    selectedFocus: "Now",
    selectedCategory: "Food",
    clearExpensesConfirmTimer: null,
  };

  // --- DOM Elements ---
  const els = {
    currentDateLabel: document.getElementById("current-date-label"),
    workspace: document.getElementById("workspace"),
    viewButtons: document.querySelectorAll(".view-btn"),

    // Tasks
    taskForm: document.getElementById("task-form"),
    taskInput: document.getElementById("task-input"),
    taskFocusButtons: document.querySelectorAll("#task-focus-group .pill-btn"),
    taskFilterButtons: document.querySelectorAll(".filter-btn"),
    taskList: document.getElementById("task-list"),
    tasksSummary: document.getElementById("tasks-summary"),
    tasksEmpty: document.getElementById("tasks-empty"),
    clearCompletedBtn: document.getElementById("clear-completed-btn"),
    countBadges: {
      all: document.querySelector('[data-count="all"]'),
      active: document.querySelector('[data-count="active"]'),
      completed: document.querySelector('[data-count="completed"]'),
    },

    // Expenses
    expenseForm: document.getElementById("expense-form"),
    expenseAmount: document.getElementById("expense-amount"),
    expenseDate: document.getElementById("expense-date"),
    expenseNote: document.getElementById("expense-note"),
    expenseCategoryButtons: document.querySelectorAll("#expense-category-group .pill-btn"),
    expenseList: document.getElementById("expense-list"),
    expensesEmpty: document.getElementById("expenses-empty"),
    todayTotal: document.getElementById("today-total"),
    monthTotal: document.getElementById("month-total"),
    clearExpensesBtn: document.getElementById("clear-expenses-btn"),
  };

  // --- View Switching ---
  function getEffectiveView() {
    if (window.innerWidth < MOBILE_BREAKPOINT && state.preferredView === "split") {
      return "tasks";
    }
    return state.preferredView;
  }

  function applyView(focusTarget = false) {
    const effectiveView = getEffectiveView();
    els.workspace.dataset.activeView = effectiveView;

    els.viewButtons.forEach((btn) => {
      const isMatch = btn.dataset.view === effectiveView;
      btn.setAttribute("aria-pressed", String(isMatch));
    });

    if (focusTarget) {
      if (effectiveView === "tasks") {
        els.taskInput.focus();
      } else if (effectiveView === "expenses") {
        els.expenseAmount.focus();
      }
    }
  }

  function setPreferredView(view) {
    if (!VALID_VIEWS.includes(view)) return;
    state.preferredView = view;
    try {
      localStorage.setItem(STORAGE_KEYS.view, view);
    } catch {
      // Ignore storage error
    }
    applyView(true);
  }

  // --- Pill Selection Helpers ---
  function updatePillSelection(buttons, dataKey, selectedValue) {
    buttons.forEach((btn) => {
      const isSelected = btn.dataset[dataKey] === selectedValue;
      btn.classList.toggle("is-selected", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  // --- Tasks Rendering & Logic ---
  function getFilteredTasks() {
    if (state.taskFilter === "active") {
      return state.tasks.filter((task) => !task.completed);
    }
    if (state.taskFilter === "completed") {
      return state.tasks.filter((task) => task.completed);
    }
    return state.tasks;
  }

  function renderTasks() {
    const totalCount = state.tasks.length;
    const completedCount = state.tasks.filter((t) => t.completed).length;
    const activeCount = totalCount - completedCount;

    els.tasksSummary.textContent =
      activeCount === 1 ? "1 active task" : `${activeCount} active tasks`;

    els.countBadges.all.textContent = String(totalCount);
    els.countBadges.active.textContent = String(activeCount);
    els.countBadges.completed.textContent = String(completedCount);

    els.clearCompletedBtn.hidden = completedCount === 0;

    const visibleTasks = getFilteredTasks();
    els.taskList.textContent = "";

    if (visibleTasks.length === 0) {
      els.tasksEmpty.hidden = false;
      if (totalCount === 0) {
        els.tasksEmpty.textContent = "No tasks here yet. Add one above to get moving.";
      } else if (state.taskFilter === "active") {
        els.tasksEmpty.textContent = "All caught up — no active tasks remaining.";
      } else {
        els.tasksEmpty.textContent = "No completed tasks yet.";
      }
      return;
    }

    els.tasksEmpty.hidden = true;
    const fragment = document.createDocumentFragment();

    visibleTasks.forEach((task) => {
      const li = document.createElement("li");
      li.className = `list-item${task.completed ? " is-completed" : ""}`;
      li.dataset.id = task.id;

      const label = document.createElement("label");
      label.className = "task-main";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "task-checkbox";
      checkbox.checked = task.completed;
      checkbox.setAttribute("aria-label", `Mark "${task.title}" as ${task.completed ? "active" : "completed"}`);
      checkbox.addEventListener("change", () => toggleTask(task.id));

      const titleSpan = document.createElement("span");
      titleSpan.className = "task-title";
      titleSpan.textContent = task.title;

      label.append(checkbox, titleSpan);

      const actions = document.createElement("div");
      actions.className = "task-actions";

      const focusBadge = document.createElement("button");
      focusBadge.type = "button";
      focusBadge.className = `badge badge--${task.focus.toLowerCase()}`;
      focusBadge.textContent = task.focus;
      focusBadge.title = "Click to cycle focus (Now / Today / Later)";
      focusBadge.setAttribute("aria-label", `Focus: ${task.focus}. Click to change`);
      focusBadge.addEventListener("click", () => cycleTaskFocus(task.id));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "icon-btn";
      deleteBtn.textContent = "×";
      deleteBtn.title = "Delete task";
      deleteBtn.setAttribute("aria-label", `Delete task "${task.title}"`);
      deleteBtn.addEventListener("click", () => deleteTask(task.id));

      actions.append(focusBadge, deleteBtn);
      li.append(label, actions);
      fragment.appendChild(li);
    });

    els.taskList.appendChild(fragment);
  }

  function saveAndRenderTasks() {
    writeStorage(STORAGE_KEYS.tasks, state.tasks);
    renderTasks();
  }

  function addTask(title) {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    state.tasks.unshift({
      id: generateId(),
      title: cleanTitle,
      focus: state.selectedFocus,
      completed: false,
      createdAt: Date.now(),
    });

    if (state.taskFilter === "completed") {
      setTaskFilter("all");
    }
    saveAndRenderTasks();
  }

  function toggleTask(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    task.completed = !task.completed;
    saveAndRenderTasks();
  }

  function cycleTaskFocus(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    const currentIndex = VALID_FOCUSES.indexOf(task.focus);
    task.focus = VALID_FOCUSES[(currentIndex + 1) % VALID_FOCUSES.length];
    saveAndRenderTasks();
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter((item) => item.id !== id);
    saveAndRenderTasks();
  }

  function clearCompletedTasks() {
    state.tasks = state.tasks.filter((item) => !item.completed);
    saveAndRenderTasks();
  }

  function setTaskFilter(filter) {
    state.taskFilter = filter;
    els.taskFilterButtons.forEach((btn) => {
      const active = btn.dataset.filter === filter;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    renderTasks();
  }

  // --- Expenses Rendering & Logic ---
  function resetClearExpensesConfirmation() {
    if (state.clearExpensesConfirmTimer) {
      clearTimeout(state.clearExpensesConfirmTimer);
      state.clearExpensesConfirmTimer = null;
    }
    els.clearExpensesBtn.classList.remove("is-confirming");
    els.clearExpensesBtn.textContent = "Clear all";
  }

  function renderExpenses() {
    const today = getLocalDateString();
    const currentMonth = today.slice(0, 7);

    let todaySum = 0;
    let monthSum = 0;

    state.expenses.forEach((entry) => {
      if (entry.date === today) {
        todaySum += entry.amount;
      }
      if (entry.date.slice(0, 7) === currentMonth) {
        monthSum += entry.amount;
      }
    });

    els.todayTotal.textContent = formatINR(todaySum);
    els.monthTotal.textContent = formatINR(monthSum);
    els.clearExpensesBtn.hidden = state.expenses.length === 0;

    if (state.expenses.length === 0) {
      resetClearExpensesConfirmation();
    }

    const sortedExpenses = [...state.expenses].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt - a.createdAt;
    });

    els.expenseList.textContent = "";

    if (sortedExpenses.length === 0) {
      els.expensesEmpty.hidden = false;
      return;
    }

    els.expensesEmpty.hidden = true;
    const fragment = document.createDocumentFragment();

    sortedExpenses.forEach((entry) => {
      const li = document.createElement("li");
      li.className = "list-item";
      li.dataset.id = entry.id;

      const main = document.createElement("div");
      main.className = "expense-main";

      const noteEl = document.createElement("span");
      noteEl.className = "expense-note";
      noteEl.textContent = entry.note || entry.category;

      const meta = document.createElement("div");
      meta.className = "expense-meta";

      const catBadge = document.createElement("span");
      catBadge.className = `badge badge--${entry.category.toLowerCase()}`;
      catBadge.textContent = entry.category;

      const dateEl = document.createElement("span");
      dateEl.className = "expense-date";
      dateEl.textContent = formatExpenseDate(entry.date);

      meta.append(catBadge, dateEl);
      main.append(noteEl, meta);

      const actions = document.createElement("div");
      actions.className = "expense-actions";

      const amountEl = document.createElement("span");
      amountEl.className = "expense-amount";
      amountEl.textContent = formatINR(entry.amount);

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "icon-btn";
      deleteBtn.textContent = "×";
      deleteBtn.title = "Delete expense";
      deleteBtn.setAttribute(
        "aria-label",
        `Delete ${formatINR(entry.amount)} expense${entry.note ? ` for ${entry.note}` : ""}`
      );
      deleteBtn.addEventListener("click", () => deleteExpense(entry.id));

      actions.append(amountEl, deleteBtn);
      li.append(main, actions);
      fragment.appendChild(li);
    });

    els.expenseList.appendChild(fragment);
  }

  function saveAndRenderExpenses() {
    writeStorage(STORAGE_KEYS.expenses, state.expenses);
    renderExpenses();
  }

  function addExpense(amountValue, category, note, date) {
    const parsed = Math.round(Number(amountValue) * 100) / 100;
    if (!Number.isFinite(parsed) || parsed <= 0) return false;

    state.expenses.unshift({
      id: generateId(),
      amount: parsed,
      category: VALID_CATEGORIES.includes(category) ? category : "Misc",
      note: note.trim(),
      date: date || getLocalDateString(),
      createdAt: Date.now(),
    });

    saveAndRenderExpenses();
    return true;
  }

  function deleteExpense(id) {
    state.expenses = state.expenses.filter((item) => item.id !== id);
    saveAndRenderExpenses();
  }

  function handleClearExpensesClick() {
    if (!els.clearExpensesBtn.classList.contains("is-confirming")) {
      els.clearExpensesBtn.classList.add("is-confirming");
      els.clearExpensesBtn.textContent = "Confirm clear?";
      state.clearExpensesConfirmTimer = setTimeout(resetClearExpensesConfirmation, 3500);
      return;
    }

    state.expenses = [];
    resetClearExpensesConfirmation();
    saveAndRenderExpenses();
  }

  // --- Event Listeners ---
  function bindEvents() {
    els.viewButtons.forEach((btn) => {
      btn.addEventListener("click", () => setPreferredView(btn.dataset.view));
    });

    window.addEventListener("resize", () => applyView(false));

    // Task events
    els.taskFocusButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedFocus = btn.dataset.focus;
        updatePillSelection(els.taskFocusButtons, "focus", state.selectedFocus);
        els.taskInput.focus();
      });
    });

    els.taskForm.addEventListener("submit", (event) => {
      event.preventDefault();
      addTask(els.taskInput.value);
      els.taskInput.value = "";
      els.taskInput.focus();
    });

    els.taskFilterButtons.forEach((btn) => {
      btn.addEventListener("click", () => setTaskFilter(btn.dataset.filter));
    });

    els.clearCompletedBtn.addEventListener("click", clearCompletedTasks);

    // Expense events
    els.expenseCategoryButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedCategory = btn.dataset.category;
        updatePillSelection(els.expenseCategoryButtons, "category", state.selectedCategory);
      });
    });

    els.expenseForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const added = addExpense(
        els.expenseAmount.value,
        state.selectedCategory,
        els.expenseNote.value,
        els.expenseDate.value
      );
      if (added) {
        els.expenseAmount.value = "";
        els.expenseNote.value = "";
        els.expenseAmount.focus();
      }
    });

    els.clearExpensesBtn.addEventListener("click", handleClearExpensesClick);
  }

  // --- Initialization ---
  function init() {
    els.currentDateLabel.textContent = formatHeaderDate();
    els.expenseDate.value = getLocalDateString();

    bindEvents();
    applyView(false);
    renderTasks();
    renderExpenses();
  }

  init();
})();
