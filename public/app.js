// App State Variables
let currentMapInstance = null;
let comparativeChartInstance = null;
let facilityLocationsCached = [];
let selectedMapClickCoords = null;

let currentAthleteName = "Guest Athlete";
let currentAthleteSport = "None Selected";
let totalQueuesJoinedCount = 0;

// Default Map Locations
const spatialLocationsMock = [
  { id: 1, lat: 38.9904, lon: -76.9472 },
  { id: 2, lat: 38.9935, lon: -76.9401 }
];

// Page Switcher
function switchPage(targetPageId) {
  document.querySelectorAll('.app-page').forEach(page => page.classList.remove('active'));
  
  const selectedPage = document.getElementById(`page-${targetPageId}`);
  if(selectedPage) selectedPage.classList.add('active');

  if (targetPageId === 'functionality') {
    setTimeout(() => {
      initializeMapComponent();
      loadDashboardSystemData();
    }, 100);
  }
}

// Profile Form Submit
document.getElementById('user-profile-form').addEventListener('submit', (e) => {
  e.preventDefault();
  currentAthleteName = document.getElementById('username').value;
  currentAthleteSport = document.getElementById('fav-sport').value;
  
  document.getElementById('profile-display-name').innerText = currentAthleteName;
  document.getElementById('profile-display-sport').innerText = currentAthleteSport;
  document.getElementById('form-feedback').innerText = `Profile Saved! Welcome ${currentAthleteName}.`;
});

// Get data from server
async function loadDashboardSystemData() {
  try {
    const response = await fetch('/api/queues');
    const records = await response.json();
    facilityLocationsCached = records;
    renderQueueInterfaceList(records);
    renderPopularityDataChart(records);
  } catch (err) {
    console.error('Error getting data:', err);
  }
}

// Join a Queue
async function joinFacilityQueue(locationId) {
  const matchRecord = facilityLocationsCached.find(loc => loc.id === parseInt(locationId));
  
  if (matchRecord && matchRecord.current_queue >= matchRecord.max_capacity) {
    alert(`🚨 Sorry! This queue is full. Max limit is ${matchRecord.max_capacity} players.`);
    return;
  }

  try {
    const response = await fetch('/api/queues/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locationId })
    });
    
    const outcome = await response.json();
    if(outcome.success) {
      totalQueuesJoinedCount += 1;
      document.getElementById('profile-queues-count').innerText = totalQueuesJoinedCount;
      loadDashboardSystemData();
    }
  } catch (err) {
    console.error('Join failed:', err);
  }
}

// Show Weather and Recommendations
async function displayWeatherTelemetry(lat, lon) {
  const telemetryDisplayBox = document.getElementById('weather-card');
  telemetryDisplayBox.innerHTML = `<p class="loading">Loading weather info...</p>`;

  try {
    const response = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
    const weather = await response.json();

    let sportRecommendationText = "";
    let recommendationClass = "safe";

    const condition = weather.condition.toLowerCase();
    if (condition.includes("rain")) {
      sportRecommendationText = "🌧️ It is raining! Go indoors for <b>Bowling</b> or <b>Indoor Basketball</b> instead.";
      recommendationClass = "hazard";
    } else if (condition.includes("snow") || weather.temp < 40) {
      sportRecommendationText = "❄️ It is freezing cold! Good day for indoor <b>Ice Hockey</b> or <b>Volleyball</b>.";
      recommendationClass = "hazard";
    } else if (weather.temp > 90) {
      sportRecommendationText = "☀️ Too hot outside! If you play <b>Soccer</b>, drink water or go indoors.";
      recommendationClass = "alert-orange";
    } else if (condition.includes("clear") || condition.includes("cloud")) {
      if (currentAthleteSport !== "None Selected") {
        sportRecommendationText = `🌤️ Great weather today! Perfect time to play some <b>${currentAthleteSport}</b> outside.`;
      } else {
        sportRecommendationText = "🌤️ Nice weather outside! Great day for outdoor <b>Soccer</b> or a <b>Football</b> game.";
      }
    } else {
      sportRecommendationText = "👟 Weather looks okay. A safe choice today would be a casual <b>Basketball</b> game.";
    }

    telemetryDisplayBox.innerHTML = `
      <div class="weather-telemetry-result">
        <h4>Weather: <span style="color:#1a73e8;">${weather.condition}</span></h4>
        <p>Temperature: <strong>${weather.temp}°F</strong></p>
        <p>Humidity: <strong>${weather.humidity}%</strong></p>
        <div class="sport-rec-box ${recommendationClass}" style="margin-top: 1rem; padding: 0.75rem; border-radius: 6px; font-size: 0.9rem;">
          <strong>Recommendation:</strong>
          <p style="margin-top: 0.25rem;">${sportRecommendationText}</p>
        </div>
      </div>
    `;
  } catch (err) {
    telemetryDisplayBox.innerHTML = `<p class="error">Could not load weather.</p>`;
  }
}

// Load Map
function initializeMapComponent() {
  if (currentMapInstance) return;

  currentMapInstance = L.map('map').setView([38.9915, -76.9445], 14);
  
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap'
  }).addTo(currentMapInstance);

  spatialLocationsMock.forEach((spot) => {
    const marker = L.marker([spot.lat, spot.lon]).addTo(currentMapInstance);
    marker.on('click', (e) => {
      L.DomEvent.stopPropagation(e);
      displayWeatherTelemetry(spot.lat, spot.lon);
    });
  });

  currentMapInstance.on('click', (e) => {
    selectedMapClickCoords = e.latlng;
    document.getElementById('custom-queue-modal').style.display = 'flex';
    displayWeatherTelemetry(e.latlng.lat, e.latlng.lng);
  });
}

function closeModal() {
  document.getElementById('custom-queue-modal').style.display = 'none';
}

// Create Custom Queue
document.getElementById('custom-queue-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const payload = {
    location_name: document.getElementById('modal-name').value,
    sport: document.getElementById('modal-sport').value,
    max_capacity: parseInt(document.getElementById('modal-cap').value),
    players_needed: parseInt(document.getElementById('modal-needed').value)
  };

  try {
    const response = await fetch('/api/queues/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    if (response.ok) {
      if (selectedMapClickCoords && currentMapInstance) {
        L.marker([selectedMapClickCoords.lat, selectedMapClickCoords.lng])
         .addTo(currentMapInstance)
         .bindPopup(`<b>${payload.location_name}</b><br>${payload.sport}`)
         .openPopup();
      }
      closeModal();
      loadDashboardSystemData();
    }
  } catch (err) {
    console.error("Error creating queue:", err);
  }
});

// Draw Chart
function renderPopularityDataChart(records) {
  const chartCanvasCtx = document.getElementById('popularityChart').getContext('2d');
  if (comparativeChartInstance) comparativeChartInstance.destroy();

  comparativeChartInstance = new Chart(chartCanvasCtx, {
    type: 'bar',
    data: {
      labels: records.map(item => item.location_name),
      datasets: [{
        label: 'Popularity Score',
        data: records.map(item => item.popularity_score),
        backgroundColor: 'rgba(54, 162, 235, 0.6)',
        borderWidth: 1
      }]
    },
    options: { responsive: true, scales: { y: { beginAtZero: true } } }
  });
}

// Show List of Queues
function renderQueueInterfaceList(records) {
  const listingWrapper = document.getElementById('queue-list-container');
  listingWrapper.innerHTML = '';

  records.forEach(facility => {
    const isFull = facility.current_queue >= (facility.max_capacity || 10);
    const cardNode = document.createElement('div');
    cardNode.className = 'facility-queue-card';
    cardNode.innerHTML = `
      <div class="card-details" style="width: 100%; margin-bottom: 0.5rem;">
        <h4 style="color: #1a73e8; margin-bottom: 0.25rem;">${facility.location_name}</h4>
        <p style="margin: 0.2rem 0;">Sport: <strong>${facility.sport}</strong></p>
        <p style="margin: 0.2rem 0;">Players: <strong style="color:${isFull ? '#d93025':'#34a853'}">${facility.current_queue} / ${facility.max_capacity || 10}</strong></p>
        <div style="background: #f1f3f4; border-left: 4px solid #1a73e8; padding: 0.5rem; margin-top:0.5rem; border-radius: 4px;">
          <p style="font-size: 0.85rem; color: #3c4043;">${facility.match_status || "🟢 Game lobby active and open."}</p>
          <p style="font-size: 0.85rem; margin-top: 0.25rem; color: #d93025;"><strong>${facility.players_needed || 0} spots open</strong></p>
        </div>
      </div>
      <button class="btn-action" style="background-color:${isFull ? '#9aa0a6':'#34a853'}" onclick="joinFacilityQueue(${facility.id})">${isFull ? 'FULL' : 'Join'}</button>
    `;
    listingWrapper.appendChild(cardNode);
  });
}