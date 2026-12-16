const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const suggestionsEl = document.getElementById("suggestions"); // NEW
const geoBtn = document.getElementById("geo-btn");
const statusEl = document.getElementById("status");
const resultSection = document.getElementById("weather-result");

const locationNameEl = document.getElementById("location-name");
const coordsEl = document.getElementById("coords");
const tempEl = document.getElementById("temperature");
const conditionEl = document.getElementById("condition");
const windEl = document.getElementById("wind-speed");

const WEATHER_CODES = {
  0: "Clear Sky",
  1: "Mainly Clear",
  2: "Partly Cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing Rime Fog",
  51: "Light Drizzle",
  53: "Moderate Drizzle",
  55: "Dense Drizzle",
  61: "Slight Rain",
  63: "Moderate Rain",
  65: "Heavy Rain",
  71: "Slight Snow",
  73: "Moderate Snow",
  75: "Heavy Snow",
  80: "Rain Showers",
  95: "Thunderstorm"
};

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
}

// Helper to hide and clear suggestions
function hideSuggestions() {
  suggestionsEl.innerHTML = "";
  suggestionsEl.classList.add("hidden");
}

// 1. Fetch weather by latitude & longitude
async function fetchWeather(lat, lon, displayName) {
  setStatus("Fetching live weather...");
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("Weather service unavailable.");

    const data = await response.json();
    const current = data.current;

    locationNameEl.textContent = displayName;
    coordsEl.textContent = `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
    tempEl.textContent = `${current.temperature_2m} ${data.current_units.temperature_2m}`;
    conditionEl.textContent = WEATHER_CODES[current.weather_code] || `Code ${current.weather_code}`;
    windEl.textContent = `${current.wind_speed_10m} ${data.current_units.wind_speed_10m}`;

    resultSection.classList.remove("hidden");
    setStatus("");
  } catch (err) {
    setStatus(err.message, true);
  }
}

// 2. Fetch and render city suggestions as the user types
let debounceTimer;
cityInput.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  const query = cityInput.value.trim();

  if (query.length < 2) {
    hideSuggestions();
    return;
  }

  debounceTimer = setTimeout(async () => {
    try {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
      const response = await fetch(geoUrl);
      if (!response.ok) return;

      const data = await response.json();
      if (!data.results || data.results.length === 0) {
        hideSuggestions();
        return;
      }

      suggestionsEl.innerHTML = "";
      data.results.forEach((place) => {
        const li = document.createElement("li");
        const regionParts = [place.admin1, place.country].filter(Boolean).join(", ");
        const fullLabel = `${place.name}${place.country ? `, ${place.country}` : ""}`;

        li.innerHTML = `
          <span>${place.name}</span>
          <span class="region">${regionParts}</span>
        `;

        // Clicking a suggestion immediately fetches weather for its exact coordinates
        li.addEventListener("click", () => {
          cityInput.value = fullLabel;
          hideSuggestions();
          fetchWeather(place.latitude, place.longitude, fullLabel);
        });

        suggestionsEl.appendChild(li);
      });

      suggestionsEl.classList.remove("hidden");
    } catch {
      hideSuggestions();
    }
  }, 300); // Waits 300ms after typing stops
});

// Close suggestions when clicking anywhere outside the search wrapper
document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-wrapper")) {
    hideSuggestions();
  }
});

// 3. Fallback when user presses Enter / clicks Search without picking a suggestion
async function handleCitySearch(event) {
  event.preventDefault();
  hideSuggestions();
  const city = cityInput.value.trim();
  if (!city) return;

  setStatus(`Searching for "${city}"...`);
  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
    const response = await fetch(geoUrl);
    if (!response.ok) throw new Error("Geocoding request failed.");

    const data = await response.json();
    if (!data.results || data.results.length === 0) {
      throw new Error(`No matching city found for "${city}".`);
    }

    const place = data.results[0];
    const label = `${place.name}${place.country ? `, ${place.country}` : ""}`;
    await fetchWeather(place.latitude, place.longitude, label);
  } catch (err) {
    resultSection.classList.add("hidden");
    setStatus(err.message, true);
  }
}

// 4. Browser Geolocation API -> weather
function handleGeolocation() {
  hideSuggestions();
  if (!navigator.geolocation) {
    setStatus("Geolocation is not supported by your browser.", true);
    return;
  }

  setStatus("Requesting location permission...");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      fetchWeather(latitude, longitude, "Your Current Location");
    },
    (error) => {
      setStatus(`Location error: ${error.message}`, true);
    }
  );
}

searchForm.addEventListener("submit", handleCitySearch);
geoBtn.addEventListener("click", handleGeolocation);