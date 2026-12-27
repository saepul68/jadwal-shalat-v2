// Unregister any active service workers on localhost to prevent origin interception
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then(function (registrations) {
    for (let registration of registrations) {
      registration.unregister();
    }
  });
}

// ==========================================
// CONSTANTS & INITIAL CONFIGURATION
// ==========================================
const DEFAULT_LAT = -6.3341;
const DEFAULT_LNG = 107.2932; // Telukjambe Timur, Karawang
const DEFAULT_LOC = "Telukjambe, Karawang";
const DEFAULT_METHOD = 20; // Kemenag RI
const DEFAULT_BG_THEME = "bg-modern-emerald";

const VALID_BG_THEMES = [
  "bg-modern-emerald",
  "bg-modern-ocean",
  "bg-modern-slate",
  "bg-modern-obsidian"
];

const ADHAN_SOURCES = {
  custom: "assets/adzan-custom.mp3",
  makkah: "https://www.islamcan.com/audio/adhan/azan2.mp3",
  madinah: "https://www.islamcan.com/audio/adhan/azan20.mp3",
  aqsa: "https://www.islamcan.com/audio/adhan/azan15.mp3",
  egypt: "https://www.islamcan.com/audio/adhan/azan3.mp3"
};

const POPULAR_CITIES_COORDS = {
  karawang: { lat: -6.3022, lng: 107.3046, name: "Karawang" },
  jakarta: { lat: -6.2088, lng: 106.8456, name: "Jakarta" },
  bandung: { lat: -6.9175, lng: 107.6191, name: "Bandung" },
  surabaya: { lat: -7.2575, lng: 112.7521, name: "Surabaya" },
  medan: { lat: 3.5952, lng: 98.6722, name: "Medan" },
  makassar: { lat: -5.1477, lng: 119.4327, name: "Makassar" },
  yogyakarta: { lat: -7.7956, lng: 110.3695, name: "Yogyakarta" },
  semarang: { lat: -6.9667, lng: 110.4167, name: "Semarang" }
};

// 5 main prayers for bottom cards & countdown + Sunrise for inline display
const MAIN_PRAYERS = [
  { key: "Fajr", label: "Subuh" },
  { key: "Dhuhr", label: "Dzuhur" },
  { key: "Asr", label: "Ashar" },
  { key: "Maghrib", label: "Maghrib" },
  { key: "Isha", label: "Isya" }
];

const ALL_TIMINGS_KEYS = [
  { key: "Fajr", label: "Subuh" },
  { key: "Sunrise", label: "Terbit" },
  { key: "Dhuhr", label: "Dzuhur" },
  { key: "Asr", label: "Ashar" },
  { key: "Maghrib", label: "Maghrib" },
  { key: "Isha", label: "Isya" }
];

function getStoredFloat(key, fallback) {
  const val = parseFloat(localStorage.getItem(key));
  return Number.isFinite(val) ? val : fallback;
}

function getStoredInt(key, fallback) {
  const val = parseInt(localStorage.getItem(key), 10);
  return Number.isFinite(val) ? val : fallback;
}

function loadAdhanTriggeredToday() {
  try {
    const todayStr = new Date().toDateString();
    const savedDate = localStorage.getItem("adhanTriggeredDate");
    if (savedDate === todayStr) {
      const saved = JSON.parse(localStorage.getItem("adhanTriggeredMap") || "{}");
      if (saved && typeof saved === "object") return saved;
    }
  } catch (e) {
    console.warn("Gagal membaca status adzan tersimpan:", e);
  }
  return {};
}

function saveAdhanTriggered(triggerKey) {
  state.adhanTriggered[triggerKey] = true;
  try {
    localStorage.setItem("adhanTriggeredDate", new Date().toDateString());
    localStorage.setItem("adhanTriggeredMap", JSON.stringify(state.adhanTriggered));
  } catch (e) {
    console.warn("Gagal menyimpan status adzan:", e);
  }
}

// App State
let state = {
  latitude: getStoredFloat("lat", DEFAULT_LAT),
  longitude: getStoredFloat("lng", DEFAULT_LNG),
  locationName: localStorage.getItem("locationName") || DEFAULT_LOC,
  method: getStoredInt("method", DEFAULT_METHOD),
  selectedAdhan: localStorage.getItem("selectedAdhan") || "custom",
  volume: getStoredFloat("volume", 0.8),
  bgTheme: localStorage.getItem("bgTheme") || DEFAULT_BG_THEME,
  timings: null,
  fetchedDateString: "",
  hijriDate: "",
  nextPrayerName: "",
  nextPrayerTime: null,
  adhanPlaying: false,
  adhanTriggered: loadAdhanTriggeredToday(),
  iqomahDelays: {
    Fajr: getStoredInt("iqomah_Fajr", 12),
    Dhuhr: getStoredInt("iqomah_Dhuhr", 10),
    Asr: getStoredInt("iqomah_Asr", 10),
    Maghrib: getStoredInt("iqomah_Maghrib", 8),
    Isha: getStoredInt("iqomah_Isha", 10)
  },
  iqomahActive: false,
  iqomahTimerId: null,
  iqomahOverlayTimeoutId: null,
  iqomahEndTime: null,
  sholatCloseTime: null,
  activeActivityIdx: 0,
  activities: [
    {
      name: localStorage.getItem("act_name_1") || "Pengajian Malam Jumat",
      speaker: localStorage.getItem("act_speaker_1") || "Ust. K.H Syahril M.A",
      time: localStorage.getItem("act_time_1") || "Ba'da Isya - Selesai"
    },
    {
      name: localStorage.getItem("act_name_2") || "Kajian Tafsir Al-Qur'an",
      speaker: localStorage.getItem("act_speaker_2") || "Ust. Ahmad Fauzi",
      time: localStorage.getItem("act_time_2") || "Sabtu, Ba'da Subuh - Selesai"
    },
    {
      name: localStorage.getItem("act_name_3") || "Tahsin & Tajwid Al-Qur'an",
      speaker: localStorage.getItem("act_speaker_3") || "Ust. Muhammad Ridwan",
      time: localStorage.getItem("act_time_3") || "Selasa, Ba'da Maghrib - Isya"
    }
  ],
  marqueeText: (
    localStorage.getItem("marqueeText") ||
    "Selamat datang di Masjid Al-Musyawarah Telukjambe Karawang ★ Beribadahlah dengan hati yang ikhlas dan penuh kekhusyukan ★ Mohon menonaktifkan atau menyetel ponsel dalam mode hening selama berada di dalam masjid"
  ).replace(/\r?\n/g, " "),
  mosqueName: localStorage.getItem("mosqueName") || "Masjid Al-Musyawarah",
  mosqueAddress: localStorage.getItem("mosqueAddress") || "Jl. Raya Telukjambe, Timur Karawang - Jawa Barat",
  imamInfo: localStorage.getItem("imamInfo") || "Imam Subuh: Ust. Akbar"
};

// ==========================================
// DOM ELEMENTS
// ==========================================
const elLocationName = document.getElementById("currentLocationName");
const elClockHM = document.getElementById("clockHM");
const elClockSec = document.getElementById("clockSec");
const elGregorianDate = document.getElementById("gregorianDate");
const elHijriDate = document.getElementById("hijriDate");
const elNextPrayerLabel = document.getElementById("nextPrayerLabel");
const elNextPrayerCountdown = document.getElementById("nextPrayerCountdown");
const elWeatherText = document.getElementById("weatherText");
const elImamText = document.getElementById("imamText");

const btnGeolocate = document.getElementById("btnGeolocate");
const btnHeaderSettings = document.getElementById("btnHeaderSettings");
const btnCloseSettings = document.getElementById("btnCloseSettings");
const settingsPanel = document.getElementById("settingsPanel");
const citySearchInput = document.getElementById("citySearch");
const btnSearchCity = document.getElementById("btnSearchCity");
const popularCitySelect = document.getElementById("popularCitySelect");
const adhanSelect = document.getElementById("adhanSelect");
const methodSelect = document.getElementById("methodSelect");
const bgThemeSelect = document.getElementById("bgThemeSelect");
const btnPlayTest = document.getElementById("btnPlayTest");
const volumeControl = document.getElementById("volumeControl");
const adhanAudio = document.getElementById("adhanAudio");
const btnForceSync = document.getElementById("btnForceSync");

const SHOLAT_NOTIFICATION_DURATION_MS = 60 * 1000;

function safeCreateIcons() {
  if (typeof lucide !== "undefined" && typeof lucide.createIcons === "function") {
    lucide.createIcons();
  }
}

function applyBackgroundTheme(themeName) {
  const validTheme = VALID_BG_THEMES.includes(themeName) ? themeName : DEFAULT_BG_THEME;
  state.bgTheme = validTheme;
  document.body.className = `theme-kiosk ${validTheme}`;
  if (bgThemeSelect) bgThemeSelect.value = validTheme;
}

// ==========================================
// INITIALIZATION
// ==========================================
function init() {
  // Clean corrupted values if any
  if (state.latitude === 8.8888888 && state.longitude === 7.7777777) {
    state.latitude = DEFAULT_LAT;
    state.longitude = DEFAULT_LNG;
    state.locationName = DEFAULT_LOC;
    localStorage.setItem("lat", DEFAULT_LAT);
    localStorage.setItem("lng", DEFAULT_LNG);
    localStorage.setItem("locationName", DEFAULT_LOC);
  }

  // Apply modern background theme
  applyBackgroundTheme(state.bgTheme);

  // Switch once to the new local custom adhan MP3 as default
  if (localStorage.getItem("adhanAudioVersion") !== "custom_v1") {
    state.selectedAdhan = "custom";
    localStorage.setItem("selectedAdhan", "custom");
    localStorage.setItem("adhanAudioVersion", "custom_v1");
  }
  if (!ADHAN_SOURCES[state.selectedAdhan]) {
    state.selectedAdhan = "custom";
  }

  // Sync settings UI
  adhanSelect.value = state.selectedAdhan;
  methodSelect.value = state.method;
  volumeControl.value = state.volume;
  adhanAudio.volume = state.volume;
  adhanAudio.src = ADHAN_SOURCES[state.selectedAdhan];

  // Sync Iqomah inputs
  document.getElementById("iqomahFajr").value = state.iqomahDelays.Fajr;
  document.getElementById("iqomahDhuhr").value = state.iqomahDelays.Dhuhr;
  document.getElementById("iqomahAsr").value = state.iqomahDelays.Asr;
  document.getElementById("iqomahMaghrib").value = state.iqomahDelays.Maghrib;
  document.getElementById("iqomahIsha").value = state.iqomahDelays.Isha;

  // Sync mosque identity & imam inputs
  const inputMosqueName = document.getElementById("inputMosqueName");
  const inputMosqueAddress = document.getElementById("inputMosqueAddress");
  const inputImamInfo = document.getElementById("inputImamInfo");

  if (inputMosqueName) {
    inputMosqueName.value = state.mosqueName;
    document.getElementById("mosqueName").textContent = state.mosqueName;
  }
  if (inputMosqueAddress) {
    inputMosqueAddress.value = state.mosqueAddress;
    document.getElementById("mosqueAddress").textContent = state.mosqueAddress;
  }
  if (inputImamInfo) {
    inputImamInfo.value = state.imamInfo;
    if (elImamText) elImamText.textContent = state.imamInfo;
  }

  // Event Listeners
  if (btnHeaderSettings) {
    btnHeaderSettings.addEventListener("click", () => settingsPanel.classList.toggle("hidden"));
  }
  if (btnCloseSettings) {
    btnCloseSettings.addEventListener("click", () => settingsPanel.classList.add("hidden"));
  }
  if (btnGeolocate) {
    btnGeolocate.addEventListener("click", handleGeolocation);
  }
  btnSearchCity.addEventListener("click", handleCitySearch);
  citySearchInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") handleCitySearch();
  });

  // Close settings on Escape key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && settingsPanel && !settingsPanel.classList.contains("hidden")) {
      settingsPanel.classList.add("hidden");
    }
  });

  // Background theme change
  if (bgThemeSelect) {
    bgThemeSelect.addEventListener("change", (e) => {
      localStorage.setItem("bgTheme", e.target.value);
      applyBackgroundTheme(e.target.value);
    });
  }

  // Internet Connection Status Monitor
  window.addEventListener("online", () => updateConnectionStatus(true));
  window.addEventListener("offline", () => updateConnectionStatus(false));
  updateConnectionStatus(false);

  // Force Sync Button
  if (btnForceSync) {
    btnForceSync.addEventListener("click", async () => {
      btnForceSync.disabled = true;
      btnForceSync.innerHTML = `<div class="spinner" style="width: 14px; height: 14px; border-width: 2px; border-color: #090d16; border-right-color: transparent;"></div> Sinkronisasi...`;
      const ok = await fetchData();
      fetchWeather();
      if (ok) {
        btnForceSync.innerHTML = `<i data-lucide="check"></i> Sinkronisasi Selesai`;
      } else {
        btnForceSync.innerHTML = `<i data-lucide="alert-triangle"></i> Gagal Sinkronisasi`;
      }
      safeCreateIcons();
      setTimeout(() => {
        btnForceSync.disabled = false;
        btnForceSync.innerHTML = `<i data-lucide="refresh-cw"></i> Sinkronisasi Internet`;
        safeCreateIcons();
      }, 2500);
    });
  }

  if (popularCitySelect) {
    popularCitySelect.addEventListener("change", (e) => {
      const selectedCity = e.target.value;
      if (selectedCity) {
        citySearchInput.value = selectedCity;
        handleCitySearch();
        popularCitySelect.value = "";
      }
    });
  }

  adhanSelect.addEventListener("change", (e) => {
    state.selectedAdhan = e.target.value;
    localStorage.setItem("selectedAdhan", state.selectedAdhan);
    adhanAudio.src = ADHAN_SOURCES[state.selectedAdhan];
    if (state.adhanPlaying) {
      adhanAudio.play().catch(() => stopAdzan());
    }
  });

  methodSelect.addEventListener("change", (e) => {
    state.method = parseInt(e.target.value, 10);
    localStorage.setItem("method", state.method);
    fetchData();
  });

  volumeControl.addEventListener("input", (e) => {
    state.volume = parseFloat(e.target.value);
    localStorage.setItem("volume", state.volume);
    adhanAudio.volume = state.volume;
  });

  btnPlayTest.addEventListener("click", toggleTestAdhan);

  if (adhanAudio) {
    adhanAudio.addEventListener("ended", () => stopAdzan());
    adhanAudio.addEventListener("error", () => {
      console.warn("Audio adzan gagal dimuat dari sumber eksternal.");
      stopAdzan();
    });
  }

  // Iqomah inputs
  ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].forEach((prayer) => {
    const inputEl = document.getElementById(`iqomah${prayer}`);
    if (inputEl) {
      inputEl.addEventListener("change", (e) => {
        const val = Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 1));
        e.target.value = val;
        state.iqomahDelays[prayer] = val;
        localStorage.setItem(`iqomah_${prayer}`, val);
      });
    }
  });

  // Skip Iqomah button
  const btnSkipIqomah = document.getElementById("btnSkipIqomah");
  if (btnSkipIqomah) {
    btnSkipIqomah.addEventListener("click", () => {
      closeIqomah();
      stopAdzan();
    });
  }

  // Mosque Identity listeners
  if (inputMosqueName) {
    inputMosqueName.addEventListener("input", (e) => {
      state.mosqueName = e.target.value;
      localStorage.setItem("mosqueName", e.target.value);
      document.getElementById("mosqueName").textContent = e.target.value;
    });
  }
  if (inputMosqueAddress) {
    inputMosqueAddress.addEventListener("input", (e) => {
      state.mosqueAddress = e.target.value;
      localStorage.setItem("mosqueAddress", e.target.value);
      document.getElementById("mosqueAddress").textContent = e.target.value;
    });
  }
  if (inputImamInfo) {
    inputImamInfo.addEventListener("input", (e) => {
      state.imamInfo = e.target.value;
      localStorage.setItem("imamInfo", e.target.value);
      if (elImamText) elImamText.textContent = e.target.value;
    });
  }

  // Activities inputs & auto-rotation
  syncActivityInputs();
  renderActiveActivity(0);
  startActivityRotation();

  [1, 2, 3].forEach((idx) => {
    const inputName = document.getElementById(`actName${idx}`);
    const inputSpeaker = document.getElementById(`actSpeaker${idx}`);
    const inputTime = document.getElementById(`actTime${idx}`);

    if (inputName) {
      inputName.addEventListener("input", (e) => {
        state.activities[idx - 1].name = e.target.value;
        localStorage.setItem(`act_name_${idx}`, e.target.value);
        if (state.activeActivityIdx === idx - 1) renderActiveActivity(idx - 1);
      });
    }
    if (inputSpeaker) {
      inputSpeaker.addEventListener("input", (e) => {
        state.activities[idx - 1].speaker = e.target.value;
        localStorage.setItem(`act_speaker_${idx}`, e.target.value);
        if (state.activeActivityIdx === idx - 1) renderActiveActivity(idx - 1);
      });
    }
    if (inputTime) {
      inputTime.addEventListener("input", (e) => {
        state.activities[idx - 1].time = e.target.value;
        localStorage.setItem(`act_time_${idx}`, e.target.value);
        if (state.activeActivityIdx === idx - 1) renderActiveActivity(idx - 1);
      });
    }
  });

  // Marquee
  renderMarquee();
  const marqueeInput = document.getElementById("marqueeInput");
  if (marqueeInput) {
    marqueeInput.addEventListener("input", (e) => {
      const cleanVal = e.target.value.replace(/\r?\n/g, " ");
      state.marqueeText = cleanVal;
      localStorage.setItem("marqueeText", cleanVal);
      renderMarquee();
    });
  }

  // Hero Photo Carousel
  initHeroCarousel();

  // Clock Loop
  setInterval(updateClock, 1000);
  updateClock();

  // Initial Data & Weather Fetch
  fetchData();
  fetchWeather();
  setInterval(fetchWeather, 30 * 60 * 1000);
}

// ==========================================
// CLOCK & FORMATTER UTILITIES
// ==========================================
function updateClock() {
  const now = new Date();
  const hrs = String(now.getHours()).padStart(2, "0");
  const mins = String(now.getMinutes()).padStart(2, "0");
  const secs = String(now.getSeconds()).padStart(2, "0");

  if (elClockHM) elClockHM.textContent = `${hrs}:${mins}`;
  if (elClockSec) elClockSec.textContent = `:${secs}`;

  const options = { weekday: "long", year: "numeric", month: "long", day: "numeric" };
  elGregorianDate.textContent = now.toLocaleDateString("id-ID", options);

  // Automatic daily schedule update check
  const todayStr = now.toDateString();
  if (state.timings && state.fetchedDateString && state.fetchedDateString !== todayStr) {
    fetchData();
    return;
  }

  if (state.timings) {
    updateCountdown(now);
  }

  if (state.iqomahActive && state.sholatCloseTime && Date.now() >= state.sholatCloseTime) {
    closeIqomah();
  }
}

function isKarawangLocation(lat, lng, name) {
  const isNearKarawangCoords = Math.abs(lat - DEFAULT_LAT) < 0.15 && Math.abs(lng - DEFAULT_LNG) < 0.15;
  const isKarawangName = name.toLowerCase().includes("karawang") || name.toLowerCase().includes("telukjambe");
  return isNearKarawangCoords || isKarawangName;
}

// ==========================================
// WEATHER FETCH (OPEN-METEO FREE API)
// ==========================================
function getWeatherLabel(code) {
  if (code === 0) return "Cerah";
  if (code <= 2) return "Cerah Berawan";
  if (code === 3) return "Berawan";
  if (code <= 48) return "Berkabut";
  if (code <= 57) return "Gerimis";
  if (code <= 67) return "Hujan";
  if (code <= 82) return "Hujan Ringan";
  if (code >= 95) return "Hujan Petir";
  return "Berawan";
}

async function fetchWeather() {
  if (!elWeatherText) return;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${state.latitude}&longitude=${state.longitude}&current=temperature_2m,weather_code&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.current) {
      const temp = Math.round(data.current.temperature_2m);
      const desc = getWeatherLabel(data.current.weather_code);
      elWeatherText.textContent = `${temp}°C • ${desc}`;
    }
  } catch (e) {
    // Keep default fallback silently if offline
  }
}

// ==========================================
// DATA FETCHING & OFFLINE CACHE
// ==========================================
function loadCachedTimings() {
  try {
    const raw = localStorage.getItem("cachedPrayerData");
    if (!raw) return false;
    const cached = JSON.parse(raw);
    if (!cached || !cached.timings) return false;

    state.timings = cached.timings;
    state.hijriDate = cached.hijriDate || "";
    state.fetchedDateString = cached.fetchedDateString || new Date().toDateString();
    if (state.hijriDate) elHijriDate.textContent = state.hijriDate;

    const isKarawang = isKarawangLocation(state.latitude, state.longitude, state.locationName);
    const adjustmentBadge = isKarawang ? ' <span class="adjustment-badge">Kemenag</span>' : "";
    elLocationName.innerHTML = `${state.locationName}${adjustmentBadge} <span class="adjustment-badge">Cache</span>`;

    renderPrayerGrid();
    updateCountdown(new Date());
    return true;
  } catch (e) {
    return false;
  }
}

async function fetchData() {
  try {
    const isKarawang = isKarawangLocation(state.latitude, state.longitude, state.locationName);
    const tuneParam = isKarawang ? "&tune=2,2,2,2,2,2,2,2,2" : "";

    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const year = now.getFullYear();
    const dateString = `${day}-${month}-${year}`;

    const response = await fetch(
      `https://api.aladhan.com/v1/timings/${dateString}?latitude=${state.latitude}&longitude=${state.longitude}&method=${state.method}${tuneParam}`
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const result = await response.json();

    if (result.code === 200 && result.data) {
      state.timings = result.data.timings;
      state.fetchedDateString = now.toDateString();

      const hijri = result.data.date.hijri;
      state.hijriDate = `${hijri.day} ${hijri.month.en} ${hijri.year} H`;
      elHijriDate.textContent = state.hijriDate;

      try {
        localStorage.setItem(
          "cachedPrayerData",
          JSON.stringify({
            timings: state.timings,
            hijriDate: state.hijriDate,
            fetchedDateString: state.fetchedDateString
          })
        );
      } catch (e) {
        console.warn("Gagal menyimpan cache jadwal:", e);
      }

      const adjustmentBadge = isKarawang
        ? ' <span class="adjustment-badge" title="Jadwal resmi Kemenag Karawang (ihtiyati +2m)">Kemenag</span>'
        : "";
      elLocationName.innerHTML = `${state.locationName}${adjustmentBadge}`;
      updateConnectionStatus(false);

      renderPrayerGrid();
      updateCountdown(new Date());
      return true;
    }
    throw new Error("Gagal memuat data dari server API.");
  } catch (error) {
    console.error("API error:", error);
    if (!state.timings) loadCachedTimings();
    return false;
  }
}

// ==========================================
// GEOLOCATION & CITY SEARCH
// ==========================================
function handleGeolocation() {
  if (!navigator.geolocation) {
    alert("Geolocation tidak didukung oleh browser Anda.");
    return;
  }

  btnGeolocate.innerHTML = `<div class="spinner" style="width: 14px; height: 14px; border-width: 2px;"></div>`;

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      state.latitude = position.coords.latitude;
      state.longitude = position.coords.longitude;

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${state.latitude}&lon=${state.longitude}&zoom=10`
        );
        const geoData = await res.json();
        const address = geoData.address || {};
        state.locationName = address.city || address.town || address.state || "Lokasi Anda";
      } catch (err) {
        state.locationName = `Koordinat: ${state.latitude.toFixed(2)}, ${state.longitude.toFixed(2)}`;
      }

      localStorage.setItem("lat", state.latitude);
      localStorage.setItem("lng", state.longitude);
      localStorage.setItem("locationName", state.locationName);

      btnGeolocate.innerHTML = `<i data-lucide="locate"></i>`;
      safeCreateIcons();
      fetchData();
      fetchWeather();
    },
    (error) => {
      console.warn("Geolocation error:", error);
      btnGeolocate.innerHTML = `<i data-lucide="locate"></i>`;
      safeCreateIcons();
      alert("Tidak dapat mendeteksi lokasi otomatis. Silakan cari kota Anda melalui Pengaturan.");
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

async function handleCitySearch() {
  const query = citySearchInput.value.trim();
  if (!query) {
    alert("Ketikkan nama kota terlebih dahulu.");
    return;
  }

  btnSearchCity.innerHTML = `<div class="spinner" style="width: 14px; height: 14px; border-width: 2px; border-color: #090d16; border-right-color: transparent;"></div>`;

  try {
    let lat, lng, cityName;
    const cleanQuery = query.toLowerCase();

    if (POPULAR_CITIES_COORDS[cleanQuery]) {
      const cityData = POPULAR_CITIES_COORDS[cleanQuery];
      lat = cityData.lat;
      lng = cityData.lng;
      cityName = cityData.name;
    } else {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=id&limit=1`
      );
      const data = await res.json();
      if (data && data.length > 0) {
        lat = parseFloat(data[0].lat);
        lng = parseFloat(data[0].lon);
        cityName = data[0].name || query.charAt(0).toUpperCase() + query.slice(1);
      } else {
        throw new Error("Kota tidak ditemukan di peta");
      }
    }

    state.latitude = lat;
    state.longitude = lng;
    state.locationName = cityName;

    localStorage.setItem("lat", state.latitude);
    localStorage.setItem("lng", state.longitude);
    localStorage.setItem("locationName", state.locationName);

    await fetchData();
    fetchWeather();

    citySearchInput.value = "";
    settingsPanel.classList.add("hidden");
  } catch (err) {
    console.error("Search error:", err);
    alert(err.message || "Kota tidak ditemukan atau terjadi kesalahan jaringan.");
  } finally {
    btnSearchCity.innerHTML = `<i data-lucide="arrow-right"></i>`;
    safeCreateIcons();
  }
}

// ==========================================
// RENDER PRAYER TIMES & COUNTDOWN
// ==========================================
function renderPrayerGrid() {
  if (!state.timings) return;
  ALL_TIMINGS_KEYS.forEach((prayer) => {
    const timeVal = state.timings[prayer.key];
    if (!timeVal) return;
    const cleanedTime = timeVal.split(" ")[0];
    const el = document.getElementById(`time-${prayer.key.toLowerCase()}`);
    if (el) el.textContent = cleanedTime;
  });
}

function updateCountdown(now) {
  if (!state.timings) return;

  const prayerTimesList = [];
  MAIN_PRAYERS.forEach((prayer) => {
    const timeVal = state.timings[prayer.key];
    if (!timeVal) return;

    const [hours, minutes] = timeVal.split(" ")[0].split(":").map(Number);
    const dateObj = new Date(now);
    dateObj.setHours(hours, minutes, 0, 0);

    prayerTimesList.push({
      key: prayer.key,
      label: prayer.label,
      date: dateObj
    });
  });

  prayerTimesList.sort((a, b) => a.date - b.date);

  // Find next upcoming prayer
  let nextPrayer = prayerTimesList.find((p) => p.date > now);
  if (!nextPrayer && prayerTimesList.length > 0) {
    const fajrToday = prayerTimesList[0];
    const fajrTomorrow = new Date(fajrToday.date);
    fajrTomorrow.setDate(fajrTomorrow.getDate() + 1);
    nextPrayer = {
      key: fajrToday.key,
      label: fajrToday.label,
      date: fajrTomorrow
    };
  }

  if (nextPrayer) {
    state.nextPrayerName = nextPrayer.label;
    state.nextPrayerTime = nextPrayer.date;

    // Update Countdown Banner ("MENUJU SUBUH" + "-05:02:07")
    const diffSec = Math.max(0, Math.floor((nextPrayer.date - now) / 1000));
    const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
    const s = String(diffSec % 60).padStart(2, "0");

    if (elNextPrayerLabel) elNextPrayerLabel.textContent = `MENUJU ${nextPrayer.label.toUpperCase()}`;
    if (elNextPrayerCountdown) elNextPrayerCountdown.textContent = `-${h}:${m}:${s}`;

    // Highlight the upcoming prayer card in bright gold (matching reference photo)
    document.querySelectorAll(".prayer-col").forEach((c) => c.classList.remove("active"));
    const nextCard = document.getElementById(`card-${nextPrayer.key.toLowerCase()}`);
    if (nextCard) nextCard.classList.add("active");
  }

  // Trigger Adhan & Iqomah when a prayer time arrives
  prayerTimesList.forEach((p) => {
    const todayStr = now.toDateString();
    const triggerKey = todayStr + "_" + p.key;

    if (now >= p.date && !state.adhanTriggered[triggerKey]) {
      const thirtyMins = 30 * 60 * 1000;
      if (now - p.date < thirtyMins) {
        saveAdhanTriggered(triggerKey);
        triggerAdzan(p.key, p.label);
      } else {
        saveAdhanTriggered(triggerKey);
      }
    }
  });
}

// ==========================================
// ADHAN AUDIO & IQOMAH COUNTDOWN
// ==========================================
function triggerAdzan(prayerKey, prayerLabel) {
  playAdzan(false);
  startIqomahCountdown(prayerKey, prayerLabel);
}

function playAdzan(isManualTest = false) {
  if (!adhanAudio) return;
  adhanAudio.src = ADHAN_SOURCES[state.selectedAdhan];
  adhanAudio.volume = state.volume;
  adhanAudio
    .play()
    .then(() => {
      state.adhanPlaying = true;
      if (btnPlayTest) {
        btnPlayTest.innerHTML = `<i data-lucide="square"></i> Hentikan`;
        safeCreateIcons();
      }
    })
    .catch((e) => {
      console.warn("Audio autoplay/playback blocked:", e);
      stopAdzan();
      if (isManualTest) {
        alert("Gagal memutar audio adzan. Pastikan perangkat terhubung ke internet dan audio tidak diblokir browser.");
      }
    });
}

function stopAdzan() {
  try {
    if (adhanAudio) {
      adhanAudio.pause();
      adhanAudio.currentTime = 0;
    }
  } catch (e) {
    console.warn("Gagal menghentikan audio adzan:", e);
  }
  state.adhanPlaying = false;
  if (btnPlayTest) {
    btnPlayTest.innerHTML = `<i data-lucide="play"></i> Tes Suara`;
    safeCreateIcons();
  }
}

function toggleTestAdhan() {
  if (state.adhanPlaying) {
    stopAdzan();
  } else {
    playAdzan(true);
  }
}

function startIqomahCountdown(prayerKey, prayerLabel) {
  if (state.iqomahTimerId) clearInterval(state.iqomahTimerId);
  if (state.iqomahOverlayTimeoutId) clearTimeout(state.iqomahOverlayTimeoutId);

  state.iqomahActive = true;
  state.sholatCloseTime = null;
  const overlay = document.getElementById("iqomahOverlay");
  const timerDisplay = document.getElementById("iqomahTimer");
  const prayerNameDisplay = document.getElementById("iqomahPrayerName");

  if (!overlay || !timerDisplay || !prayerNameDisplay) return;

  prayerNameDisplay.textContent = prayerLabel;
  overlay.classList.remove("hidden");
  timerDisplay.classList.remove("sholat-time");

  const minutes = state.iqomahDelays[prayerKey] || 10;
  const countdownEndTime = Date.now() + minutes * 60 * 1000;
  state.iqomahEndTime = countdownEndTime;

  const finishCountdown = () => {
    if (state.iqomahTimerId) {
      clearInterval(state.iqomahTimerId);
      state.iqomahTimerId = null;
    }
    state.iqomahEndTime = null;
    stopAdzan();

    timerDisplay.textContent = "WAKTUNYA SHALAT";
    timerDisplay.classList.add("sholat-time");

    state.sholatCloseTime = Date.now() + SHOLAT_NOTIFICATION_DURATION_MS;
    state.iqomahOverlayTimeoutId = setTimeout(() => closeIqomah(), SHOLAT_NOTIFICATION_DURATION_MS);
  };

  const updateDisplay = () => {
    const remainingMs = countdownEndTime - Date.now();
    if (remainingMs <= 0) {
      finishCountdown();
      return;
    }
    const remainingSeconds = Math.ceil(remainingMs / 1000);
    const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
    const secs = String(remainingSeconds % 60).padStart(2, "0");
    timerDisplay.textContent = `${mins}:${secs}`;
  };

  updateDisplay();
  state.iqomahTimerId = setInterval(updateDisplay, 500);
}

function closeIqomah() {
  if (state.iqomahTimerId) clearInterval(state.iqomahTimerId);
  if (state.iqomahOverlayTimeoutId) clearTimeout(state.iqomahOverlayTimeoutId);
  state.iqomahTimerId = null;
  state.iqomahOverlayTimeoutId = null;
  state.iqomahActive = false;
  state.iqomahEndTime = null;
  state.sholatCloseTime = null;

  const overlay = document.getElementById("iqomahOverlay");
  const timerDisplay = document.getElementById("iqomahTimer");
  if (overlay) overlay.classList.add("hidden");
  if (timerDisplay) timerDisplay.classList.remove("sholat-time");
}

// ==========================================
// HERO MOSQUE CAROUSEL
// ==========================================
let currentSlide = 0;
let slideInterval;

function initHeroCarousel() {
  const slides = document.querySelectorAll(".carousel-slides .slide");
  if (!slides.length) return;

  slides.forEach((slide) => {
    const bg = slide.getAttribute("data-bg");
    if (bg) {
      slide.style.backgroundImage = `url('${bg}')`;
    }
  });

  if (slides.length <= 1) return;

  const nextBtn = document.getElementById("nextSlide");
  const prevBtn = document.getElementById("prevSlide");

  const changeSlide = (direction) => {
    slides[currentSlide].classList.remove("active");
    if (direction === "next") {
      currentSlide = (currentSlide + 1) % slides.length;
    } else {
      currentSlide = (currentSlide - 1 + slides.length) % slides.length;
    }
    slides[currentSlide].classList.add("active");
  };

  slideInterval = setInterval(() => changeSlide("next"), 12000);

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      clearInterval(slideInterval);
      changeSlide("next");
      slideInterval = setInterval(() => changeSlide("next"), 12000);
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      clearInterval(slideInterval);
      changeSlide("prev");
      slideInterval = setInterval(() => changeSlide("next"), 12000);
    });
  }
}

// ==========================================
// MOSQUE ACTIVITIES ROTATION
// ==========================================
let activityInterval;

function syncActivityInputs() {
  state.activities.forEach((act, idx) => {
    const inputName = document.getElementById(`actName${idx + 1}`);
    const inputSpeaker = document.getElementById(`actSpeaker${idx + 1}`);
    const inputTime = document.getElementById(`actTime${idx + 1}`);
    if (inputName) inputName.value = act.name;
    if (inputSpeaker) inputSpeaker.value = act.speaker;
    if (inputTime) inputTime.value = act.time;
  });
}

function renderActiveActivity(idx) {
  state.activeActivityIdx = idx;
  const act = state.activities[idx] || state.activities[0];

  const titleEl = document.getElementById("activeEventTitle");
  const speakerEl = document.getElementById("activeEventSpeaker");
  const speakerWrap = document.getElementById("activeEventSpeakerWrap");
  const timeEl = document.getElementById("activeEventTime");

  if (titleEl) titleEl.textContent = act.name || "-";
  if (speakerEl) speakerEl.textContent = act.speaker || "";
  if (speakerWrap) speakerWrap.style.display = act.speaker && act.speaker.trim() ? "inline-flex" : "none";
  if (timeEl) timeEl.textContent = act.time || "-";

  document.querySelectorAll("#eventDots .event-dot").forEach((dot, i) => {
    dot.classList.toggle("active", i === idx);
  });
}

function startActivityRotation() {
  document.querySelectorAll("#eventDots .event-dot").forEach((dot) => {
    dot.addEventListener("click", () => {
      const idx = parseInt(dot.getAttribute("data-idx"), 10);
      if (Number.isFinite(idx)) {
        clearInterval(activityInterval);
        renderActiveActivity(idx);
        activityInterval = setInterval(nextActivity, 10000);
      }
    });
  });

  const nextActivity = () => {
    const nextIdx = (state.activeActivityIdx + 1) % state.activities.length;
    renderActiveActivity(nextIdx);
  };

  activityInterval = setInterval(nextActivity, 10000);
}

// ==========================================
// CONNECTION STATUS & MARQUEE
// ==========================================
function updateConnectionStatus(shouldFetchIfMissing = false) {
  const elStatus = document.getElementById("connectionStatus");
  if (!elStatus) return;

  const coordTitle = `LAT: ${state.latitude.toFixed(4)} | LNG: ${state.longitude.toFixed(4)}`;
  elStatus.title = coordTitle;

  if (navigator.onLine) {
    elStatus.className = "status-dot-pill online";
    elStatus.querySelector(".status-text").textContent = "Online";
    if (shouldFetchIfMissing && !state.timings) {
      fetchData();
      fetchWeather();
    }
  } else {
    elStatus.className = "status-dot-pill offline";
    elStatus.querySelector(".status-text").textContent = "Offline";
  }
}

function renderMarquee() {
  const container = document.getElementById("marqueeText");
  const input = document.getElementById("marqueeInput");
  if (!container) return;

  const textVal = state.marqueeText;
  container.innerHTML = "";

  const span1 = document.createElement("span");
  span1.textContent = textVal;
  const star1 = document.createElement("span");
  star1.className = "star";
  star1.textContent = " ★ ";
  const span2 = document.createElement("span");
  span2.textContent = textVal;
  const star2 = document.createElement("span");
  star2.className = "star";
  star2.textContent = " ★ ";

  container.appendChild(span1);
  container.appendChild(star1);
  container.appendChild(span2);
  container.appendChild(star2);

  if (input) input.value = textVal;
}

window.onload = init;
