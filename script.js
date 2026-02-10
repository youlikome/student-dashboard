// ---------- Utilities ----------
const $ = (id) => document.getElementById(id);
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const load = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; }
  catch { return fallback; }
};
const uid = () => Math.random().toString(16).slice(2) + Date.now().toString(16);

// ---------- Header date ----------
const now = new Date();
$("todayLine").textContent = now.toLocaleString(undefined, {
  weekday: "long", year: "numeric", month: "long", day: "numeric"
});

// ---------- Reset ----------
$("resetBtn").addEventListener("click", () => {
  if (!confirm("Reset all saved dashboard data?")) return;
  localStorage.clear();
  location.reload();
});

// ---------- Timetable ----------
let timetable = load("timetable", []);
const classDialog = $("classDialog");

function renderTimetable(){
  const body = $("timetableBody");
  body.innerHTML = "";
  const order = {Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6, Sun:7};
  timetable
    .slice()
    .sort((a,b) => (order[a.day]-order[b.day]) || a.time.localeCompare(b.time))
    .forEach(row => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${row.day}</td>
        <td>${row.time}</td>
        <td>${escapeHtml(row.module)}</td>
        <td>${escapeHtml(row.room || "")}</td>
        <td><button class="iconbtn" title="Delete" data-del="${row.id}">🗑️</button></td>
      `;
      body.appendChild(tr);
    });

  body.querySelectorAll("[data-del]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      timetable = timetable.filter(x => x.id !== btn.dataset.del);
      save("timetable", timetable);
      renderTimetable();
    });
  });
}

$("addClassBtn").addEventListener("click", () => {
  $("cDay").value = "Mon";
  $("cTime").value = "";
  $("cModule").value = "";
  $("cRoom").value = "";
  classDialog.showModal();
});

$("classForm").addEventListener("submit", (e) => {
  e.preventDefault();
  timetable.push({
    id: uid(),
    day: $("cDay").value,
    time: $("cTime").value.trim(),
    module: $("cModule").value.trim(),
    room: $("cRoom").value.trim()
  });
  save("timetable", timetable);
  classDialog.close();
  renderTimetable();
});

renderTimetable();

// ---------- To-do ----------
let todos = load("todos", []);
let todoFilter = "All";

function renderTodos(){
  const list = $("todoList");
  list.innerHTML = "";

  const filtered = todos.filter(t => {
    if (todoFilter === "All") return true;
    if (todoFilter === "Done") return t.done;
    return t.tag === todoFilter && !t.done;
  });

  filtered.forEach(t => {
    const li = document.createElement("li");
    li.className = "item";
    li.innerHTML = `
      <div class="left">
        <input type="checkbox" ${t.done ? "checked" : ""} data-check="${t.id}" />
        <div class="${t.done ? "done" : ""}">${escapeHtml(t.text)}</div>
        <span class="tag">${t.tag}</span>
      </div>
      <button class="iconbtn" title="Delete" data-del="${t.id}">🗑️</button>
    `;
    list.appendChild(li);
  });

  list.querySelectorAll("[data-check]").forEach(cb=>{
    cb.addEventListener("change", ()=>{
      const id = cb.dataset.check;
      todos = todos.map(t => t.id === id ? {...t, done: cb.checked} : t);
      save("todos", todos);
      renderTodos();
    });
  });

  list.querySelectorAll("[data-del]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      todos = todos.filter(t => t.id !== btn.dataset.del);
      save("todos", todos);
      renderTodos();
    });
  });
}

$("todoForm").addEventListener("submit", (e)=>{
  e.preventDefault();
  const text = $("todoInput").value.trim();
  const tag = $("todoTag").value;
  if (!text) return;
  todos.unshift({ id: uid(), text, tag, doneേഴ്false: false }); // typo-proof line removed below
});

// Fix: add todo correctly
$("todoForm").addEventListener("submit", (e)=>{
  e.preventDefault();
  const text = $("todoInput").value.trim();
  const tag = $("todoTag").value;
  if (!text) return;
  todos.unshift({ id: uid(), text, tag, done: false });
  save("todos", todos);
  $("todoInput").value = "";
  renderTodos();
});

document.querySelectorAll(".filters .chip").forEach(btn=>{
  btn.addEventListener("click", ()=>{
    document.querySelectorAll(".filters .chip").forEach(b=>b.classList.remove("active"));
    btn.classList.add("active");
    todoFilter = btn.dataset.filter;
    renderTodos();
  });
});

renderTodos();

// ---------- Pomodoro ----------
let pomo = load("pomo", {
  mode: "focus", // focus | break
  secondsLeft: 25 * 60,
  running: false,
  focusMin: 25,
  breakMin: 5
});

let timer = null;

function formatTime(s){
  const m = Math.floor(s/60);
  const r = s % 60;
  return `${String(m).padStart(2,"0")}:${String(r).padStart(2,"0")}`;
}

function setPomoUI(){
  $("focusMin").value = pomo.focusMin;
  $("breakMin").value = pomo.breakMin;
  $("pomoTime").textContent = formatTime(pomo.secondsLeft);
  $("pomoLabel").textContent = pomo.mode === "focus" ? "Focus" : "Break";
  $("pomoStart").textContent = pomo.running ? "Running..." : "Start";
  $("pomoStart").disabled = pomo.running;
}

function switchMode(){
  if (pomo.mode === "focus") {
    pomo.mode = "break";
    pomo.secondsLeft = pomo.breakMin * 60;
  } else {
    pomo.mode = "focus";
    pomo.secondsLeft = pomo.focusMin * 60;
  }
}

function tick(){
  if (!pomo.running) return;
  pomo.secondsLeft -= 1;
  if (pomo.secondsLeft <= 0) {
    // simple beep
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "square"; o.frequency.value = 520;
      g.gain.value = 0.06;
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.12);
      setTimeout(()=>ctx.close(), 200);
    } catch (_) {}

    switchMode();
  }
  save("pomo", pomo);
  setPomoUI();
}

$("focusMin").addEventListener("change", ()=>{
  pomo.focusMin = clampNum($("focusMin").value, 10, 90);
  if (pomo.mode === "focus" && !pomo.running) pomo.secondsLeft = pomo.focusMin * 60;
  save("pomo", pomo);
  setPomoUI();
});

$("breakMin").addEventListener("change", ()=>{
  pomo.breakMin = clampNum($("breakMin").value, 3, 30);
  if (pomo.mode === "break" && !pomo.running) pomo.secondsLeft = pomo.breakMin * 60;
  save("pomo", pomo);
  setPomoUI();
});

$("pomoStart").addEventListener("click", ()=>{
  pomo.running = true;
  save("pomo", pomo);
  setPomoUI();
  if (!timer) timer = setInterval(tick, 1000);
});

$("pomoPause").addEventListener("click", ()=>{
  pomo.running = false;
  save("pomo", pomo);
  setPomoUI();
});

$("pomoReset").addEventListener("click", ()=>{
  pomo.running = false;
  pomo.mode = "focus";
  pomo.secondsLeft = pomo.focusMin * 60;
  save("pomo", pomo);
  setPomoUI();
});

setPomoUI();
timer = setInterval(tick, 1000);

// ---------- Gym tracker ----------
let gymLogs = load("gymLogs", []);

function renderGym(){
  const list = $("gymList");
  list.innerHTML = "";
  gymLogs.slice().forEach(log=>{
    const li = document.createElement("li");
    li.className = "item";
    li.innerHTML = `
      <div class="left">
        <div><strong>${log.type}</strong> <span class="muted small">(${log.date})</span></div>
        <div class="muted small">${escapeHtml(log.note || "")}</div>
      </div>
      <button class="iconbtn" title="Delete" data-del="${log.id}">🗑️</button>
    `;
    list.appendChild(li);
  });

  list.querySelectorAll("[data-del]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      gymLogs = gymLogs.filter(x => x.id !== btn.dataset.del);
      save("gymLogs", gymLogs);
      renderGym();
    });
  });
}

$("gymForm").addEventListener("submit", (e)=>{
  e.preventDefault();
  gymLogs.unshift({
    id: uid(),
    type: $("gymDay").value,
    note: $("gymNote").value.trim(),
    date: new Date().toLocaleDateString()
  });
  save("gymLogs", gymLogs);
  $("gymNote").value = "";
  renderGym();
});

renderGym();

// ---------- GPA ----------
let courses = load("courses", [
  // starter rows you can delete
  { id: uid(), name: "Example Course", credits: 3, grade: "B" }
]);

const gradePoints = (g) => ({A:4, B:3, C:2, D:1, F:0}[g] ?? 0);

function calcGPA(){
  let totalCredits = 0;
  let totalPoints = 0;
  for (const c of courses){
    const cr = Number(c.credits) || 0;
    totalCredits += cr;
    totalPoints += cr * gradePoints(c.grade);
  }
  return totalCredits ? (totalPoints / totalCredits) : 0;
}

function renderGPA(){
  const body = $("gpaBody");
  body.innerHTML = "";
  courses.forEach(c=>{
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input data-name="${c.id}" value="${escapeAttr(c.name)}" placeholder="Course name"/></td>
      <td><input data-credits="${c.id}" type="number" min="1" max="30" value="${c.credits}"/></td>
      <td>
        <select data-grade="${c.id}">
          ${["A","B","C","D","F"].map(g => `<option ${c.grade===g?"selected":""}>${g}</option>`).join("")}
        </select>
      </td>
      <td><button class="iconbtn" title="Delete" data-del="${c.id}">🗑️</button></td>
    `;
    body.appendChild(tr);
  });

  body.querySelectorAll("[data-name]").forEach(inp=>{
    inp.addEventListener("input", ()=>{
      const id = inp.dataset.name;
      courses = courses.map(c => c.id===id ? {...c, name: inp.value} : c);
      save("courses", courses);
    });
  });
  body.querySelectorAll("[data-credits]").forEach(inp=>{
    inp.addEventListener("input", ()=>{
      const id = inp.dataset.credits;
      courses = courses.map(c => c.id===id ? {...c, credits: clampNum(inp.value,1,30)} : c);
      save("courses", courses);
      $("gpaValue").textContent = calcGPA().toFixed(2);
    });
  });
  body.querySelectorAll("[data-grade]").forEach(sel=>{
    sel.addEventListener("change", ()=>{
      const id = sel.dataset.grade;
      courses = courses.map(c => c.id===id ? {...c, grade: sel.value} : c);
      save("courses", courses);
      $("gpaValue").textContent = calcGPA().toFixed(2);
    });
  });
  body.querySelectorAll("[data-del]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      courses = courses.filter(x => x.id !== btn.dataset.del);
      save("courses", courses);
      renderGPA();
      $("gpaValue").textContent = calcGPA().toFixed(2);
    });
  });

  $("gpaValue").textContent = calcGPA().toFixed(2);
}

$("addCourseBtn").addEventListener("click", ()=>{
  courses.push({ id: uid(), name: "", credits: 3, grade: "B" });
  save("courses", courses);
  renderGPA();
});

renderGPA();

// ---------- Helpers ----------
function clampNum(v, min, max){
  const n = Number(v);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}
function escapeHtml(str){
  return String(str).replaceAll("&","&amp;")
    .replaceAll("<","&lt;").replaceAll(">","&gt;")
    .replaceAll('"',"&quot;").replaceAll("'","&#039;");
}
function escapeAttr(str){
  return escapeHtml(str).replaceAll("\n"," ");
}
