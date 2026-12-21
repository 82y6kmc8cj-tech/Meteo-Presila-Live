import { WeatherNewsItem, NewsCategory } from '../types';
import { WEATHER_NEWS_ARTICLES } from '../data/weatherNewsData';

export interface ExternalNewsArticle {
  id: string;
  title: string;
  summary: string;
  source: string;
  sourceUrl?: string;
  publishedAt: string;
  date: string;
  category: 'italia' | 'europa' | 'clima_copernicus' | 'tutte';
  regionBadge?: string;
  badgeColor?: string;
}

const EXTERNAL_NEWS_CACHE_KEY = 'presila_external_news_cache_v2';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minuti

export async function fetchExternalNews(force = false): Promise<ExternalNewsArticle[]> {
  // 1. Prova a leggere da localStorage per caricamento istantaneo
  if (!force) {
    try {
      const cachedRaw = localStorage.getItem(EXTERNAL_NEWS_CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && Array.isArray(parsed.articles) && parsed.articles.length > 0) {
          const age = Date.now() - (parsed.timestamp || 0);
          if (age < CACHE_TTL_MS) {
            return parsed.articles;
          }
        }
      }
    } catch {
      // Ignora e procedi con la fetch
    }
  }

  // 2. Chiamata al server proxy RSS /api/external-news
  try {
    const res = await fetch(`/api/external-news?force=${force ? 'true' : 'false'}&_t=${Date.now()}`, {
      cache: 'no-store'
    });
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        try {
          localStorage.setItem(EXTERNAL_NEWS_CACHE_KEY, JSON.stringify({
            timestamp: Date.now(),
            articles: data
          }));
        } catch {
          // localStorage pieno o non disponibile
        }
        return data;
      }
    }
  } catch (err) {
    console.warn('Errore nel recupero notizie esterne da server proxy:', err);
  }

  // 3. Fallback: dataset curato verificato (Copernicus, ECMWF, Calabria)
  const fallbackArticles: ExternalNewsArticle[] = WEATHER_NEWS_ARTICLES.map((a) => {
    const isPresila = a.category === 'presila' || a.category === 'agrometeo' || a.category === 'sila';
    const isClima = a.category === 'scenari' || a.category === 'clima';
    return {
      id: a.id,
      title: a.title,
      summary: a.summary,
      source: a.authorOrSource || 'Copernicus Climate (C3S) / ECMWF',
      sourceUrl: a.sourceUrl || 'https://climate.copernicus.eu/',
      publishedAt: a.publishedAt,
      date: a.date || new Date().toISOString().slice(0, 10),
      category: isPresila ? 'italia' : isClima ? 'clima_copernicus' : 'europa',
      regionBadge: isPresila ? 'Italia & Presila' : isClima ? 'Copernicus & Clima' : 'Europa',
      badgeColor: a.badgeColor || 'blue'
    };
  });

  return fallbackArticles;
}

export async function fetchWeatherNews(): Promise<WeatherNewsItem[]> {
  try {
    const res = await fetch(`/api/weather-news?_t=${Date.now()}`, {
      cache: 'no-store'
    });
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    }
  } catch (err) {
    console.warn('Uso del dataset locale di notizie meteo:', err);
  }
  return WEATHER_NEWS_ARTICLES;
}

export function filterNewsByCategory(articles: WeatherNewsItem[], category: NewsCategory | string): WeatherNewsItem[] {
  if (category === 'tutte' || category === 'ALL' || (category as string) === 'TUTTE') return articles;
  return articles.filter(a => a.category === category);
}

export function searchNews(articles: WeatherNewsItem[], query: string): WeatherNewsItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return articles;
  return articles.filter(a => 
    a.title.toLowerCase().includes(q) ||
    a.summary.toLowerCase().includes(q) ||
    a.content.toLowerCase().includes(q) ||
    (a.relatedLocation && a.relatedLocation.toLowerCase().includes(q)) ||
    a.tags.some(t => t.toLowerCase().includes(q))
  );
}
