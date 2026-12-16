import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  getMonthlyClimateTimeline,
  getAnnualClimateTimeline,
  getClimateCorrelations,
  computePearsonCorrelation
} from '../data/climateIndicesTimeline';
import { ClimateTimelinePoint, ClimateCorrelationResult } from '../types';
import {
  LineChart,
  Activity,
  Layers,
  Info,
  TrendingUp,
  Globe,
  Sliders,
  Calendar,
  Sparkles,
  ArrowRight,
  Maximize2
} from 'lucide-react';

export const AdvancedClimateD3Chart: React.FC = () => {
  const [viewMode, setViewMode] = useState<'annual' | 'monthly'>('annual');
  const [selectedCorrelationIndex, setSelectedCorrelationIndex] = useState<'ENSO' | 'NAO' | 'AO'>('ENSO');

  // Series visibility toggles
  const [showCasole, setShowCasole] = useState<boolean>(true);
  const [showEnso, setShowEnso] = useState<boolean>(true);
  const [showNao, setShowNao] = useState<boolean>(true);
  const [showAo, setShowAo] = useState<boolean>(true);

  // Hovered data point for detail card
  const [hoveredPoint, setHoveredPoint] = useState<ClimateTimelinePoint | null>(null);

  // D3 SVG Container Refs
  const timelineSvgRef = useRef<SVGSVGElement | null>(null);
  const timelineContainerRef = useRef<HTMLDivElement | null>(null);
  const scatterSvgRef = useRef<SVGSVGElement | null>(null);
  const scatterContainerRef = useRef<HTMLDivElement | null>(null);

  // Data series
  const annualData = useMemo(() => getAnnualClimateTimeline(), []);
  const monthlyData = useMemo(() => getMonthlyClimateTimeline(), []);

  const activeTimeline = useMemo(() => {
    return viewMode === 'annual' ? annualData : monthlyData;
  }, [viewMode, annualData, monthlyData]);

  const correlations: ClimateCorrelationResult[] = useMemo(() => {
    return getClimateCorrelations(activeTimeline);
  }, [activeTimeline]);

  const activeCorrelation = useMemo(() => {
    return correlations.find(c => c.indexId === selectedCorrelationIndex) || correlations[0];
  }, [correlations, selectedCorrelationIndex]);

  // Render main timeline chart with D3.js
  useEffect(() => {
    if (!timelineSvgRef.current || !timelineContainerRef.current) return;

    const container = timelineContainerRef.current;
    const svg = d3.select(timelineSvgRef.current);
    svg.selectAll('*').remove(); // Clean previous render

    const width = container.clientWidth || 800;
    const height = 440;
    const margin = { top: 40, right: 65, bottom: 50, left: 60 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', '100%')
      .attr('height', height);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Gradients & Defs
    const defs = svg.append('defs');

    // Warm anomaly gradient
    const warmGrad = defs
      .append('linearGradient')
      .attr('id', 'warm-anomaly-grad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    warmGrad.append('stop').attr('offset', '0%').attr('stop-color', '#ef4444').attr('stop-opacity', 0.35);
    warmGrad.append('stop').attr('offset', '100%').attr('stop-color', '#ef4444').attr('stop-opacity', 0.0);

    // Cool anomaly gradient
    const coolGrad = defs
      .append('linearGradient')
      .attr('id', 'cool-anomaly-grad')
      .attr('x1', '0%')
      .attr('y1', '100%')
      .attr('x2', '0%')
      .attr('y2', '0%');
    coolGrad.append('stop').attr('offset', '0%').attr('stop-color', '#3b82f6').attr('stop-opacity', 0.3);
    coolGrad.append('stop').attr('offset', '100%').attr('stop-color', '#3b82f6').attr('stop-opacity', 0.0);

    // X Scale
    const xScale = d3
      .scalePoint<string>()
      .domain(activeTimeline.map(d => d.id))
      .range([0, innerWidth])
      .padding(0.3);

    // Left Y Scale: Anomaly & ENSO in °C (-2.5 to +2.5 or data bounds)
    const minTemp = d3.min(activeTimeline, (d: ClimateTimelinePoint) => Math.min(d.casoleAnomaly, d.ensoIndex)) ?? -1.5;
    const maxTemp = d3.max(activeTimeline, (d: ClimateTimelinePoint) => Math.max(d.casoleAnomaly, d.ensoIndex)) ?? 2.5;
    const yLeftDomain: [number, number] = [Math.floor(minTemp - 0.5), Math.ceil(maxTemp + 0.5)];

    const yLeftScale = d3
      .scaleLinear()
      .domain(yLeftDomain)
      .range([innerHeight, 0])
      .nice();

    // Right Y Scale: NAO & AO (Normalized Standard Deviations, typically -3.0 to +3.0)
    const minIndex = d3.min(activeTimeline, (d: ClimateTimelinePoint) => Math.min(d.naoIndex, d.aoIndex)) ?? -2.5;
    const maxIndex = d3.max(activeTimeline, (d: ClimateTimelinePoint) => Math.max(d.naoIndex, d.aoIndex)) ?? 2.5;
    const yRightScale = d3
      .scaleLinear()
      .domain([Math.floor(minIndex - 0.5), Math.ceil(maxIndex + 0.5)])
      .range([innerHeight, 0])
      .nice();

    // Climate Epoch Shading Bands (2021-2022 La Niña, 2023-2024 El Niño, 2025-2026 Warm)
    if (viewMode === 'monthly') {
      const epoch1End = xScale('2022-12') ?? innerWidth * 0.35;
      const epoch2End = xScale('2024-12') ?? innerWidth * 0.7;

      // La Niña epoch
      g.append('rect')
        .attr('x', 0)
        .attr('y', 0)
        .attr('width', epoch1End)
        .attr('height', innerHeight)
        .attr('fill', '#0284c7')
        .attr('opacity', 0.04);

      // Super El Niño epoch
      g.append('rect')
        .attr('x', epoch1End)
        .attr('y', 0)
        .attr('width', Math.max(0, epoch2End - epoch1End))
        .attr('height', innerHeight)
        .attr('fill', '#ea580c')
        .attr('opacity', 0.05);

      // 2025-2026 epoch
      g.append('rect')
        .attr('x', epoch2End)
        .attr('y', 0)
        .attr('width', Math.max(0, innerWidth - epoch2End))
        .attr('height', innerHeight)
        .attr('fill', '#d97706')
        .attr('opacity', 0.04);
    }

    // Grid lines (horizontal)
    const yGrid = d3
      .axisLeft(yLeftScale)
      .tickSize(-innerWidth)
      .tickFormat(() => '');

    g.append('g')
      .attr('class', 'grid')
      .call(yGrid)
      .selectAll('line')
      .attr('stroke', '#262626')
      .attr('stroke-dasharray', '2,2')
      .attr('stroke-opacity', 0.7);

    // Baseline line (Zero Anomaly / Neutral line)
    const zeroY = yLeftScale(0);
    g.append('line')
      .attr('x1', 0)
      .attr('y1', zeroY)
      .attr('x2', innerWidth)
      .attr('y2', zeroY)
      .attr('stroke', '#737373')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '4,4');

    g.append('text')
      .attr('x', innerWidth - 5)
      .attr('y', zeroY - 6)
      .attr('text-anchor', 'end')
      .attr('fill', '#a3a3a3')
      .attr('font-size', '10px')
      .attr('font-family', 'ui-monospace, monospace')
      .text('Linea Climatica di Riferimento (0.0°C / Neutro)');

    // D3 Line Generators
    const lineCurve = viewMode === 'annual' ? d3.curveMonotoneX : d3.curveCatmullRom.alpha(0.5);

    const casoleLineGen = d3
      .line<ClimateTimelinePoint>()
      .x(d => xScale(d.id) ?? 0)
      .y(d => yLeftScale(d.casoleAnomaly))
      .curve(lineCurve);

    const ensoLineGen = d3
      .line<ClimateTimelinePoint>()
      .x(d => xScale(d.id) ?? 0)
      .y(d => yLeftScale(d.ensoIndex))
      .curve(lineCurve);

    const naoLineGen = d3
      .line<ClimateTimelinePoint>()
      .x(d => xScale(d.id) ?? 0)
      .y(d => yRightScale(d.naoIndex))
      .curve(lineCurve);

    const aoLineGen = d3
      .line<ClimateTimelinePoint>()
      .x(d => xScale(d.id) ?? 0)
      .y(d => yRightScale(d.aoIndex))
      .curve(lineCurve);

    // Area Generator under Casole Anomaly
    if (showCasole) {
      const areaGen = d3
        .area<ClimateTimelinePoint>()
        .x(d => xScale(d.id) ?? 0)
        .y0(zeroY)
        .y1(d => yLeftScale(d.casoleAnomaly))
        .curve(lineCurve);

      g.append('path')
        .datum(activeTimeline)
        .attr('fill', 'url(#warm-anomaly-grad)')
        .attr('d', areaGen);
    }

    // 1. Draw NAO Line
    if (showNao) {
      g.append('path')
        .datum(activeTimeline)
        .attr('fill', 'none')
        .attr('stroke', '#10b981')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '4,2')
        .attr('opacity', 0.85)
        .attr('d', naoLineGen);
    }

    // 2. Draw AO Line
    if (showAo) {
      g.append('path')
        .datum(activeTimeline)
        .attr('fill', 'none')
        .attr('stroke', '#a855f7')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '2,2')
        .attr('opacity', 0.85)
        .attr('d', aoLineGen);
    }

    // 3. Draw ENSO Line
    if (showEnso) {
      g.append('path')
        .datum(activeTimeline)
        .attr('fill', 'none')
        .attr('stroke', '#ef4444')
        .attr('stroke-width', 2.8)
        .attr('opacity', 0.9)
        .attr('d', ensoLineGen);
    }

    // 4. Draw Casole Thermal Anomaly Line (thick amber/gold glow)
    if (showCasole) {
      // Glow filter line
      g.append('path')
        .datum(activeTimeline)
        .attr('fill', 'none')
        .attr('stroke', '#f59e0b')
        .attr('stroke-width', 6)
        .attr('stroke-opacity', 0.2)
        .attr('d', casoleLineGen);

      // Solid line
      g.append('path')
        .datum(activeTimeline)
        .attr('fill', 'none')
        .attr('stroke', '#f59e0b')
        .attr('stroke-width', 3.5)
        .attr('d', casoleLineGen);

      // Points on Casole curve
      g.selectAll<SVGCircleElement, ClimateTimelinePoint>('.casole-dot')
        .data(activeTimeline)
        .enter()
        .append('circle')
        .attr('class', 'casole-dot')
        .attr('cx', (d: ClimateTimelinePoint) => xScale(d.id) ?? 0)
        .attr('cy', (d: ClimateTimelinePoint) => yLeftScale(d.casoleAnomaly))
        .attr('r', viewMode === 'annual' ? 6 : 3.5)
        .attr('fill', (d: ClimateTimelinePoint) => d.casoleAnomaly >= 0 ? '#f59e0b' : '#38bdf8')
        .attr('stroke', '#171717')
        .attr('stroke-width', 2);
    }

    // Axes
    // X Axis
    const xAxisGen = d3.axisBottom(xScale);
    if (viewMode === 'monthly') {
      // Show fewer labels on monthly view to avoid clutter
      xAxisGen.tickValues(
        activeTimeline.filter((_, idx) => idx % 6 === 0 || idx === activeTimeline.length - 1).map(d => d.id)
      );
    }

    const xAxisGroup = g
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxisGen);

    xAxisGroup.selectAll('text')
      .attr('fill', '#a3a3a3')
      .attr('font-size', '11px')
      .attr('font-family', 'ui-monospace, monospace');
    xAxisGroup.selectAll('line').attr('stroke', '#404040');
    xAxisGroup.select('.domain').attr('stroke', '#404040');

    // Left Y Axis (Anomalies in °C)
    const yLeftAxis = d3.axisLeft(yLeftScale).ticks(6).tickFormat(d => {
      const num = Number(d);
      return `${num > 0 ? '+' : ''}${num}°C`;
    });
    const yLeftGroup = g.append('g').call(yLeftAxis);
    yLeftGroup.selectAll('text').attr('fill', '#f59e0b').attr('font-size', '11px').attr('font-family', 'ui-monospace, monospace');
    yLeftGroup.selectAll('line').attr('stroke', '#404040');
    yLeftGroup.select('.domain').attr('stroke', '#404040');

    // Left Axis Label
    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', -45)
      .attr('x', -innerHeight / 2)
      .attr('text-anchor', 'middle')
      .attr('fill', '#f59e0b')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .text('Anomalia Casole & ENSO (°C)');

    // Right Y Axis (NAO / AO σ)
    const yRightAxis = d3.axisRight(yRightScale).ticks(6).tickFormat(d => {
      const num = Number(d);
      return `${num > 0 ? '+' : ''}${num}σ`;
    });
    const yRightGroup = g.append('g').attr('transform', `translate(${innerWidth},0)`).call(yRightAxis);
    yRightGroup.selectAll('text').attr('fill', '#a855f7').attr('font-size', '11px').attr('font-family', 'ui-monospace, monospace');
    yRightGroup.selectAll('line').attr('stroke', '#404040');
    yRightGroup.select('.domain').attr('stroke', '#404040');

    // Right Axis Label
    g.append('text')
      .attr('transform', 'rotate(90)')
      .attr('y', -innerWidth - 48)
      .attr('x', innerHeight / 2)
      .attr('text-anchor', 'middle')
      .attr('fill', '#a855f7')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .text('Indici Normalizzati NAO & AO (Dev. Std σ)');

    // Interactive Overlay & Crosshair
    const crosshair = g
      .append('line')
      .attr('class', 'crosshair')
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3')
      .attr('opacity', 0);

    const highlightCircle = g
      .append('circle')
      .attr('r', 6)
      .attr('fill', '#fbbf24')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 2)
      .attr('opacity', 0);

    const overlay = g
      .append('rect')
      .attr('class', 'overlay')
      .attr('width', innerWidth)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .attr('cursor', 'crosshair');

    overlay.on('pointermove', function (event) {
      const [mouseX] = d3.pointer(event);

      // Find closest point
      let closestPoint = activeTimeline[0];
      let minDistance = Infinity;

      activeTimeline.forEach(point => {
        const px = xScale(point.id) ?? 0;
        const dist = Math.abs(px - mouseX);
        if (dist < minDistance) {
          minDistance = dist;
          closestPoint = point;
        }
      });

      const closestX = xScale(closestPoint.id) ?? 0;
      const closestY = yLeftScale(closestPoint.casoleAnomaly);

      crosshair.attr('x1', closestX).attr('x2', closestX).attr('opacity', 0.8);
      highlightCircle.attr('cx', closestX).attr('cy', closestY).attr('opacity', 1);

      setHoveredPoint(closestPoint);
    });

    overlay.on('pointerleave', function () {
      crosshair.attr('opacity', 0);
      highlightCircle.attr('opacity', 0);
      setHoveredPoint(null);
    });

  }, [activeTimeline, viewMode, showCasole, showEnso, showNao, showAo]);

  // Render D3 Scatter & Linear Regression Plot
  useEffect(() => {
    if (!scatterSvgRef.current || !scatterContainerRef.current) return;

    const container = scatterContainerRef.current;
    const svg = d3.select(scatterSvgRef.current);
    svg.selectAll('*').remove();

    const width = container.clientWidth || 400;
    const height = 280;
    const margin = { top: 25, right: 30, bottom: 45, left: 55 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', '100%')
      .attr('height', height);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xVal = (d: ClimateTimelinePoint) => {
      if (selectedCorrelationIndex === 'ENSO') return d.ensoIndex;
      if (selectedCorrelationIndex === 'NAO') return d.naoIndex;
      return d.aoIndex;
    };
    const yVal = (d: ClimateTimelinePoint) => d.casoleAnomaly;

    const xValues = activeTimeline.map(xVal);
    const yValues = activeTimeline.map(yVal);

    const xMin = d3.min(xValues) ?? -1.5;
    const xMax = d3.max(xValues) ?? 2.5;
    const yMin = d3.min(yValues) ?? -1.5;
    const yMax = d3.max(yValues) ?? 2.5;

    const numXMin = Number(xMin);
    const numXMax = Number(xMax);
    const numYMin = Number(yMin);
    const numYMax = Number(yMax);

    const xScale = d3
      .scaleLinear()
      .domain([Math.floor(numXMin - 0.5), Math.ceil(numXMax + 0.5)])
      .range([0, innerWidth])
      .nice();

    const yScale = d3
      .scaleLinear()
      .domain([Math.floor(numYMin - 0.5), Math.ceil(numYMax + 0.5)])
      .range([innerHeight, 0])
      .nice();

    // Zero guides
    g.append('line')
      .attr('x1', xScale(0))
      .attr('y1', 0)
      .attr('x2', xScale(0))
      .attr('y2', innerHeight)
      .attr('stroke', '#333333')
      .attr('stroke-dasharray', '2,2');

    g.append('line')
      .attr('x1', 0)
      .attr('y1', yScale(0))
      .attr('x2', innerWidth)
      .attr('y2', yScale(0))
      .attr('stroke', '#333333')
      .attr('stroke-dasharray', '2,2');

    // Regression Line y = slope * x + intercept
    const stats = computePearsonCorrelation(xValues, yValues);
    const xDomain = xScale.domain();
    const x0 = Number(xDomain[0]);
    const x1 = Number(xDomain[1]);
    const regPoints: [number, number][] = [
      [x0, stats.slope * x0 + stats.intercept],
      [x1, stats.slope * x1 + stats.intercept]
    ];

    g.append('line')
      .attr('x1', xScale(regPoints[0][0]))
      .attr('y1', yScale(regPoints[0][1]))
      .attr('x2', xScale(regPoints[1][0]))
      .attr('y2', yScale(regPoints[1][1]))
      .attr('stroke', selectedCorrelationIndex === 'ENSO' ? '#ef4444' : selectedCorrelationIndex === 'NAO' ? '#10b981' : '#a855f7')
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '4,2');

    // Scatter circles
    g.selectAll<SVGCircleElement, ClimateTimelinePoint>('.scatter-circle')
      .data(activeTimeline)
      .enter()
      .append('circle')
      .attr('class', 'scatter-circle')
      .attr('cx', (d: ClimateTimelinePoint) => xScale(xVal(d)))
      .attr('cy', (d: ClimateTimelinePoint) => yScale(yVal(d)))
      .attr('r', 4.5)
      .attr('fill', '#f59e0b')
      .attr('stroke', '#171717')
      .attr('stroke-width', 1.5)
      .attr('opacity', 0.85);

    // Axes
    const xAxis = d3.axisBottom(xScale).ticks(5);
    const yAxis = d3.axisLeft(yScale).ticks(5).tickFormat(d => {
      const num = Number(d);
      return `${num > 0 ? '+' : ''}${num}°C`;
    });

    const xAxisG = g.append('g').attr('transform', `translate(0,${innerHeight})`).call(xAxis);
    xAxisG.selectAll('text').attr('fill', '#a3a3a3').attr('font-size', '10px');
    xAxisG.selectAll('line').attr('stroke', '#333');
    xAxisG.select('.domain').attr('stroke', '#333');

    const yAxisG = g.append('g').call(yAxis);
    yAxisG.selectAll('text').attr('fill', '#a3a3a3').attr('font-size', '10px');
    yAxisG.selectAll('line').attr('stroke', '#333');
    yAxisG.select('.domain').attr('stroke', '#333');

    // Labels
    g.append('text')
      .attr('x', innerWidth / 2)
      .attr('y', innerHeight + 35)
      .attr('text-anchor', 'middle')
      .attr('fill', '#a3a3a3')
      .attr('font-size', '10px')
      .text(`Valore Indice ${selectedCorrelationIndex}`);

    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -innerHeight / 2)
      .attr('y', -40)
      .attr('text-anchor', 'middle')
      .attr('fill', '#a3a3a3')
      .attr('font-size', '10px')
      .text('Anomalia Casole (°C)');

  }, [activeTimeline, selectedCorrelationIndex]);

  return (
    <div id="advanced-climate-analysis-view" className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-neutral-900 via-neutral-950 to-neutral-900 border border-neutral-800/80 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold tracking-wide uppercase border border-amber-500/30">
                D3.js Climatology Engine
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-neutral-800 text-neutral-300 text-[11px] font-mono">
                2021 — 2026 Timeline
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
              <LineChart className="w-6 h-6 text-amber-400" />
              Analisi Climatica Avanzata: Correlazioni Teleconnessioni & Anomalie
            </h2>
            <p className="text-neutral-400 text-sm max-w-3xl leading-relaxed">
              Sovrapposizione interattiva in D3 tra le <strong className="text-amber-300">anomalie termiche</strong> registrate a Casole Bruzio (~670m s.l.m.) e le oscillazioni dei tre massimi indici climatici planetari (<strong className="text-rose-400">ENSO El Niño</strong>, <strong className="text-emerald-400">NAO</strong>, <strong className="text-purple-400">AO</strong>).
            </p>
          </div>

          {/* Controls: Resolution & Quick Stats */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-neutral-900 border border-neutral-800 p-1 rounded-xl flex items-center gap-1 shadow-inner">
              <button
                id="btn-climate-annual"
                onClick={() => setViewMode('annual')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'annual'
                    ? 'bg-amber-500 text-neutral-950 font-bold shadow-sm'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Vista Annuale (2021-2026)
              </button>
              <button
                id="btn-climate-monthly"
                onClick={() => setViewMode('monthly')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'monthly'
                    ? 'bg-amber-500 text-neutral-950 font-bold shadow-sm'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Alta Risoluzione (68 Mesi)
              </button>
            </div>
          </div>
        </div>

        {/* Legend and Toggle Switches */}
        <div className="mt-5 pt-4 border-t border-neutral-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-neutral-400 text-[11px] font-semibold uppercase tracking-wider mr-1">
              Serie Visibili:
            </span>

            {/* Casole Anomaly Toggle */}
            <button
              id="toggle-casole"
              onClick={() => setShowCasole(!showCasole)}
              className={`px-3 py-1.5 rounded-lg font-mono flex items-center gap-2 border transition-all cursor-pointer ${
                showCasole
                  ? 'bg-amber-500/10 border-amber-500/50 text-amber-300 shadow-sm shadow-amber-500/10'
                  : 'bg-neutral-900/50 border-neutral-800 text-neutral-500 line-through'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-sm shadow-amber-400" />
              <span>Anomalia Casole Bruzio (°C)</span>
            </button>

            {/* ENSO Toggle */}
            <button
              id="toggle-enso"
              onClick={() => setShowEnso(!showEnso)}
              className={`px-3 py-1.5 rounded-lg font-mono flex items-center gap-2 border transition-all cursor-pointer ${
                showEnso
                  ? 'bg-rose-500/10 border-rose-500/50 text-rose-300 shadow-sm shadow-rose-500/10'
                  : 'bg-neutral-900/50 border-neutral-800 text-neutral-500 line-through'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span>ENSO (Niño 3.4 SST °C)</span>
            </button>

            {/* NAO Toggle */}
            <button
              id="toggle-nao"
              onClick={() => setShowNao(!showNao)}
              className={`px-3 py-1.5 rounded-lg font-mono flex items-center gap-2 border transition-all cursor-pointer ${
                showNao
                  ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-300 shadow-sm shadow-emerald-500/10'
                  : 'bg-neutral-900/50 border-neutral-800 text-neutral-500 line-through'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <span>NAO (Nord Atlantico σ)</span>
            </button>

            {/* AO Toggle */}
            <button
              id="toggle-ao"
              onClick={() => setShowAo(!showAo)}
              className={`px-3 py-1.5 rounded-lg font-mono flex items-center gap-2 border transition-all cursor-pointer ${
                showAo
                  ? 'bg-purple-500/10 border-purple-500/50 text-purple-300 shadow-sm shadow-purple-500/10'
                  : 'bg-neutral-900/50 border-neutral-800 text-neutral-500 line-through'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-purple-400" />
              <span>AO (Oscillazione Artica σ)</span>
            </button>
          </div>

          <div className="text-[11px] text-neutral-500 font-mono flex items-center gap-2">
            <span>Passa il cursore sulla timeline per i dettagli istantanei</span>
          </div>
        </div>
      </div>

      {/* Main D3 Timeline Container */}
      <div className="bg-neutral-950 border border-neutral-800/90 rounded-2xl p-5 shadow-2xl relative">
        {/* Floating Tooltip / Crosshair Detail Card */}
        {hoveredPoint && (
          <div className="absolute top-4 right-4 bg-neutral-900/95 border border-amber-500/40 rounded-xl p-3.5 shadow-2xl backdrop-blur-md z-20 pointer-events-none min-w-[260px] animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2 mb-2">
              <span className="font-bold text-white font-mono text-sm">{hoveredPoint.periodLabel}</span>
              <span className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono ${
                hoveredPoint.casoleAnomaly >= 0 ? 'bg-amber-500/20 text-amber-300' : 'bg-blue-500/20 text-blue-300'
              }`}>
                {hoveredPoint.casoleAnomaly >= 0 ? '+' : ''}{hoveredPoint.casoleAnomaly}°C anomalia
              </span>
            </div>
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-neutral-400">Media Registrata:</span>
                <span className="text-white font-bold">{hoveredPoint.casoleTemp}°C (Rif. {hoveredPoint.casoleBenchmark}°C)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-rose-400">ENSO (Niño 3.4):</span>
                <span className="text-rose-300 font-bold">{hoveredPoint.ensoIndex > 0 ? '+' : ''}{hoveredPoint.ensoIndex}°C</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-400">NAO Index:</span>
                <span className="text-emerald-300 font-bold">{hoveredPoint.naoIndex > 0 ? '+' : ''}{hoveredPoint.naoIndex} σ</span>
              </div>
              <div className="flex justify-between">
                <span className="text-purple-400">AO Index:</span>
                <span className="text-purple-300 font-bold">{hoveredPoint.aoIndex > 0 ? '+' : ''}{hoveredPoint.aoIndex} σ</span>
              </div>
              {hoveredPoint.casoleRain !== undefined && (
                <div className="flex justify-between border-t border-neutral-800 pt-1">
                  <span className="text-cyan-400">Pioggia Cumulata:</span>
                  <span className="text-cyan-300 font-bold">{hoveredPoint.casoleRain} mm</span>
                </div>
              )}
              {hoveredPoint.notableEvent && (
                <div className="border-t border-neutral-800 pt-1 text-[11px] text-amber-200/90 font-sans italic leading-tight">
                  "{hoveredPoint.notableEvent}"
                </div>
              )}
            </div>
          </div>
        )}

        {/* SVG Render Target */}
        <div ref={timelineContainerRef} className="w-full relative">
          <svg ref={timelineSvgRef} className="w-full h-auto overflow-visible" />
        </div>

        {/* Timeline Epoch Labels */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-neutral-900 text-xs">
          <div className="p-2.5 rounded-xl bg-sky-950/20 border border-sky-800/30 text-sky-300 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              <span>2021 — 2022: Era La Niña (Triple-Dip)</span>
            </div>
            <p className="text-[11px] text-neutral-400 leading-snug">
              Prolungata anomalia fredda nel Pacifico con persistenza di NAO fortemente positiva: forti periodi siccitosi invernali e caldo estivo precoce.
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-orange-950/20 border border-orange-800/30 text-orange-300 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-orange-400" />
              <span>2023 — 2024: Nascita & Picco Super El Niño</span>
            </div>
            <p className="text-[11px] text-neutral-400 leading-snug">
              Improvvisa impennata dell'indice Niño 3.4 (+2.0°C). Abbassamento del jet stream con piogge record a Casole (1669.6 mm nel 2023) ed estremi termici globali nel 2024.
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-800/30 text-amber-300 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>2025 — 2026: Calore Tirrenico & El Niño Consolidato</span>
            </div>
            <p className="text-[11px] text-neutral-400 leading-snug">
              Mare Tirreno e Ionio caldissimi (+1.6°C SST) che amplificano l'energia per nubifragi convettivi. Temperature costantemente oltre 1°C sopra la media trentennale.
            </p>
          </div>
        </div>
      </div>

      {/* Correlation Matrix & Scatter Regression Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: D3 Scatter Regression Plot */}
        <div className="lg:col-span-5 bg-neutral-950 border border-neutral-800/90 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-400" />
                Regressione Lineare & Dispersione D3
              </h3>
              <p className="text-xs text-neutral-400">
                Correlazione tra anomalia termica di Casole e l'indice selezionato
              </p>
            </div>
          </div>

          {/* Index Selector Tabs */}
          <div className="flex items-center gap-1.5 bg-neutral-900 p-1 rounded-xl border border-neutral-800">
            {(['ENSO', 'NAO', 'AO'] as const).map(idx => (
              <button
                key={idx}
                id={`btn-scatter-${idx}`}
                onClick={() => setSelectedCorrelationIndex(idx)}
                className={`flex-1 py-1.5 text-xs font-mono font-bold rounded-lg transition-all cursor-pointer ${
                  selectedCorrelationIndex === idx
                    ? idx === 'ENSO'
                      ? 'bg-rose-500 text-white shadow-md'
                      : idx === 'NAO'
                      ? 'bg-emerald-500 text-neutral-950 shadow-md'
                      : 'bg-purple-500 text-white shadow-md'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {idx}
              </button>
            ))}
          </div>

          {/* D3 Scatter Render Target */}
          <div ref={scatterContainerRef} className="w-full relative">
            <svg ref={scatterSvgRef} className="w-full h-auto overflow-visible" />
          </div>

          {/* Regression Formula & Statistical R2 */}
          <div className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 font-mono text-xs space-y-1.5">
            <div className="flex justify-between items-center text-neutral-300">
              <span>Equazione Regressione:</span>
              <span className="text-amber-400 font-bold">
                y = {activeCorrelation.slope > 0 ? '+' : ''}{activeCorrelation.slope}x {activeCorrelation.intercept >= 0 ? '+' : ''}{activeCorrelation.intercept}
              </span>
            </div>
            <div className="flex justify-between items-center text-neutral-300">
              <span>Coefficiente Determ. (R²):</span>
              <span className="text-white font-bold">{(activeCorrelation.rSquared * 100).toFixed(1)}% di varianza spiegata</span>
            </div>
            <div className="flex justify-between items-center text-neutral-300">
              <span>Significatività (p-value):</span>
              <span className="text-emerald-400 font-bold">p &lt; {activeCorrelation.pValue}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Pearson Correlation Cards & Climatological Insight */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {correlations.map(corr => {
              const isSelected = corr.indexId === selectedCorrelationIndex;
              const colorClass =
                corr.indexId === 'ENSO'
                  ? 'text-rose-400 border-rose-500/40 bg-rose-950/10'
                  : corr.indexId === 'NAO'
                  ? 'text-emerald-400 border-emerald-500/40 bg-emerald-950/10'
                  : 'text-purple-400 border-purple-500/40 bg-purple-950/10';

              return (
                <div
                  key={corr.indexId}
                  id={`card-corr-${corr.indexId}`}
                  onClick={() => setSelectedCorrelationIndex(corr.indexId)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? `${colorClass} ring-2 ring-amber-400/50 shadow-lg`
                      : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-mono font-bold uppercase">{corr.name}</span>
                    <span className="text-lg font-mono font-bold text-white">
                      r = {corr.pearsonR > 0 ? '+' : ''}{corr.pearsonR}
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-semibold text-neutral-300">{corr.correlationStrength}</div>
                  {/* Gauge bar */}
                  <div className="mt-2 w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${
                        corr.indexId === 'ENSO'
                          ? 'bg-rose-500'
                          : corr.indexId === 'NAO'
                          ? 'bg-emerald-500'
                          : 'bg-purple-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.abs(corr.pearsonR) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Detailed Scientific Interpretation for Presila */}
          <div className="bg-neutral-950 border border-neutral-800/90 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2 border-b border-neutral-800 pb-3">
              <Globe className="w-5 h-5 text-amber-400" />
              <div>
                <h4 className="text-sm font-bold text-white">
                  Impatto Microclimatico e Sinottico su Casole Bruzio: {activeCorrelation.fullName}
                </h4>
                <p className="text-xs text-neutral-400 font-mono">
                  Valutazione fisica dei legami teleconnettivi nella Presila Cosentina (670 m s.l.m.)
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-neutral-300">
              <div className="p-3.5 rounded-xl bg-neutral-900/80 border border-neutral-800/80 space-y-1">
                <span className="font-bold text-amber-300 block">Meccanismo Atmosferico Globale:</span>
                <p>{activeCorrelation.interpretation}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-950/15 border border-amber-800/40 text-neutral-200 space-y-1">
                <span className="font-bold text-amber-400 block">Riscontro Telemetrico Diretto (2021 — 2026):</span>
                <p>{activeCorrelation.casoleSpecificEffect}</p>
              </div>
            </div>

            {/* Microclimatic Summary Table */}
            <div className="pt-2 border-t border-neutral-800/80 text-[11px] font-mono text-neutral-400 flex flex-wrap justify-between items-center gap-2">
              <span>Campione analizzato: <strong>{activeTimeline.length} rilevazioni temporali</strong></span>
              <span className="text-neutral-500">Benchmark di calibrazione: WMO 1991-2020 (14.4°C annuale)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
