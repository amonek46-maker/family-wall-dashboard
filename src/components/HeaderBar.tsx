'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Lock,
  Unlock,
  Sun,
  Moon,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  X,
} from 'lucide-react';

interface HeaderBarProps {
  isLocked: boolean;
  onToggleLock: () => void;
  onStartScreensaver: () => void;
}

type WeatherResponse = {
  current?: {
    temperature_2m: number;
    weather_code: number;
  };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
};

function getWeatherDescription(code: number) {
  if (code === 0) return 'Clear';
  if (code === 1) return 'Mostly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow';
  if (code >= 95) return 'Thunderstorm';
  return 'Variable conditions';
}

function WeatherIcon({ code, className }: { code: number; className: string }) {
  if (code === 0) return <Sun className={className} aria-hidden="true" />;
  if (code === 1 || code === 2) return <CloudSun className={className} aria-hidden="true" />;
  if (code === 3) return <Cloud className={className} aria-hidden="true" />;
  if (code === 45 || code === 48) return <CloudFog className={className} aria-hidden="true" />;
  if (code >= 51 && code <= 57) return <CloudDrizzle className={className} aria-hidden="true" />;
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain className={className} aria-hidden="true" />;
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return <CloudSnow className={className} aria-hidden="true" />;
  }
  if (code >= 95) return <CloudLightning className={className} aria-hidden="true" />;
  return <CloudSun className={className} aria-hidden="true" />;
}

function formatForecastDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export function HeaderBar({ isLocked, onToggleLock, onStartScreensaver }: HeaderBarProps) {
  const [now, setNow] = useState<Date | null>(null);
  const [showForecast, setShowForecast] = useState(false);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const lat = process.env.NEXT_PUBLIC_LATITUDE || '39.6873';
  const lon = process.env.NEXT_PUBLIC_LONGITUDE || '-74.2565';

  const { data: weather } = useQuery<WeatherResponse>({
    queryKey: ['weather', lat, lon],
    queryFn: async () => {
      const base = ['https:/', 'api.' + 'open-meteo.com', 'v1', 'forecast'].join('/');
      const res = await fetch(
        `${base}?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&forecast_days=7&timezone=auto`
      );
      if (!res.ok) throw new Error('Weather fetch failed');
      return (await res.json()) as WeatherResponse;
    },
    refetchInterval: 1000 * 60 * 15,
  });

  const temp = weather?.current?.temperature_2m;
  const daily = weather?.daily;
  const forecastDays = daily?.time.map((date, index) => ({
    date,
    code: daily.weather_code[index],
    high: daily.temperature_2m_max[index],
    low: daily.temperature_2m_min[index],
  })) || [];
  return (
    <>
      <header className="flex items-center justify-between px-5 py-4 bg-white/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="flex items-baseline gap-4">
          <div className="text-5xl font-extrabold text-stone-800 tracking-tight">
            {now ? now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '--:--'}
          </div>
          <div className="text-stone-500 text-xl font-medium">
            {now ? now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) : ''}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {temp !== undefined && weather?.current && (
            <button
              type="button"
              onClick={() => setShowForecast(true)}
              aria-label={`Show 7-day forecast. Current weather: ${getWeatherDescription(weather.current.weather_code)}, ${Math.round(temp)} degrees Fahrenheit`}
              className="flex items-center gap-2.5 bg-[#FAF8F5] hover:bg-stone-100 px-5 py-3 rounded-2xl border border-stone-200 shadow-xs transition"
            >
              <WeatherIcon code={weather.current.weather_code} className="w-6 h-6 text-amber-500" />
              <span className="text-2xl font-bold text-stone-800">{Math.round(temp)}°F</span>
            </button>
          )}

          <button
            onClick={onStartScreensaver}
            title="Sleep Screen"
            className="p-3.5 bg-[#FAF8F5] hover:bg-stone-100 text-stone-600 rounded-2xl border border-stone-200 transition"
          >
            <Moon className="w-6 h-6" />
          </button>

          <button
            onClick={onToggleLock}
            className={`flex items-center gap-2 px-5 py-3.5 rounded-2xl font-bold text-lg border transition shadow-xs ${
              isLocked
                ? 'bg-[#FAF8F5] text-stone-600 border-stone-200 hover:bg-stone-100'
                : 'bg-[#E07A5F] text-white border-[#E07A5F]'
            }`}
          >
            {isLocked ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
            {isLocked ? 'Locked' : 'Parent Mode'}
          </button>
        </div>
      </header>

      {showForecast && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="weather-forecast-title"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-stone-200 shadow-xl p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 id="weather-forecast-title" className="text-2xl font-extrabold text-stone-800">
                  7-day forecast
                </h2>
                {weather?.current && (
                  <p className="mt-1 text-stone-500">
                    Now: {getWeatherDescription(weather.current.weather_code)}, {Math.round(weather.current.temperature_2m)}°F
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowForecast(false)}
                aria-label="Close forecast"
                className="p-2 rounded-xl text-stone-500 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {forecastDays.length > 0 ? (
              <ul className="divide-y divide-stone-100">
                {forecastDays.map((day) => {
                  return (
                    <li key={day.date} className="flex items-center gap-3 py-3">
                      <span className="w-24 shrink-0 font-bold text-stone-700">{formatForecastDate(day.date)}</span>
                      <WeatherIcon code={day.code} className="w-5 h-5 shrink-0 text-amber-500" />
                      <span className="flex-1 text-sm text-stone-600">{getWeatherDescription(day.code)}</span>
                      <span className="font-bold text-stone-800">
                        {Math.round(day.high)}° <span className="font-medium text-stone-400">{Math.round(day.low)}°</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-6 text-center text-stone-500">Forecast data is not available right now.</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
