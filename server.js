import express from 'express';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import fetch from 'node-fetch';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
let supabase;

try {
  if (supabaseUrl && supabaseUrl !== "https://placeholder-url.supabase.co") {
    supabase = createClient(supabaseUrl, supabaseKey);
  }
} catch(e) {
  console.log("Using offline test data.");
}

// Mock data list
let localMockLocations = [
  { 
    id: 1, 
    location_name: "Cole Field House Court 2", 
    sport: "Basketball", 
    current_queue: 8, 
    max_capacity: 10,
    popularity_score: 92,
    players_needed: 2,
    match_status: "Live 4v4 Game. Need 2 more players for 5v5."
  },
  { 
    id: 2, 
    location_name: "LaPlata Beach Turf Field A", 
    sport: "Soccer", 
    current_queue: 10, 
    max_capacity: 10,
    popularity_score: 75,
    players_needed: 0,
    match_status: " Game is full. Game starting soon."
  }
];

// Get games endpoint
app.get('/api/queues', async (req, res) => {
  try {
    if (!supabase) return res.json(localMockLocations);
    const { data, error } = await supabase.from('locations').select('*');
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get data' });
  }
});

// Join game endpoint
app.post('/api/queues/join', async (req, res) => {
  const { locationId } = req.body;
  try {
    if (!supabase) {
      const match = localMockLocations.find(loc => loc.id === parseInt(locationId));
      if (match) {
        if (match.current_queue >= match.max_capacity) {
          return res.status(400).json({ error: "Game is full!" });
        }
        match.current_queue += 1;
        if (match.players_needed > 0) match.players_needed -= 1;
        return res.json({ success: true, updatedQueue: match.current_queue });
      }
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to join' });
  }
});

// Create game endpoint
app.post('/api/queues/create', (req, res) => {
  const { location_name, sport, max_capacity, players_needed } = req.body;
  
  const newCustomMatchRecord = {
    id: localMockLocations.length + 1,
    location_name,
    sport,
    current_queue: 1,
    max_capacity,
    popularity_score: 50,
    players_needed: Math.max(0, players_needed - 1),
    match_status: ` Custom room opened for ${sport}.`
  };

  localMockLocations.push(newCustomMatchRecord);
  res.json({ success: true, item: newCustomMatchRecord });
});

// Get weather endpoint
app.get('/api/weather', async (req, res) => {
  const { lat, lon } = req.query;
  const apiKey = process.env.WEATHER_API_KEY;
  
  if (!apiKey || apiKey === "placeholder-weather-key") {
    return res.json({ temp: 72, condition: "Clear (Mock)", humidity: 45, playable: true });
  }
  try {
    const response = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=imperial&appid=${apiKey}`);
    const data = await response.json();
    res.json({ temp: data.main.temp, condition: data.weather[0].main, humidity: data.main.humidity, playable: true });
  } catch (err) {
    res.status(500).json({ error: 'Weather API failed' });
  }
});

// Catch-all route
app.get('/*all', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});