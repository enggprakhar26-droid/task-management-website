// ============================================================
// 1. CONSTANTS & DOM REFERENCES
// ============================================================

// Keys used to store data permanently in browser localStorage
const TASKS_STORAGE_KEY = "btech_tasks_v1";
const THEME_STORAGE_KEY = "btech_theme_v1";

// Fixed lists of B.Tech categories and priorities (reused during inline editing)
const CATEGORIES = ["Assignments", "Lab Work", "Exams", "Coding Practice", "Personal"];
const PRIORITIES = ["High", "Medium", "Low"];

// Grab all required HTML elements once at startup
const themeToggle = document.getElementById("themeToggle");
const taskForm = document.getElementById("taskForm");
const taskTitleInput = document.getElementById("taskTitle");
const taskCategoryInput = document.getElementById("taskCategory");
const taskPriorityInput = document.getElementById("taskPriority");
const taskDueDateInput = document.getElementById("taskDueDate");

const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const filterButtons = document.querySelectorAll(".filter-btn");
const clearCompletedBtn = document.getElementById("clearCompletedBtn");

const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");

const totalCountEl = document.getElementById("totalCount");
const pendingCountEl = document.getElementById("pendingCount");
const completedCountEl = document.getElementById("completedCount");
const overdueCountEl = document.getElementById("overdueCount");

// Application state stored in memory
let tasks = loadTasks();
let activeStatusFilter = "all";
let editingTaskId = null; // Holds the ID of the task currently open for inline editing

// Start the app: apply saved Light/Dark theme and render the task list
initTheme();
renderApp();

// ============================================================
// 2. THEME HANDLING (LIGHT / DARK MODE)
// ============================================================

// Reads saved theme from localStorage (defaults to "light")
function initTheme() {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "light";
    applyTheme(savedTheme);
}

// Sets or removes data-theme="dark" on <html> so CSS variables switch automatically
function applyTheme(theme) {
    if (theme === "dark") {
        document.documentElement.setAttribute("data-theme", "dark");
        themeToggle.textContent = "Light Mode";
    } else {
        document.documentElement.removeAttribute("data-theme");
        themeToggle.textContent = "Dark Mode";
    }
}

// Toggles between Light and Dark mode and saves the choice
themeToggle.addEventListener("click", function () {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const nextTheme = isDark ? "light" : "dark";
    applyTheme(nextTheme);
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
});

// ============================================================
// 3. LOCALSTORAGE HELPERS
// ============================================================

// Loads tasks array from localStorage (converts JSON string back into an array)
function loadTasks() {
    try {
        const savedData = localStorage.getItem(TASKS_STORAGE_KEY);
        return savedData ? JSON.parse(savedData) : [];
    } catch (error) {
        return [];
    }
}

// Saves the current tasks array to localStorage as a JSON string
function saveTasks() {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
}

// ============================================================
// 4. DATE & OVERDUE CHECK
// ============================================================

// Returns today's local date in "YYYY-MM-DD" format to match <input type="date">
function getTodayDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

// A task is overdue only if it is NOT completed and its due date is before today
function isTaskOverdue(task) {
    if (task.completed || !task.dueDate) {
        return false;
    }
    return task.dueDate < getTodayDateString();
}

// ============================================================
// 5. CRUD OPERATIONS (CREATE, READ, UPDATE, DELETE)
// ============================================================

// CREATE: Add a new task when the form is submitted
taskForm.addEventListener("submit", function (event) {
    event.preventDefault(); // Prevent the browser from reloading the page

    const title = taskTitleInput.value.trim();
    if (!title) {
        alert("Please enter a task title.");
        return;
    }

    // Build a task object with a unique timestamp ID
    const newTask = {
        id: Date.now(),
        title: title,
        category: taskCategoryInput.value,
        priority: taskPriorityInput.value,
        dueDate: taskDueDateInput.value,
        completed: false
    };

    tasks.unshift(newTask); // Add newest task at the top of the list
    saveTasks();
    taskForm.reset();
    taskPriorityInput.value = "Medium"; // Restore default priority after reset
    renderApp();
});

// UPDATE (Complete/Pending): Flip the completed status of a task by ID
function toggleTaskComplete(taskId) {
    const task = tasks.find(function (item) {
        return item.id === taskId;
    });

    if (task) {
        task.completed = !task.completed;
        saveTasks();
        renderApp();
    }
}

// UPDATE (Inline Edit): Save edited title, category, priority, and due date
function saveEditedTask(taskId, updatedFields) {
    const trimmedTitle = updatedFields.title.trim();
    if (!trimmedTitle) {
        alert("Task title cannot be empty.");
        return;
    }

    const task = tasks.find(function (item) {
        return item.id === taskId;
    });

    if (task) {
        task.title = trimmedTitle;
        task.category = updatedFields.category;
        task.priority = updatedFields.priority;
        task.dueDate = updatedFields.dueDate;
    }

    editingTaskId = null; // Exit edit mode
    saveTasks();
    renderApp();
}

// DELETE (Single Task): Remove one task by keeping all tasks with a different ID
function deleteTask(taskId) {
    tasks = tasks.filter(function (task) {
        return task.id !== taskId;
    });

    if (editingTaskId === taskId) {
        editingTaskId = null;
    }

    saveTasks();
    renderApp();
}

// DELETE (Bulk): Remove all tasks that are marked completed
clearCompletedBtn.addEventListener("click", function () {
    tasks = tasks.filter(function (task) {
        return !task.completed;
    });
    saveTasks();
    renderApp();
});

// ============================================================
// 6. SEARCH & FILTERING
// ============================================================

// Re-render whenever the user types in search or changes category
searchInput.addEventListener("input", renderApp);
categoryFilter.addEventListener("change", renderApp);

// Switch active status button ("All", "Pending", "Completed") on click
filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
        activeStatusFilter = button.getAttribute("data-status");

        filterButtons.forEach(function (btn) {
            btn.classList.remove("active");
        });
        button.classList.add("active");

        renderApp();
    });
});

// Returns only tasks matching status filter, category dropdown, and search text
function getFilteredTasks() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedCategory = categoryFilter.value;

    return tasks.filter(function (task) {
        const matchesStatus =
            activeStatusFilter === "all" ||
            (activeStatusFilter === "pending" && !task.completed) ||
            (activeStatusFilter === "completed" && task.completed);

        const matchesCategory =
            selectedCategory === "All" || task.category === selectedCategory;

        const matchesSearch = task.title.toLowerCase().includes(query);

        return matchesStatus && matchesCategory && matchesSearch;
    });
}

// ============================================================
// 7. DOM RENDERING (STATS CARDS, TASK LIST & INLINE EDIT FORM)
// ============================================================

// Updates both the stats counters and the visible task list
function renderApp() {
    updateStats();
    renderTaskList();
}

// Calculates Total, Pending, Completed, and Overdue counts from all tasks
function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter(function (t) { return t.completed; }).length;
    const pending = total - completed;
    const overdue = tasks.filter(isTaskOverdue).length;

    totalCountEl.textContent = total;
    pendingCountEl.textContent = pending;
    completedCountEl.textContent = completed;
    overdueCountEl.textContent = overdue;
}

// Clears and rebuilds the <ul> task list based on active filters
function renderTaskList() {
    const visibleTasks = getFilteredTasks();
    taskList.innerHTML = "";

    if (visibleTasks.length === 0) {
        emptyState.classList.add("visible");
        return;
    }

    emptyState.classList.remove("visible");

    visibleTasks.forEach(function (task) {
        taskList.appendChild(createTaskElement(task));
    });
}

// Builds a single <li> element (either normal view or inline edit form)
function createTaskElement(task) {
    const overdue = isTaskOverdue(task);
    const li = document.createElement("li");
    li.className = "task-item";

    if (task.completed) {
        li.classList.add("completed");
    }
    if (overdue) {
        li.classList.add("overdue-item");
    }

    // If this task is being edited, render the inline edit form instead
    if (editingTaskId === task.id) {
        li.appendChild(createInlineEditForm(task));
        return li;
    }

    // Left section: checkbox + task title + metadata badges
    const leftDiv = document.createElement("div");
    leftDiv.className = "task-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", "Mark task completed");
    checkbox.addEventListener("change", function () {
        toggleTaskComplete(task.id);
    });

    const contentDiv = document.createElement("div");
    contentDiv.className = "task-content";

    // Use textContent (not innerHTML) to safely display user-entered text
    const titleSpan = document.createElement("span");
    titleSpan.className = "task-title";
    titleSpan.textContent = task.title;

    const metaDiv = document.createElement("div");
    metaDiv.className = "task-meta";
    metaDiv.appendChild(createBadge(task.category, "badge-category"));
    metaDiv.appendChild(createBadge(task.priority, "badge-" + task.priority.toLowerCase()));

    if (task.dueDate) {
        const dateSpan = document.createElement("span");
        dateSpan.className = "due-date-text";
        dateSpan.textContent = "Due: " + task.dueDate;
        metaDiv.appendChild(dateSpan);
    }

    if (overdue) {
        metaDiv.appendChild(createBadge("Overdue", "badge-overdue"));
    }

    contentDiv.appendChild(titleSpan);
    contentDiv.appendChild(metaDiv);
    leftDiv.appendChild(checkbox);
    leftDiv.appendChild(contentDiv);

    // Right section: Edit and Delete action buttons
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "task-actions";

    actionsDiv.appendChild(createButton("Edit", "btn btn-secondary btn-sm", function () {
        editingTaskId = task.id;
        renderTaskList();
    }));

    actionsDiv.appendChild(createButton("Delete", "btn btn-danger btn-sm", function () {
        deleteTask(task.id);
    }));

    li.appendChild(leftDiv);
    li.appendChild(actionsDiv);
    return li;
}

// Creates a colored badge <span> for category, priority, or overdue status
function createBadge(text, modifierClass) {
    const badge = document.createElement("span");
    badge.className = "badge " + modifierClass;
    badge.textContent = text;
    return badge;
}

// Reusable helper to create a button with text, CSS classes, and click handler
function createButton(text, className, onClick, type) {
    const button = document.createElement("button");
    button.type = type || "button";
    button.className = className;
    button.textContent = text;
    if (onClick) {
        button.addEventListener("click", onClick);
    }
    return button;
}

// Builds a <select> dropdown for category or priority inside inline edit mode
function createSelectElement(optionsList, selectedValue) {
    const select = document.createElement("select");
    optionsList.forEach(function (item) {
        const option = document.createElement("option");
        option.value = item;
        option.textContent = item;
        if (item === selectedValue) {
            option.selected = true;
        }
        select.appendChild(option);
    });
    return select;
}

// Builds the inline edit form shown inside an <li> when Edit is clicked
function createInlineEditForm(task) {
    const form = document.createElement("form");
    form.className = "edit-form";

    const titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.className = "edit-title-input";
    titleInput.value = task.title;
    titleInput.required = true;

    const categorySelect = createSelectElement(CATEGORIES, task.category);
    const prioritySelect = createSelectElement(PRIORITIES, task.priority);

    const dueDateInput = document.createElement("input");
    dueDateInput.type = "date";
    dueDateInput.value = task.dueDate || "";

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "edit-actions";

    actionsDiv.appendChild(createButton("Save", "btn btn-primary btn-sm", null, "submit"));
    actionsDiv.appendChild(createButton("Cancel", "btn btn-secondary btn-sm", function () {
        editingTaskId = null;
        renderTaskList();
    }));

    form.appendChild(titleInput);
    form.appendChild(categorySelect);
    form.appendChild(prioritySelect);
    form.appendChild(dueDateInput);
    form.appendChild(actionsDiv);

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        saveEditedTask(task.id, {
            title: titleInput.value,
            category: categorySelect.value,
            priority: prioritySelect.value,
            dueDate: dueDateInput.value
        });
    });

    return form;
}
