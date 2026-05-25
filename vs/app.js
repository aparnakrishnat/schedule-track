const STORAGE_KEY = "routine-progress-tracker";
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const today = new Date();
const todayKey = toDateKey(today);

const elements = {
  activeCount: document.getElementById("activeCount"),
  completeCount: document.getElementById("completeCount"),
  dayGrid: document.getElementById("dayGrid"),
  emptyState: document.getElementById("emptyState"),
  form: document.getElementById("routineForm"),
  list: document.getElementById("routineList"),
  name: document.getElementById("routineName"),
  nextRoutine: document.getElementById("nextRoutine"),
  percent: document.getElementById("progressPercent"),
  progressFill: document.getElementById("progressFill"),
  resetDay: document.getElementById("resetDay"),
  routineGoal: document.getElementById("routineGoal"),
  routineTime: document.getElementById("routineTime"),
  streakCount: document.getElementById("streakCount"),
  template: document.getElementById("routineTemplate"),
  todayLabel: document.getElementById("todayLabel"),
};

let state = loadState();

elements.todayLabel.textContent = today.toLocaleDateString(undefined, {
  weekday: "long",
  month: "short",
  day: "numeric",
});

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();

  const days = [...elements.dayGrid.querySelectorAll("input:checked")].map((input) =>
    Number(input.value)
  );

  if (days.length === 0) {
    return;
  }

  state.routines.push({
    id: crypto.randomUUID(),
    name: elements.name.value.trim(),
    time: elements.routineTime.value,
    goal: Number(elements.routineGoal.value),
    days,
    createdAt: Date.now(),
  });

  elements.form.reset();
  elements.routineGoal.value = 1;
  restoreDefaultDays();
  saveAndRender();
});

elements.resetDay.addEventListener("click", () => {
  delete state.progress[todayKey];
  saveAndRender();
});

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  return {
    routines: [
      {
        id: crypto.randomUUID(),
        name: "Plan the day",
        time: "08:30",
        goal: 1,
        days: [1, 2, 3, 4, 5],
        createdAt: Date.now(),
      },
      {
        id: crypto.randomUUID(),
        name: "Focused work block",
        time: "10:00",
        goal: 2,
        days: [1, 2, 3, 4, 5],
        createdAt: Date.now(),
      },
      {
        id: crypto.randomUUID(),
        name: "Evening review",
        time: "20:00",
        goal: 1,
        days: [0, 1, 2, 3, 4, 5, 6],
        createdAt: Date.now(),
      },
    ],
    progress: {},
  };
}

function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function render() {
  const todaysRoutines = getTodaysRoutines();
  const progress = state.progress[todayKey] || {};
  const completed = todaysRoutines.filter((routine) => getRoutineCount(routine.id) >= routine.goal);
  const percent = todaysRoutines.length
    ? Math.round((completed.length / todaysRoutines.length) * 100)
    : 0;

  elements.list.innerHTML = "";
  elements.emptyState.classList.toggle("visible", todaysRoutines.length === 0);
  elements.completeCount.textContent = `${completed.length}/${todaysRoutines.length}`;
  elements.percent.textContent = `${percent}%`;
  elements.progressFill.style.width = `${percent}%`;
  elements.activeCount.textContent = todaysRoutines.length;
  elements.streakCount.textContent = calculateStreak();
  elements.nextRoutine.textContent = getNextRoutineName(todaysRoutines);

  todaysRoutines.forEach((routine) => {
    const count = progress[routine.id] || 0;
    const card = elements.template.content.firstElementChild.cloneNode(true);
    const isDone = count >= routine.goal;

    card.classList.toggle("done", isDone);
    card.querySelector("h3").textContent = routine.name;
    card.querySelector("time").textContent = formatTime(routine.time);
    card.querySelector(".routine-meter span").style.width = `${Math.min(
      (count / routine.goal) * 100,
      100
    )}%`;
    card.querySelector(".routine-meta").textContent = `${count}/${routine.goal} complete · ${formatDays(
      routine.days
    )}`;

    card.querySelector(".check-button").addEventListener("click", () => {
      state.progress[todayKey] = state.progress[todayKey] || {};
      const current = state.progress[todayKey][routine.id] || 0;
      state.progress[todayKey][routine.id] = current >= routine.goal ? 0 : current + 1;
      saveAndRender();
    });

    card.querySelector(".delete-button").addEventListener("click", () => {
      state.routines = state.routines.filter((item) => item.id !== routine.id);
      Object.values(state.progress).forEach((day) => {
        delete day[routine.id];
      });
      saveAndRender();
    });

    elements.list.appendChild(card);
  });
}

function getTodaysRoutines() {
  const day = today.getDay();
  return [...state.routines]
    .filter((routine) => routine.days.includes(day))
    .sort((a, b) => a.time.localeCompare(b.time));
}

function getRoutineCount(id) {
  return (state.progress[todayKey] && state.progress[todayKey][id]) || 0;
}

function getNextRoutineName(routines) {
  const nowTime = today.toTimeString().slice(0, 5);
  const next = routines.find((routine) => routine.time >= nowTime);
  return next ? formatTime(next.time) : "--";
}

function calculateStreak() {
  let streak = 0;
  const cursor = new Date(today);

  for (let index = 0; index < 60; index += 1) {
    const key = toDateKey(cursor);
    const day = cursor.getDay();
    const dayRoutines = state.routines.filter((routine) => routine.days.includes(day));
    const dayProgress = state.progress[key] || {};
    const complete =
      dayRoutines.length > 0 &&
      dayRoutines.every((routine) => (dayProgress[routine.id] || 0) >= routine.goal);

    if (!complete) {
      break;
    }

    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function restoreDefaultDays() {
  elements.dayGrid.querySelectorAll("input").forEach((input) => {
    input.checked = ["1", "2", "3", "4", "5"].includes(input.value);
  });
}

function formatTime(time) {
  const [hours, minutes] = time.split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes));
  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDays(days) {
  if (days.length === 7) {
    return "Every day";
  }

  return days.map((day) => DAY_NAMES[day]).join(", ");
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

render();
