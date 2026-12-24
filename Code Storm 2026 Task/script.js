
// PAANI ALERT - Main JavaScript

const $ = id => document.getElementById(id);
const KARACHI = [24.8607, 67.0011];

let reports = JSON.parse(localStorage.getItem("paaniReports") || "[]");
let tankers = JSON.parse(localStorage.getItem("paaniTankers") || "[]");
let selectedPoint = null;
let map, issueLayer, selectedMarker;
let satelliteMode = false;
let toastTimer;

// ---------- GENERAL ----------
function saveData() {
  localStorage.setItem("paaniReports", JSON.stringify(reports));
  localStorage.setItem("paaniTankers", JSON.stringify(tankers));
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function makeId() {
  return "PA-" + Math.floor(100000 + Math.random() * 900000);
}

function safeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#039;"
  })[char]);
}

function dateText() {
  return new Date().toLocaleDateString("en-PK", {
    day: "2-digit", month: "short", year: "numeric"
  });
}

// ---------- MAP ----------
function initializeMap() {
  if (typeof L === "undefined") {
    $("map").innerHTML = "Map could not load. Please check your internet connection.";
    return;
  }

  map = L.map("map", {
    center: KARACHI,
    zoom: 11,
    zoomControl: false,
    scrollWheelZoom: true
  });

  const street = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }
  );

  const satellite = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 19, attribution: "Tiles &copy; Esri" }
  );

  const dark = L.tileLayer(
    "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    { maxZoom: 19, attribution: "&copy; OpenStreetMap &copy; CARTO" }
  );

  street.addTo(map);
  L.control.zoom({ position: "topright" }).addTo(map);

  L.control.layers({
    "Street map": street,
    "Satellite view": satellite,
    "Dark map": dark
  }, {}, { position: "topright" }).addTo(map);

  issueLayer = L.layerGroup().addTo(map);

  // Sample locations are clearly marked as demo data.
  const samples = [
    { name: "Sample leakage report", area: "Gulshan-e-Iqbal", type: "Water leakage", coords: [24.926, 67.082] },
    { name: "Sample water shortage", area: "North Nazimabad", type: "No water supply", coords: [24.941, 67.034] },
    { name: "Sample pressure issue", area: "Clifton", type: "Low water pressure", coords: [24.813, 67.030] },
    { name: "Sample pipeline issue", area: "PECHS", type: "Broken pipeline", coords: [24.866, 67.061] },
    { name: "Sample dirty water report", area: "Korangi", type: "Dirty water", coords: [24.830, 67.130] }
  ];

  samples.forEach(item => addIssueMarker(item, true));
  refreshReportMarkers();

  map.on("click", event => {
    selectedPoint = event.latlng;
    if (selectedMarker) map.removeLayer(selectedMarker);

    selectedMarker = L.marker(event.latlng).addTo(map)
      .bindPopup("<b>Selected report location</b><br>Use this location in your report.")
      .openPopup();

    $("selectedLocation").textContent =
      `Selected: ${event.latlng.lat.toFixed(5)}, ${event.latlng.lng.toFixed(5)}`;
    $("reportArea").value = $("reportArea").value || "Selected map location";
  });

  setTimeout(() => map.invalidateSize(), 300);
}

function markerColor(type) {
  const value = type.toLowerCase();
  if (value.includes("leak") || value.includes("pipeline")) return "#ef5350";
  if (value.includes("no water") || value.includes("dirty")) return "#f59e0b";
  return "#168bd2";
}

function addIssueMarker(item, isSample = false) {
  if (!map || !issueLayer) return;

  const coords = item.coords || (item.lat && item.lng ? [item.lat, item.lng] : null);
  if (!coords) return;

  const color = markerColor(item.type || "");
  const icon = L.divIcon({
    className: "",
    html: `<div style="width:19px;height:19px;background:${color};border:3px solid white;border-radius:50%;box-shadow:0 2px 9px #0007"></div>`,
    iconSize: [19, 19],
    iconAnchor: [9, 9]
  });

  const marker = L.marker(coords, { icon }).addTo(issueLayer);
  marker.bindPopup(`
    <b>${safeText(item.type || "Water issue")}</b><br>
    ${safeText(item.area || "Karachi")}<br>
    <small>${isSample ? "Sample demonstration location" : "Community report"}</small>
  `);
}

function refreshReportMarkers() {
  if (!issueLayer) return;
  reports.forEach(report => {
    if (report.lat && report.lng) {
      addIssueMarker({
        type: report.type,
        area: report.area,
        lat: report.lat,
        lng: report.lng
      });
    }
  });
}

$("locateBtn").addEventListener("click", () => {
  if (!navigator.geolocation) {
    showToast("Location is not supported by this browser.");
    return;
  }

  showToast("Finding your location...");
  navigator.geolocation.getCurrentPosition(position => {
    const lat = position.coords.latitude;
    const lng = position.coords.longitude;

    map.setView([lat, lng], 16);
    selectedPoint = { lat, lng };

    if (selectedMarker) map.removeLayer(selectedMarker);
    selectedMarker = L.marker([lat, lng]).addTo(map)
      .bindPopup("Your current location").openPopup();

    $("selectedLocation").textContent =
      `Your location: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    $("reportArea").value = $("reportArea").value || "My current location";
    showToast("Your location has been selected.");
  }, () => {
    showToast("Location permission denied or unavailable.");
  }, { enableHighAccuracy: true, timeout: 10000 });
});

$("mapViewBtn").addEventListener("click", () => {
  if (!map) return;
  satelliteMode = !satelliteMode;

  const layers = [];
  map.eachLayer(layer => {
    if (layer instanceof L.TileLayer) layers.push(layer);
  });

  layers.forEach(layer => map.removeLayer(layer));

  if (satelliteMode) {
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 19, attribution: "Tiles &copy; Esri" }
    ).addTo(map);
    $("mapViewBtn").innerHTML = '<i class="fa-solid fa-map"></i> Street view';
  } else {
    L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }
    ).addTo(map);
    $("mapViewBtn").innerHTML = '<i class="fa-solid fa-layer-group"></i> Map view';
  }
});

// ---------- REPORTS ----------
function updateDashboard() {
  $("totalReports").textContent = reports.length;
  $("pendingReports").textContent =
    reports.filter(r => r.status === "Pending").length;
  $("resolvedReports").textContent =
    reports.filter(r => r.status === "Resolved").length;
  $("tankerCount").textContent = tankers.length;
}

function renderReports() {
  const query = $("searchReports").value.toLowerCase();
  const filter = $("filterReports").value;

  const filtered = reports.filter(report => {
    const matchesText =
      [report.id, report.type, report.area, report.name]
        .some(value => String(value).toLowerCase().includes(query));
    const matchesStatus = filter === "all" || report.status === filter;
    return matchesText && matchesStatus;
  });

  const tbody = $("reportsTable");

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty">No matching reports found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.slice().reverse().map(report => {
    const statusClass = report.status === "Resolved" ? "resolved" :
      report.status === "In Progress" ? "progress" : "";

    return `<tr>
      <td><strong>${safeText(report.id)}</strong></td>
      <td>${safeText(report.type)}</td>
      <td>${safeText(report.area)}</td>
      <td>${safeText(report.date)}</td>
      <td><span class="status ${statusClass}">${safeText(report.status)}</span></td>
    </tr>`;
  }).join("");
}

$("reportForm").addEventListener("submit", event => {
  event.preventDefault();

  const report = {
    id: makeId(),
    name: $("reportName").value.trim(),
    type: $("issueType").value,
    area: $("reportArea").value.trim(),
    description: $("reportDescription").value.trim(),
    date: dateText(),
    status: "Pending",
    lat: selectedPoint ? selectedPoint.lat : null,
    lng: selectedPoint ? selectedPoint.lng : null
  };

  reports.push(report);
  saveData();
  updateDashboard();
  renderReports();
  refreshReportMarkers();

  $("reportForm").reset();
  selectedPoint = null;
  if (selectedMarker) {
    map.removeLayer(selectedMarker);
    selectedMarker = null;
  }
  $("selectedLocation").textContent = "No map location selected";

  $("trackResult").innerHTML =
    `Your report has been saved. Report ID: <strong>${safeText(report.id)}</strong>`;

  showToast(`Report submitted! Your ID is ${report.id}`);
});

$("searchReports").addEventListener("input", renderReports);
$("filterReports").addEventListener("change", renderReports);

// ---------- TANKER REQUESTS ----------
$("tankerForm").addEventListener("submit", event => {
  event.preventDefault();

  const request = {
    id: makeId(),
    name: $("tankerName").value.trim(),
    phone: $("tankerPhone").value.trim(),
    area: $("tankerArea").value.trim(),
    size: $("tankerSize").value,
    details: $("tankerDetails").value.trim(),
    date: dateText()
  };

  tankers.push(request);
  saveData();
  updateDashboard();
  $("tankerForm").reset();
  showToast(`Tanker request saved. Reference: ${request.id}`);
});

// ---------- TRACK REPORT ----------
$("trackForm").addEventListener("submit", event => {
  event.preventDefault();

  const id = $("trackId").value.trim().toUpperCase();
  const report = reports.find(item => item.id.toUpperCase() === id);

  if (!report) {
    $("trackResult").textContent =
      "Report not found on this device. Please check your ID.";
    return;
  }

  $("trackResult").innerHTML =
    `<strong>${safeText(report.id)}</strong> — ${safeText(report.type)} in ${safeText(report.area)}. Status: <b>${safeText(report.status)}</b>. Submitted: ${safeText(report.date)}.`;
});

// ---------- AI ASSISTANT DEMO ----------
function aiReply(question) {
  const q = question.toLowerCase();

  if (q.includes("leak") || q.includes("pipe")) {
    return "To report a leakage, open the Report a Water Issue section, select Water leakage, enter your area and describe the problem. You can also select the exact location on the map. If water is near electrical equipment, stay away and inform the relevant authorities.";
  }

  if (q.includes("save") || q.includes("conserv")) {
    return "You can save water by fixing leaking taps, turning off taps while brushing, using a bucket instead of a running hose and reusing suitable water for plants. Every drop counts!";
  }

  if (q.includes("tanker")) {
    return "Open the Tanker Request section, enter your name, phone number, delivery area and tanker size, then submit. This demo only saves your request in this browser; it does not contact a real tanker service.";
  }

  if (q.includes("track") || q.includes("status")) {
    return "To track a report, copy its PA- reference ID and enter it in the Track a Report section. Only reports saved on this browser can be found.";
  }

  if (q.includes("map") || q.includes("location")) {
    return "Use the map to explore sample issue locations. Click any point on the map to select a location for your report, or use My Location to select your current position after allowing browser location permission.";
  }

  if (q.includes("dirty") || q.includes("clean")) {
    return "Avoid drinking water that looks, smells or tastes unusual. Use a safe alternative and report the problem through the dashboard. Follow local public-health guidance for water safety.";
  }

  if (q.includes("hello") || q.includes("salam") || q.includes("hi")) {
    return "Wa Alaikum Assalam! 👋 Welcome to Paani Alert. I can guide you with water reports, map locations, tanker requests and water-saving tips.";
  }

  return "I can help with water leakage reports, water shortages, map locations, tanker requests, report tracking and water-saving tips. What would you like help with?";
}

function addAIMessage(message, isUser = false) {
  const bubble = document.createElement("div");
  bubble.className = "ai-message" + (isUser ? " user" : "");
  bubble.textContent = message;
  $("aiMessages").appendChild(bubble);
  $("aiMessages").scrollTop = $("aiMessages").scrollHeight;
}

function openAI() {
  $("aiPanel").classList.add("open");
  $("aiText").focus();
}

$("aiOpen").addEventListener("click", openAI);
$("sidebarAI").addEventListener("click", openAI);
$("aiClose").addEventListener("click", () => $("aiPanel").classList.remove("open"));

$("aiForm").addEventListener("submit", event => {
  event.preventDefault();
  const question = $("aiText").value.trim();
  if (!question) return;

  addAIMessage(question, true);
  $("aiText").value = "";

  setTimeout(() => addAIMessage(aiReply(question)), 350);
});

document.querySelectorAll(".ai-suggestions button").forEach(button => {
  button.addEventListener("click", () => {
    const question = button.dataset.question;
    addAIMessage(question, true);
    setTimeout(() => addAIMessage(aiReply(question)), 350);
  });
});

// ---------- WATER DRIPPING SOUND ----------
let audioContext = null;
let dripTimer = null;
let soundEnabled = false;

function playWaterDrop() {
  if (!audioContext || !soundEnabled) return;

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();

  const now = audioContext.currentTime;
  const pitch = 650 + Math.random() * 550;

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(pitch, now);
  oscillator.frequency.exponentialRampToValueAtTime(220, now + 0.15);

  filter.type = "lowpass";
  filter.frequency.value = 1800;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.045, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start(now);
  oscillator.stop(now + 0.23);
}

function updateSoundButton() {
  $("soundToggle").innerHTML = soundEnabled
    ? '<i class="fa-solid fa-droplet"></i><span>Water Sound ON</span>'
    : '<i class="fa-solid fa-volume-xmark"></i><span>Water Sound OFF</span>';
}

$("soundToggle").addEventListener("click", async () => {
  if (soundEnabled) {
    soundEnabled = false;
    clearInterval(dripTimer);
    updateSoundButton();
    showToast("Water sound turned OFF.");
    return;
  }

  try {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) {
      showToast("Audio is not supported in this browser.");
      return;
    }

    if (!audioContext) audioContext = new AudioEngine();
    await audioContext.resume();

    soundEnabled = true;
    playWaterDrop();
    dripTimer = setInterval(() => {
      if (soundEnabled) playWaterDrop();
    }, 650 + Math.random() * 500);

    updateSoundButton();
    showToast("Water dripping sound activated!");
  } catch (error) {
    showToast("Could not start sound. Please try again.");
  }
});

// ---------- THEME AND MOBILE MENU ----------
$("themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  $("themeToggle").innerHTML = isDark
    ? '<i class="fa-solid fa-sun"></i>'
    : '<i class="fa-solid fa-moon"></i>';
});

$("menuToggle").addEventListener("click", () => {
  $("sidebar").classList.toggle("show");
});

document.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach(item => item.classList.remove("active"));
    link.classList.add("active");
    $("sidebar").classList.remove("show");
  });
});

// ---------- START APP ----------
function startApp() {
  updateDashboard();
  renderReports();
  initializeMap();
}

startApp();
