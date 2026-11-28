import { BarChart, LineChart } from 'echarts/charts';
import { AriaComponent, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { resolvedTheme, useApp } from '../stores/appStore';
import { PALETTE } from '../utils/palette';

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, AriaComponent, SVGRenderer]);

export const encodeHTML = (s: string) => echarts.format.encodeHTML(s);

export interface ChartHandle {
  svg: () => string | null;
  png: () => Promise<string | null>;
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function chartTheme() {
  const theme = resolvedTheme(useApp.getState().theme);
  return {
    theme,
    ink: cssVar('--ink') || '#22261f',
    ink2: cssVar('--ink-3') || '#5f6458',
    line: cssVar('--line') || '#d6cab0',
    panel: cssVar('--panel-solid') || '#fbf8f0',
    series: [...PALETTE[theme].series],
    accent: cssVar('--accent') || '#2f5d34',
  };
}

export const Chart = forwardRef<ChartHandle, { option: echarts.EChartsCoreOption; height?: number; label: string }>(
  function Chart({ option, height = 220, label }, ref) {
    const el = useRef<HTMLDivElement>(null);
    const inst = useRef<echarts.ECharts | null>(null);
    const theme = useApp((s) => s.theme);

    useEffect(() => {
      if (!el.current) return;
      inst.current = echarts.init(el.current, undefined, { renderer: 'svg' });
      const ro = new ResizeObserver(() => inst.current?.resize());
      ro.observe(el.current);
      return () => {
        ro.disconnect();
        inst.current?.dispose();
        inst.current = null;
      };
    }, []);

    useEffect(() => {
      inst.current?.setOption({ ...option, aria: { enabled: true, label: { description: label } } }, true);
    }, [option, label, theme]);

    useImperativeHandle(ref, () => ({
      svg: () => (inst.current ? inst.current.renderToSVGString() : null),
      png: async () => {
        const svg = inst.current?.renderToSVGString();
        if (!svg || !el.current) return null;
        const { width, height: h } = el.current.getBoundingClientRect();
        const img = new Image();
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        try {
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('svg'));
            img.src = url;
          });
          const c = document.createElement('canvas');
          c.width = width * 2;
          c.height = h * 2;
          const ctx = c.getContext('2d') as CanvasRenderingContext2D;
          ctx.fillStyle = chartTheme().panel;
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          return c.toDataURL('image/png');
        } finally {
          URL.revokeObjectURL(url);
        }
      },
    }));

    return <div ref={el} className="chart" style={{ height }} role="img" aria-label={label} />;
  },
);

export interface LineSpec {
  name: string;
  values: (number | null)[];
  flags?: string;
}

/** Line chart option: gaps are never bridged; one y-axis only. */
export function lineOption(periods: string[], lines: LineSpec[], fmt: (v: number) => string, opts: { highlight?: string; unit?: string } = {}): echarts.EChartsCoreOption {
  const th = chartTheme();
  const direct = lines.length <= 4;
  return {
    animation: false,
    color: th.series,
    grid: { left: 8, right: direct ? 96 : 16, top: lines.length > 1 ? 30 : 12, bottom: 24, containLabel: true },
    legend: lines.length > 1 ? { top: 0, left: 0, icon: 'roundRect', itemWidth: 14, itemHeight: 3, textStyle: { color: th.ink2, fontSize: 11 } } : undefined,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'line', lineStyle: { color: th.ink2, width: 1 } },
      backgroundColor: th.panel,
      borderColor: th.line,
      textStyle: { color: th.ink, fontSize: 12 },
      formatter: (params: { axisValue: string; seriesName: string; value: number | null; color: string; dataIndex: number; seriesIndex: number }[]) => {
        const rows = params.map((p) => {
          const flag = lines[p.seriesIndex]?.flags?.[p.dataIndex];
          const v = p.value === null || p.value === undefined ? '—' : fmt(p.value);
          return `<div style="display:flex;gap:8px;align-items:center"><span style="width:12px;height:2px;background:${p.color};display:inline-block"></span><b>${encodeHTML(v)}</b><span style="opacity:.75">${encodeHTML(p.seriesName)}${flag && flag !== '-' ? ` · ${encodeHTML(flag)}` : ''}</span></div>`;
        });
        return `<div style="font-weight:600;margin-bottom:4px">${encodeHTML(String(params[0]?.axisValue ?? ''))}</div>${rows.join('')}`;
      },
    },
    xAxis: { type: 'category', data: periods, boundaryGap: false, axisLine: { lineStyle: { color: th.line } }, axisTick: { show: false }, axisLabel: { color: th.ink2, fontSize: 10, hideOverlap: true } },
    yAxis: { type: 'value', scale: false, splitLine: { lineStyle: { color: th.line, width: 0.6 } }, axisLabel: { color: th.ink2, fontSize: 10, formatter: (v: number) => fmt(v) } },
    series: lines.map((l) => ({
      name: l.name,
      type: 'line',
      data: l.values,
      connectNulls: false,
      showSymbol: false,
      symbol: 'circle',
      symbolSize: 8,
      lineStyle: { width: 2 },
      emphasis: { focus: 'series' },
      endLabel: direct ? { show: true, formatter: () => (l.name.length > 14 ? `${l.name.slice(0, 13)}…` : l.name), color: th.ink2, fontSize: 10 } : undefined,
      markLine: opts.highlight ? { silent: true, symbol: 'none', lineStyle: { color: th.ink2, type: 'solid', width: 1, opacity: 0.6 }, label: { show: false }, data: [{ xAxis: opts.highlight }] } : undefined,
    })),
  };
}

/** Horizontal ranked bar chart, one colour (single series). */
export function barOption(labels: string[], values: number[], fmt: (v: number) => string): echarts.EChartsCoreOption {
  const th = chartTheme();
  return {
    animation: false,
    grid: { left: 8, right: 56, top: 4, bottom: 4, containLabel: true },
    tooltip: {
      trigger: 'item', backgroundColor: th.panel, borderColor: th.line, textStyle: { color: th.ink, fontSize: 12 },
      formatter: (p: { name: string; value: number }) => `<b>${encodeHTML(fmt(p.value))}</b> <span style="opacity:.75">${encodeHTML(p.name)}</span>`,
    },
    xAxis: { type: 'value', show: false },
    yAxis: { type: 'category', data: labels, inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: th.ink, fontSize: 11, width: 120, overflow: 'truncate' } },
    series: [{
      type: 'bar', data: values, barMaxWidth: 14, itemStyle: { color: th.series[0], borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: th.ink2, fontSize: 10, formatter: (p: { value: number }) => fmt(p.value) },
    }],
  };
}
