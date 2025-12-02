const USER_PASSWORD = "0000";
const ADMIN_NAME = "LUIS ALBERTO";
const ADMIN_PASSWORD = "2019";
const CLEAR_INTERVAL_HOURS = 24;

const loginView = document.getElementById("login-view");
const attendanceView = document.getElementById("attendance-view");
const adminView = document.getElementById("admin-view");

const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const loginBtn = document.getElementById("login-btn");
const loginError = document.getElementById("login-error");

const nameField = document.getElementById("att-name");
const typeField = document.getElementById("att-type");
const timeField = document.getElementById("att-time");
const locationField = document.getElementById("att-location");
const statusBadge = document.getElementById("status-badge");
const logoutBtn = document.getElementById("logout-btn");

const entradaBtn = document.getElementById("entrada-btn");
const salidaBtn = document.getElementById("salida-btn");

const adminTableBody = document.getElementById("admin-table-body");
const adminEmpty = document.getElementById("admin-empty");
const adminTableWrapper = document.getElementById("admin-table-wrapper");
const adminLogoutBtn = document.getElementById("admin-logout-btn");
const clearHistoryBtn = document.getElementById("clear-history-btn");
const clearInfo = document.getElementById("clear-info");

let currentUser = null;

function showView(view) {
  if (view === "login") {
    loginView.classList.add("active");
    attendanceView.classList.remove("active");
    adminView.classList.remove("active");
  } else if (view === "attendance") {
    attendanceView.classList.add("active");
    loginView.classList.remove("active");
    adminView.classList.remove("active");
  } else if (view === "admin") {
    adminView.classList.add("active");
    loginView.classList.remove("active");
    attendanceView.classList.remove("active");
  }
}

function formatTime(date) {
  const d = date;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const seconds = String(d.getSeconds()).padStart(2, "0");
  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

function renderAdminTable() {
  const history = JSON.parse(localStorage.getItem("asistencia_historial") || "[]");

  adminTableBody.innerHTML = "";

  if (!history.length) {
    adminEmpty.style.display = "block";
    adminTableWrapper.style.display = "none";
    return;
  }

  adminEmpty.style.display = "none";
  adminTableWrapper.style.display = "block";

  history.forEach((record) => {
    const tr = document.createElement("tr");

    const tdNombre = document.createElement("td");
    tdNombre.textContent = record.nombre;
    tr.appendChild(tdNombre);

    const tdTipo = document.createElement("td");
    tdTipo.textContent = record.tipo === "entrada" ? "ENTRADA" : "SALIDA";
    tr.appendChild(tdTipo);

    const tdFecha = document.createElement("td");
    const date = record.fecha ? new Date(record.fecha) : null;
    tdFecha.textContent = date && !isNaN(date) ? formatTime(date) : "-";
    tr.appendChild(tdFecha);

    const tdUbicacion = document.createElement("td");
    if (record.lat != null && record.lng != null) {
      const link = document.createElement("a");
      link.href = `https://maps.google.com/?q=${record.lat},${record.lng}`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Ver mapa";
      tdUbicacion.appendChild(link);
    } else {
      tdUbicacion.textContent = "Sin ubicación";
    }
    tr.appendChild(tdUbicacion);

    adminTableBody.appendChild(tr);
  });
}

function saveAttendanceRecord({ nombre, tipo, fecha, lat, lng }) {
  const history = JSON.parse(localStorage.getItem("asistencia_historial") || "[]");
  history.unshift({
    nombre,
    tipo,
    fecha,
    lat,
    lng,
  });
  localStorage.setItem("asistencia_historial", JSON.stringify(history.slice(0, 200)));
}

function markAttendance(tipo) {
  if (!currentUser) return;

  const username = currentUser;
  const now = new Date();

  nameField.textContent = username;
  typeField.textContent = tipo === "entrada" ? "ENTRADA" : "SALIDA";
  timeField.textContent = formatTime(now);
  locationField.textContent = "Obteniendo ubicación…";
  statusBadge.textContent = `Marcando ${tipo === "entrada" ? "ENTRADA" : "SALIDA"}…`;
  statusBadge.classList.remove("success");

  if (!navigator.geolocation) {
    locationField.textContent = "Geolocalización no soportada en este dispositivo.";
    statusBadge.textContent = `${tipo === "entrada" ? "Entrada" : "Salida"} registrada (sin ubicación exacta).`;
    statusBadge.classList.add("success");

    saveAttendanceRecord({
      nombre: username,
      tipo,
      fecha: now.toISOString(),
      lat: null,
      lng: null,
    });
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const link = `https://maps.google.com/?q=${latitude},${longitude}`;
      locationField.innerHTML = `Lat: ${latitude.toFixed(5)}, Lng: ${longitude.toFixed(5)}<br><a href="${link}" target="_blank" rel="noopener noreferrer">Ver en mapa</a>`;
      statusBadge.textContent = `${tipo === "entrada" ? "Entrada" : "Salida"} registrada correctamente.`;
      statusBadge.classList.add("success");

      saveAttendanceRecord({
        nombre: username,
        tipo,
        fecha: now.toISOString(),
        lat: latitude,
        lng: longitude,
      });
    },
    (err) => {
      console.error(err);
      locationField.textContent = "No se pudo obtener la ubicación.";
      statusBadge.textContent = `${tipo === "entrada" ? "Entrada" : "Salida"} registrada (sin ubicación exacta).`;
      statusBadge.classList.add("success");

      saveAttendanceRecord({
        nombre: username,
        tipo,
        fecha: now.toISOString(),
        lat: null,
        lng: null,
      });
    },
    {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 0,
    }
  );
}

function hoursUntilNextClear() {
  const last = localStorage.getItem("asistencia_last_clear");
  if (!last) return 0;
  const lastDate = new Date(last);
  if (isNaN(lastDate)) return 0;
  const diffMs = Date.now() - lastDate.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  return diffHours >= CLEAR_INTERVAL_HOURS ? 0 : CLEAR_INTERVAL_HOURS - diffHours;
}

function updateClearButtonState() {
  const remaining = hoursUntilNextClear();
  if (remaining <= 0) {
    clearHistoryBtn.disabled = false;
    clearInfo.textContent = "Puedes borrar los registros ahora.";
  } else {
    clearHistoryBtn.disabled = true;
    const hrs = Math.ceil(remaining);
    clearInfo.textContent = `Podrás borrar los registros en aproximadamente ${hrs} h.`;
  }
}

function handleLogin() {
  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  if (!username) {
    loginError.textContent = "Ingresa un usuario.";
    return;
  }

  // Admin login
  if (username.toUpperCase() === ADMIN_NAME && password === ADMIN_PASSWORD) {
    loginError.textContent = "";
    showView("admin");
    renderAdminTable();
    updateClearButtonState();
    return;
  }

  // Regular user login
  if (password !== USER_PASSWORD) {
    loginError.textContent = "Contraseña incorrecta.";
    return;
  }

  loginError.textContent = "";
  currentUser = username;
  nameField.textContent = currentUser;
  typeField.textContent = "";
  timeField.textContent = "";
  locationField.textContent = "";
  statusBadge.textContent = "Elige si marcar ENTRADA o SALIDA.";
  statusBadge.classList.remove("success");
  showView("attendance");
}

loginBtn.addEventListener("click", handleLogin);

passwordInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    handleLogin();
  }
});

usernameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    passwordInput.focus();
  }
});

entradaBtn.addEventListener("click", () => {
  markAttendance("entrada");
});

salidaBtn.addEventListener("click", () => {
  markAttendance("salida");
});

logoutBtn.addEventListener("click", () => {
  currentUser = null;
  usernameInput.value = "";
  passwordInput.value = "";
  showView("login");
  usernameInput.focus();
});

adminLogoutBtn.addEventListener("click", () => {
  usernameInput.value = "";
  passwordInput.value = "";
  showView("login");
  usernameInput.focus();
});

clearHistoryBtn.addEventListener("click", () => {
  const remaining = hoursUntilNextClear();
  if (remaining > 0) {
    updateClearButtonState();
    return;
  }
  const ok = window.confirm("¿Seguro que deseas borrar todos los registros de asistencia?");
  if (!ok) return;

  localStorage.removeItem("asistencia_historial");
  localStorage.setItem("asistencia_last_clear", new Date().toISOString());
  renderAdminTable();
  updateClearButtonState();
});

// Foco inicial
window.addEventListener("load", () => {
  usernameInput.focus();
});