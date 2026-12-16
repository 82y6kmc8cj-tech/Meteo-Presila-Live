import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { WeatherRecord, MeteorologicalSeason, SeasonalSummary } from '../types';
import { calculateSeasonalSummaries, calculateMultiYearSeasonalSummaries, SEASONS_CONFIG } from '../data/seasonalAnalysis';
import { 
  TrendingUp, 
  Thermometer, 
  Flame, 
  Snowflake, 
  Calendar, 
  Filter, 
  Info, 
  ArrowUpRight, 
  ArrowDownRight, 
  Layers, 
  Sparkles,
  BarChart2
} from 'lucide-react';

interface SeasonalThermalAnomaliesD3Props {
  records: WeatherRecord[];
}

type AnomalyViewMode = 'all' | 'Inverno' | 'Primavera' | 'Estate' | 'Autunno' | 'Annuale';

interface SeasonalAnomalyPoint {
  year: number;
  season: string;
  seasonLabel: string;
  observedTemp: number;
  baselineTemp: number;
  anomaly: number;
  color: string;
}

export const SeasonalThermalAnomaliesD3: React.FC<SeasonalThermalAnomaliesD3Props> = ({ records }) => {
  const [activeView, setActiveView] = useState<AnomalyViewMode>('all');
  const [hoveredPoint, setHoveredPoint] = useState<SeasonalAnomalyPoint | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // 1. Calculate seasonal summaries for each year
  const seasonalSummaries = useMemo(() => {
    return calculateSeasonalSummaries(records);
  }, [records]);

  // 2. Multi-year baseline (2021-2026) for each season
  const multiYearSummaries = useMemo(() => {
    return calculateMultiYearSeasonalSummaries(seasonalSummaries);
  }, [seasonalSummaries]);

  // Baseline dictionary for quick lookup: { 'Inverno': 8.4, 'Primavera': 13.2, ... }
  const baselines = useMemo(() => {
    const map: Record<string, number> = {};
    multiYearSummaries.forEach(m => {
      map[m.season] = m.avgTemp;
    });

    // Overall annual baseline
    const years = [2021, 2022, 2023, 2024, 2025, 2026];
    const annualTemps = years.map(yr => {
      const validRecords = records.filter(r => r.year === yr && r.tMedia !== null && r.tMedia !== undefined && !isNaN(r.tMedia));
      return validRecords.length > 0
        ? validRecords.reduce((acc, r) => acc + r.tMedia!, 0) / validRecords.length
        : 0;
    }).filter(t => t > 0);
    
    map['Annuale'] = annualTemps.length > 0
      ? Number((annualTemps.reduce((a, b) => a + b, 0) / annualTemps.length).toFixed(2))
      : 14.5;

    return map;
  }, [multiYearSummaries, records]);

  // 3. Complete dataset of anomalies per year and season
  const anomalyDataset = useMemo<SeasonalAnomalyPoint[]>(() => {
    const points: SeasonalAnomalyPoint[] = [];
    const years = [2021, 2022, 2023, 2024, 2025, 2026];

    // Seasonal points
    seasonalSummaries.forEach(s => {
      const baseline = baselines[s.season] || s.avgTemp;
      const anomaly = Number((s.avgTemp - baseline).toFixed(2));
      const cfg = SEASONS_CONFIG.find(c => c.season === s.season);
      points.push({
        year: s.year,
        season: s.season,
        seasonLabel: `${s.season} ${s.year}`,
        observedTemp: s.avgTemp,
        baselineTemp: baseline,
        anomaly,
        color: cfg ? cfg.color : '#38bdf8'
      });
    });

    // Annual points
    years.forEach(yr => {
      const validRecords = records.filter(r => r.year === yr && r.tMedia !== null && r.tMedia !== undefined && !isNaN(r.tMedia));
      if (validRecords.length === 0) return;
      const observedTemp = Number((validRecords.reduce((acc, r) => acc + r.tMedia!, 0) / validRecords.length).toFixed(2));
      const baseline = baselines['Annuale'] || observedTemp;
      const anomaly = Number((observedTemp - baseline).toFixed(2));
      points.push({
        year: yr,
        season: 'Annuale',
        seasonLabel: `Anno ${yr}`,
        observedTemp,
        baselineTemp: baseline,
        anomaly,
        color: '#a855f7'
      });
    });

    return points;
  }, [seasonalSummaries, baselines, records]);

  // 4. Filtered points based on current view mode
  const currentPoints = useMemo(() => {
    if (activeView === 'all') {
      // Return seasonal points sorted by year and season order
      const seasonOrder: Record<string, number> = {
        'Inverno': 1,
        'Primavera': 2,
        'Estate': 3,
        'Autunno': 4
      };
      return anomalyDataset
        .filter(p => p.season !== 'Annuale')
        .sort((a, b) => a.year !== b.year ? a.year - b.year : (seasonOrder[a.season] || 0) - (seasonOrder[b.season] || 0));
    }
    return anomalyDataset.filter(p => p.season === activeView).sort((a, b) => a.year - b.year);
  }, [anomalyDataset, activeView]);

  // 5. Compute Linear Regression Trend using D3
  const trendStats = useMemo(() => {
    if (currentPoints.length < 2) return { slope: 0, intercept: 0, warmingPerDecade: 0 };
    const xValues = currentPoints.map((_, i) => i);
    const yValues = currentPoints.map(p => p.anomaly);
    const n = xValues.length;

    const sumX = d3.sum(xValues);
    const sumY = d3.sum(yValues);
    const sumXY = d3.sum(xValues.map((x, i) => x * yValues[i]));
    const sumX2 = d3.sum(xValues.map(x => x * x));

    const denom = n * sumX2 - sumX * sumX;
    const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
    const intercept = n > 0 ? (sumY - slope * sumX) / n : 0;

    // Estimate warming per decade (assuming standard step)
    const warmingPerDecade = Number((slope * (activeView === 'all' ? 40 : 10)).toFixed(2));

    return { slope, intercept, warmingPerDecade };
  }, [currentPoints, activeView]);

  // 6. Extreme anomalies overview
  const extremes = useMemo(() => {
    if (currentPoints.length === 0) return { max: null, min: null, avgAnomaly: 0 };
    let max = currentPoints[0];
    let min = currentPoints[0];
    currentPoints.forEach(p => {
      if (p.anomaly > max.anomaly) max = p;
      if (p.anomaly < min.anomaly) min = p;
    });
    const avg = Number((d3.mean(currentPoints, (p: SeasonalAnomalyPoint) => p.anomaly) ?? 0).toFixed(2));
    return { max, min, avgAnomaly: avg };
  }, [currentPoints]);

  // 7. Render D3 Chart
  useEffect(() => {
    if (!svgRef.current || currentPoints.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 30, right: 35, bottom: 55, left: 50 };
    const width = 850;
    const height = 360;
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const g = svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('preserveAspectRatio', 'xMidYMid meet')
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // X Scale (Band scale for bars)
    const xLabels = currentPoints.map(p => 
      activeView === 'all' 
        ? `${p.season.slice(0, 3)} '${String(p.year).slice(-2)}`
        : String(p.year)
    );

    const xScale = d3.scaleBand()
      .domain(xLabels)
      .range([0, innerWidth])
      .padding(0.28);

    // Y Scale (Diverging linear scale centered around 0)
    const minVal = d3.min(currentPoints, (d: SeasonalAnomalyPoint) => d.anomaly) ?? 0;
    const maxVal = d3.max(currentPoints, (d: SeasonalAnomalyPoint) => d.anomaly) ?? 0;
    const maxAbsAnomaly = Math.max(Math.abs(minVal), Math.abs(maxVal), 1.5);
    const yDomain = [-maxAbsAnomaly * 1.2, maxAbsAnomaly * 1.2];

    const yScale = d3.scaleLinear()
      .domain(yDomain)
      .range([innerHeight, 0])
      .nice();

    // Defs for gradients
    const defs = svg.append('defs');

    // Warm anomaly gradient
    const warmGrad = defs.append('linearGradient')
      .attr('id', 'warm-anomaly-grad')
      .attr('x1', '0%').attr('y1', '0%')
      .attr('x2', '0%').attr('y2', '100%');
    warmGrad.append('stop').attr('offset', '0%').attr('stop-color', '#f43f5e');
    warmGrad.append('stop').attr('offset', '100%').attr('stop-color', '#f97316');

    // Cool anomaly gradient
    const coolGrad = defs.append('linearGradient')
      .attr('id', 'cool-anomaly-grad')
      .attr('x1', '0%').attr('y1', '0%')
      .attr('x2', '0%').attr('y2', '100%');
    coolGrad.append('stop').attr('offset', '0%').attr('stop-color', '#0ea5e9');
    coolGrad.append('stop').attr('offset', '100%').attr('stop-color', '#3b82f6');

    // Grid lines
    const yTicks = yScale.ticks(6);
    g.append('g')
      .attr('class', 'grid-lines')
      .selectAll('line')
      .data(yTicks)
      .enter()
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', d => yScale(d))
      .attr('y2', d => yScale(d))
      .attr('stroke', d => d === 0 ? '#525252' : '#262626')
      .attr('stroke-width', d => d === 0 ? 1.5 : 1)
      .attr('stroke-dasharray', d => d === 0 ? 'none' : '3 3');

    // Zero Reference Line Highlight with Tag
    const zeroY = yScale(0);
    g.append('text')
      .attr('x', innerWidth - 5)
      .attr('y', zeroY - 6)
      .attr('text-anchor', 'end')
      .attr('fill', '#a3a3a3')
      .attr('font-size', '10px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .text('Media 2021-2026 (0.0°C)');

    // Bars
    g.selectAll<SVGRectElement, SeasonalAnomalyPoint>('.anomaly-bar')
      .data(currentPoints)
      .enter()
      .append('rect')
      .attr('class', 'anomaly-bar')
      .attr('x', (_, i) => xScale(xLabels[i]) || 0)
      .attr('width', xScale.bandwidth())
      .attr('y', (d: SeasonalAnomalyPoint) => d.anomaly >= 0 ? yScale(d.anomaly) : zeroY)
      .attr('height', (d: SeasonalAnomalyPoint) => Math.abs(yScale(d.anomaly) - zeroY))
      .attr('rx', 4)
      .attr('fill', (d: SeasonalAnomalyPoint) => d.anomaly >= 0 ? 'url(#warm-anomaly-grad)' : 'url(#cool-anomaly-grad)')
      .attr('stroke', (d: SeasonalAnomalyPoint) => d.anomaly >= 0 ? '#fb7185' : '#60a5fa')
      .attr('stroke-width', 1)
      .attr('opacity', 0.88)
      .style('cursor', 'pointer')
      .style('transition', 'opacity 0.2s, transform 0.2s')
      .on('mouseenter', function (event: MouseEvent, d: SeasonalAnomalyPoint) {
        d3.select(this as SVGRectElement).attr('opacity', 1).attr('stroke-width', 2);
        setHoveredPoint(d);
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          setTooltipPos({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top
          });
        }
      })
      .on('mouseleave', function () {
        d3.select(this as SVGRectElement).attr('opacity', 0.88).attr('stroke-width', 1);
        setHoveredPoint(null);
      });

    // Value Labels over bars
    g.selectAll<SVGTextElement, SeasonalAnomalyPoint>('.anomaly-label')
      .data(currentPoints)
      .enter()
      .append('text')
      .attr('class', 'anomaly-label')
      .attr('x', (_, i) => (xScale(xLabels[i]) || 0) + xScale.bandwidth() / 2)
      .attr('y', (d: SeasonalAnomalyPoint) => d.anomaly >= 0 ? yScale(d.anomaly) - 6 : yScale(d.anomaly) + 14)
      .attr('text-anchor', 'middle')
      .attr('fill', (d: SeasonalAnomalyPoint) => d.anomaly >= 0 ? '#fca5a5' : '#93c5fd')
      .attr('font-size', '10px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .text((d: SeasonalAnomalyPoint) => `${d.anomaly > 0 ? '+' : ''}${d.anomaly.toFixed(1)}°`);

    // Spline curve connecting anomaly centers
    const lineGenerator = d3.line<SeasonalAnomalyPoint>()
      .x((_, i) => (xScale(xLabels[i]) || 0) + xScale.bandwidth() / 2)
      .y(d => yScale(d.anomaly))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(currentPoints)
      .attr('fill', 'none')
      .attr('stroke', '#fbbf24')
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '4 3')
      .attr('opacity', 0.75)
      .attr('d', lineGenerator);

    // Linear trend line
    if (currentPoints.length >= 2) {
      const x0 = (xScale(xLabels[0]) || 0) + xScale.bandwidth() / 2;
      const x1 = (xScale(xLabels[xLabels.length - 1]) || 0) + xScale.bandwidth() / 2;
      const y0 = yScale(trendStats.intercept);
      const y1 = yScale(trendStats.slope * (currentPoints.length - 1) + trendStats.intercept);

      g.append('line')
        .attr('x1', x0)
        .attr('y1', y0)
        .attr('x2', x1)
        .attr('y2', y1)
        .attr('stroke', '#a855f7')
        .attr('stroke-width', 2.5)
        .attr('stroke-dasharray', '6 3')
        .attr('opacity', 0.85);
    }

    // X Axis
    const xAxis = d3.axisBottom(xScale).tickSize(0);
    g.append('g')
      .attr('class', 'x-axis')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .selectAll('text')
      .attr('fill', '#d4d4d4')
      .attr('font-size', activeView === 'all' ? '9px' : '11px')
      .attr('dy', '1.2em')
      .style('font-weight', '500');

    // Y Axis
    const yAxis = d3.axisLeft(yScale)
      .ticks(6)
      .tickFormat((d) => `${Number(d) > 0 ? '+' : ''}${d}°C`);

    g.append('g')
      .attr('class', 'y-axis')
      .call(yAxis)
      .selectAll('text')
      .attr('fill', '#a3a3a3')
      .attr('font-size', '10px')
      .attr('font-family', 'monospace');

    // Axis line removals
    g.select('.domain').remove();
    g.selectAll('.x-axis .domain').remove();
    g.selectAll('.y-axis .domain').remove();

  }, [currentPoints, activeView, trendStats]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Section Header */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-neutral-900 via-neutral-900 to-neutral-950 border border-neutral-800 space-y-4 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                D3.JS CLIMATE VISUALIZATION
              </span>
              <span className="text-xs text-neutral-400 font-mono">
                Baseline Climatologica: <strong>2021-2026</strong>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-neutral-100 tracking-tight flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-amber-400" />
              <span>Trend Multiennale delle Anomalie Termiche Stagionali</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 max-w-3xl leading-relaxed">
              Visualizzazione interattiva D3.js dello scostamento della temperatura media stagionale (°C) rispetto alla media climatologica 
              registrata a Casole Bruzio (650 m s.l.m.) nel periodo di riferimento 2021-2026.
            </p>
          </div>

          {/* Quick Filter Buttons */}
          <div className="flex flex-wrap gap-1.5 bg-neutral-950/80 p-1 rounded-xl border border-neutral-800 self-start">
            {[
              { id: 'all', label: 'Tutte le Stagioni' },
              { id: 'Inverno', label: 'Inverno (DJF)' },
              { id: 'Primavera', label: 'Primavera (MAM)' },
              { id: 'Estate', label: 'Estate (JJA)' },
              { id: 'Autunno', label: 'Autunno (SON)' },
              { id: 'Annuale', label: 'Media Annuale' }
            ].map(btn => (
              <button
                key={btn.id}
                onClick={() => setActiveView(btn.id as AnomalyViewMode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeView === btn.id
                    ? 'bg-amber-500 text-neutral-950 font-bold shadow-md shadow-amber-500/20'
                    : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4 Statistical KPI Pills */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {/* Baseline Multi-Year */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-neutral-800/80 space-y-1">
            <span className="text-[11px] text-neutral-400 block flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-400" />
              Baseline {activeView === 'all' ? 'Climatologica' : activeView}
            </span>
            <div className="text-xl font-black text-neutral-100 font-mono">
              {activeView === 'all' 
                ? `${baselines['Annuale'] || 14.5}°C`
                : `${baselines[activeView] || 0}°C`
              }
            </div>
            <span className="text-[10px] text-neutral-500 block">Media di riferimento (2021-2026)</span>
          </div>

          {/* Anomalia Più Calda */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-rose-500/30 space-y-1">
            <span className="text-[11px] text-rose-400 block flex items-center gap-1.5 font-medium">
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              Massima Anomalia Calda
            </span>
            <div className="text-xl font-black text-rose-400 font-mono flex items-center gap-1">
              <span>{extremes.max ? `+${extremes.max.anomaly.toFixed(2)}°C` : 'N/D'}</span>
              <ArrowUpRight className="w-4 h-4 text-rose-400" />
            </div>
            <span className="text-[10px] text-neutral-400 block truncate">
              {extremes.max ? `${extremes.max.seasonLabel} (${extremes.max.observedTemp}°C)` : '—'}
            </span>
          </div>

          {/* Anomalia Più Fredda */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-cyan-500/30 space-y-1">
            <span className="text-[11px] text-cyan-400 block flex items-center gap-1.5 font-medium">
              <Snowflake className="w-3.5 h-3.5 text-cyan-400" />
              Massima Anomalia Fredda
            </span>
            <div className="text-xl font-black text-cyan-400 font-mono flex items-center gap-1">
              <span>{extremes.min ? `${extremes.min.anomaly.toFixed(2)}°C` : 'N/D'}</span>
              <ArrowDownRight className="w-4 h-4 text-cyan-400" />
            </div>
            <span className="text-[10px] text-neutral-400 block truncate">
              {extremes.min ? `${extremes.min.seasonLabel} (${extremes.min.observedTemp}°C)` : '—'}
            </span>
          </div>

          {/* Trend di Riscaldamento D3 */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-purple-500/30 space-y-1">
            <span className="text-[11px] text-purple-400 block flex items-center gap-1.5 font-medium">
              <TrendingUp className="w-3.5 h-3.5 text-purple-400" />
              Trend Lineare D3
            </span>
            <div className="text-xl font-black text-purple-300 font-mono">
              {trendStats.warmingPerDecade > 0 ? `+${trendStats.warmingPerDecade}` : trendStats.warmingPerDecade}°C
            </div>
            <span className="text-[10px] text-neutral-500 block">Stima trend per decennio</span>
          </div>
        </div>
      </div>

      {/* Main D3 Chart Canvas Card */}
      <div 
        ref={containerRef}
        className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4 relative shadow-lg overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800/80 pb-3">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-neutral-100">
              Grafico D3.js: Scostamento Termico Divergente (°C)
            </h3>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300 font-mono">
              {currentPoints.length} rilievi
            </span>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-gradient-to-r from-rose-500 to-orange-500 inline-block"></span>
              <span className="text-neutral-300">Anomalia Positiva (Più Caldo)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-gradient-to-r from-sky-500 to-blue-600 inline-block"></span>
              <span className="text-neutral-300">Anomalia Negativa (Più Freddo)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-purple-400 inline-block border-t border-dashed"></span>
              <span className="text-purple-300 font-mono">Trend Lineare D3</span>
            </span>
          </div>
        </div>

        {/* SVG Wrapper */}
        <div className="w-full overflow-x-auto">
          <svg
            ref={svgRef}
            className="w-full h-auto min-h-[300px] max-h-[380px]"
          />
        </div>

        {/* Tooltip Overlay */}
        {hoveredPoint && tooltipPos && (
          <div
            className="absolute z-20 pointer-events-none p-3 rounded-xl bg-neutral-950/95 border border-neutral-700 shadow-2xl text-xs space-y-1.5 animate-in fade-in duration-150"
            style={{
              left: `${Math.min(tooltipPos.x + 15, (containerRef.current?.clientWidth || 800) - 220)}px`,
              top: `${Math.max(tooltipPos.y - 70, 10)}px`,
              width: '210px'
            }}
          >
            <div className="flex items-center justify-between border-b border-neutral-800 pb-1">
              <span className="font-bold text-neutral-100">{hoveredPoint.seasonLabel}</span>
              <span className={`px-1.5 py-0.2 rounded font-mono font-bold text-[10px] ${
                hoveredPoint.anomaly >= 0 ? 'bg-rose-500/20 text-rose-300' : 'bg-blue-500/20 text-blue-300'
              }`}>
                {hoveredPoint.anomaly > 0 ? '+' : ''}{hoveredPoint.anomaly.toFixed(2)}°C
              </span>
            </div>

            <div className="space-y-0.5 text-[11px] text-neutral-300">
              <div className="flex justify-between">
                <span className="text-neutral-500">Temperatura Osservata:</span>
                <strong className="text-neutral-100 font-mono">{hoveredPoint.observedTemp}°C</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Media 2021-2026:</span>
                <span className="text-neutral-400 font-mono">{hoveredPoint.baselineTemp}°C</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Scostamento Relativo:</span>
                <span className={`font-mono font-bold ${hoveredPoint.anomaly >= 0 ? 'text-rose-400' : 'text-blue-400'}`}>
                  {hoveredPoint.anomaly > 0 ? '+' : ''}{hoveredPoint.anomaly.toFixed(2)} °C
                </span>
              </div>
            </div>

            <div className="text-[10px] text-neutral-400 pt-1 border-t border-neutral-800/80">
              {hoveredPoint.anomaly > 1.0 ? '🔴 Forte anomalia termica positiva' :
               hoveredPoint.anomaly < -1.0 ? '🔵 Marcata anomalia termica negativa' :
               '⚪ In linea con il regime termico locale'}
            </div>
          </div>
        )}
      </div>

      {/* Climatological Anomaly Heatmap Matrix */}
      <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-4 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-400" />
              <span>Matrice Climatologica delle Anomalie Termiche (2021 - 2026)</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Quadro sinottico per stagione e anno: ogni cella indica lo scostamento rispetto alla media del quinquennio.
            </p>
          </div>
        </div>

        {/* Matrix Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-800 text-neutral-400 font-mono">
                <th className="py-2 px-3 font-semibold">Stagione / Anno</th>
                {[2021, 2022, 2023, 2024, 2025, 2026].map(yr => (
                  <th key={yr} className="py-2 px-3 text-center font-bold text-neutral-200">{yr}</th>
                ))}
                <th className="py-2 px-3 text-center font-semibold text-neutral-400">Media 21-26</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60 font-mono">
              {(['Inverno', 'Primavera', 'Estate', 'Autunno'] as MeteorologicalSeason[]).map(season => {
                const baseline = baselines[season] || 0;
                return (
                  <tr key={season} className="hover:bg-neutral-800/30 transition-colors">
                    <td className="py-3 px-3 font-bold text-neutral-200 flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${
                        season === 'Inverno' ? 'bg-sky-400' :
                        season === 'Primavera' ? 'bg-emerald-400' :
                        season === 'Estate' ? 'bg-amber-400' : 'bg-orange-400'
                      }`} />
                      <span>{season}</span>
                    </td>
                    {[2021, 2022, 2023, 2024, 2025, 2026].map(yr => {
                      const item = anomalyDataset.find(p => p.year === yr && p.season === season);
                      if (!item) {
                        return (
                          <td key={yr} className="py-3 px-3 text-center text-neutral-600">—</td>
                        );
                      }
                      const val = item.anomaly;
                      // Color cell background based on anomaly
                      let bgClass = 'bg-neutral-950/60 text-neutral-300';
                      if (val >= 1.5) bgClass = 'bg-rose-500/25 text-rose-300 border border-rose-500/30';
                      else if (val > 0.3) bgClass = 'bg-rose-500/10 text-rose-400';
                      else if (val <= -1.5) bgClass = 'bg-blue-600/25 text-blue-200 border border-blue-500/30';
                      else if (val < -0.3) bgClass = 'bg-blue-500/10 text-blue-400';

                      return (
                        <td key={yr} className="py-3 px-3 text-center">
                          <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${bgClass}`}>
                            {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}°
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-3 px-3 text-center font-bold text-neutral-400">
                      {baseline.toFixed(1)}°C
                    </td>
                  </tr>
                );
              })}

              {/* Annual Row */}
              <tr className="bg-neutral-950/80 font-bold border-t border-neutral-700/80">
                <td className="py-3 px-3 text-purple-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-purple-400" />
                  <span>Media Annuale</span>
                </td>
                {[2021, 2022, 2023, 2024, 2025, 2026].map(yr => {
                  const item = anomalyDataset.find(p => p.year === yr && p.season === 'Annuale');
                  if (!item) return <td key={yr} className="py-3 px-3 text-center text-neutral-600">—</td>;
                  const val = item.anomaly;
                  return (
                    <td key={yr} className="py-3 px-3 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black ${
                        val > 0 ? 'text-rose-400' : 'text-blue-400'
                      }`}>
                        {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}°
                      </span>
                    </td>
                  );
                })}
                <td className="py-3 px-3 text-center text-purple-300">
                  {(baselines['Annuale'] || 14.5).toFixed(1)}°C
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
