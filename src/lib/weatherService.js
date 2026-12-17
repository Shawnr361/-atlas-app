/**
 * Fetches live weather for where Tee is (Kaduna unless changed) using the free
 * Open-Meteo API. No API key required. Returns { temp, condition, comment, vizType, place } or null.
 */
import { getUserLocation } from '@/lib/userLocation';

export async function getWeatherContext() {
  try {
    const loc = await getUserLocation();
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=temperature_2m,weather_code`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const temp = Math.round(data?.current?.temperature_2m ?? 0);
    const code = data?.current?.weather_code ?? 0;
    return { temp, place: loc.name, ...interpretWeather(code) };
  } catch {
    return null;
  }
}

/**
 * Make a weather scene follow the time of day: a clear-sky "sun" render at
 * night becomes a moon-and-stars scene instead. hour is 0–23 local.
 */
export function nightAwareViz(vizType, hour) {
  const isNight = hour < 6 || hour >= 18;
  if (isNight && vizType === 'weather-sun') return 'weather-moon';
  return vizType;
}

function interpretWeather(code) {
  if (code === 0) return { condition: 'clear', comment: "Skies are clear out there — looking sharp.", vizType: 'weather-sun' };
  if (code >= 1 && code <= 3) return { condition: 'partly cloudy', comment: 'A few clouds drifting by, nothing dramatic.', vizType: 'weather-cloud' };
  if (code >= 45 && code <= 48) return { condition: 'foggy', comment: "It's a bit hazy and foggy out there.", vizType: 'weather-cloud' };
  if ((code >= 51 && code <= 57) || (code >= 61 && code <= 67) || (code >= 80 && code <= 82))
    return { condition: 'rainy', comment: 'Rain is falling — you might want an umbrella.', vizType: 'weather-rain' };
  if (code >= 95) return { condition: 'stormy', comment: "Storm's rolling through — stay safe.", vizType: 'weather-storm' };
  if (code >= 71 && code <= 86) return { condition: 'cold', comment: 'Quite chilly out there.', vizType: 'weather-cloud' };
  return { condition: 'mild', comment: "Weather's looking decent.", vizType: 'weather-sun' };
}