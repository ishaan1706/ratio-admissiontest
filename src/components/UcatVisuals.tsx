import React, { useState } from 'react';
import { UcatChart, UcatVenn } from '../data/packs/ucat-practice/ucatExtras';

const LIGHT_COLORS = ['#005A9C', '#D97706', '#059669', '#7C3AED'];
const DARK_COLORS = ['#34D399', '#F59E0B', '#38BDF8', '#C084FC'];

export const UcatChartVisual: React.FC<{
  chart: UcatChart;
  theme?: 'light' | 'dark';
}> = ({ chart, theme = 'light' }) => {
  const [showTable, setShowTable] = useState(chart.type === 'table');
  const colors = theme === 'light' ? LIGHT_COLORS : DARK_COLORS;
  const isLight = theme === 'light';

  const allVals = chart.series.flatMap((s) => s.values);
  const maxVal = Math.max(1, ...allVals);
  const niceMax = Math.ceil(maxVal * 1.12);

  const svgW = 460;
  const svgH = 210;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const axisStroke = isLight ? '#CBD5E1' : '#334155';
  const gridStroke = isLight ? '#E2E8F0' : '#1E293B';
  const labelFill = isLight ? '#475569' : '#94A3B8';

  const renderSvg = () => {
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    const nLabels = chart.labels.length;
    const nSeries = chart.series.length;

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto max-h-[240px]"
        role="img"
        aria-label={chart.title}
      >
        {ticks.map((t) => {
          const y = padT + plotH * (1 - t);
          const val = Math.round(niceMax * t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke={gridStroke} strokeWidth={1} />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fontSize={9}
                fill={labelFill}
                fontFamily="monospace"
              >
                {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
              </text>
            </g>
          );
        })}

        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={axisStroke} strokeWidth={1} />
        <line
          x1={padL}
          y1={padT + plotH}
          x2={svgW - padR}
          y2={padT + plotH}
          stroke={axisStroke}
          strokeWidth={1}
        />

        {chart.type === 'bar' &&
          chart.labels.map((lbl, li) => {
            const groupW = plotW / Math.max(1, nLabels);
            const barAreaW = Math.min(groupW * 0.74, 72);
            const barW = barAreaW / Math.max(1, nSeries);
            const startX = padL + li * groupW + (groupW - barAreaW) / 2;
            return (
              <g key={lbl}>
                {chart.series.map((s, si) => {
                  const v = s.values[li] ?? 0;
                  const h = (v / niceMax) * plotH;
                  const x = startX + si * barW;
                  const y = padT + plotH - h;
                  return (
                    <g key={s.name}>
                      <rect
                        x={x + 1}
                        y={y}
                        width={Math.max(4, barW - 2)}
                        height={Math.max(1, h)}
                        fill={colors[si % colors.length]}
                        rx={1.5}
                      />
                      <text
                        x={x + barW / 2}
                        y={Math.max(padT + 8, y - 3)}
                        textAnchor="middle"
                        fontSize={8}
                        fill={labelFill}
                        fontFamily="monospace"
                      >
                        {v}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={padL + li * groupW + groupW / 2}
                  y={svgH - 10}
                  textAnchor="middle"
                  fontSize={9.5}
                  fill={labelFill}
                >
                  {lbl}
                </text>
              </g>
            );
          })}

        {chart.type === 'line' && (
          <>
            {chart.labels.map((lbl, li) => {
              const x =
                nLabels <= 1 ? padL + plotW / 2 : padL + (li / (nLabels - 1)) * (plotW - 24) + 12;
              return (
                <text
                  key={lbl}
                  x={x}
                  y={svgH - 10}
                  textAnchor="middle"
                  fontSize={9.5}
                  fill={labelFill}
                >
                  {lbl}
                </text>
              );
            })}
            {chart.series.map((s, si) => {
              const color = colors[si % colors.length];
              const pts = s.values.map((v, li) => {
                const x =
                  nLabels <= 1
                    ? padL + plotW / 2
                    : padL + (li / (nLabels - 1)) * (plotW - 24) + 12;
                const y = padT + plotH - (v / niceMax) * plotH;
                return { x, y, v };
              });
              const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
              return (
                <g key={s.name}>
                  <path d={d} fill="none" stroke={color} strokeWidth={2} />
                  {pts.map((p, idx) => (
                    <g key={idx}>
                      <circle cx={p.x} cy={p.y} r={3.5} fill={color} />
                      <text
                        x={p.x}
                        y={p.y - 6}
                        textAnchor="middle"
                        fontSize={8.5}
                        fill={labelFill}
                        fontFamily="monospace"
                      >
                        {p.v}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })}
          </>
        )}
      </svg>
    );
  };

  return (
    <div
      className={`overflow-x-auto space-y-2.5 rounded border p-3.5 ${
        isLight
          ? 'border-[#CBD5E1] bg-[#F8FAFC] text-[#111827]'
          : 'border-[var(--rule)] bg-[var(--bg)] text-[var(--ink)]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold">{chart.title}</div>
        {chart.type !== 'table' && (
          <button
            type="button"
            onClick={() => setShowTable((s) => !s)}
            className={`text-[11px] font-mono-tabular px-2 py-0.5 border cursor-pointer ${
              isLight
                ? 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]'
                : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {showTable ? 'Show Chart' : 'Show Table'}
          </button>
        )}
      </div>

      {!showTable && chart.type !== 'table' ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3 text-[11px]">
            {chart.series.map((s, si) => (
              <span key={s.name} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-sm inline-block"
                  style={{ backgroundColor: colors[si % colors.length] }}
                />
                <span className={isLight ? 'text-[#334155]' : 'text-[var(--text-muted)]'}>
                  {s.name}
                </span>
              </span>
            ))}
          </div>
          {renderSvg()}
        </div>
      ) : (
        <table className="w-full text-xs font-mono-tabular text-left border-collapse">
          <thead>
            <tr
              className={`border-b ${
                isLight
                  ? 'border-[#CBD5E1] text-[#334155]'
                  : 'border-[var(--rule)] text-[var(--text-muted)]'
              }`}
            >
              <th className="py-1.5 pr-4">Metric</th>
              {chart.labels.map((lbl) => (
                <th key={lbl} className="py-1.5 pr-4">
                  {lbl}
                </th>
              ))}
            </tr>
          </thead>
          <tbody
            className={`divide-y ${
              isLight ? 'divide-[#E2E8F0] text-[#111827]' : 'divide-[var(--rule)] text-[var(--ink)]'
            }`}
          >
            {chart.series.map((s) => (
              <tr key={s.name}>
                <td
                  className={`py-1.5 pr-4 font-medium ${
                    isLight ? 'text-[#475569]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {s.name}
                </td>
                {s.values.map((v, i) => (
                  <td key={i} className="py-1.5 pr-4">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

/* ── Visual 2-Set & 3-Set SVG Venn Diagram Renderer ───────────────────────── */
export const UcatVennVisual: React.FC<{
  venn: UcatVenn;
  theme?: 'light' | 'dark';
}> = ({ venn, theme = 'light' }) => {
  const isLight = theme === 'light';
  const entries = Object.entries(venn.regions);

  // Extract region counts by intersection order (1-set, 2-set, 3-set, Neither)
  // Supports both `A∩B` / `A∩B∩C` and compact concatenated keys (`AB`, `AC`, `BC`, `ABC`).
  const isNeitherKey = (k: string) => /^(neither|none|outside)$/i.test(k.trim());
  const parseRegionParts = (k: string): string[] => {
    const trimmed = k.trim();
    if (trimmed.includes('∩')) {
      return trimmed.split('∩').map((p) => p.trim()).filter(Boolean);
    }
    const singleCharKeys = entries
      .map(([ek]) => ek.trim())
      .filter((ek) => !isNeitherKey(ek) && !ek.includes('∩') && ek.length === 1);
    if (
      trimmed.length >= 2 &&
      singleCharKeys.length >= 2 &&
      trimmed.split('').every((ch) => singleCharKeys.includes(ch))
    ) {
      return trimmed.split('');
    }
    return [trimmed];
  };

  const neitherEntry = entries.find(([k]) => isNeitherKey(k));
  const parsedEntries = entries
    .filter(([k]) => !isNeitherKey(k))
    .map(([k, v]) => ({ key: k, parts: parseRegionParts(k), value: v }));
  const singles: [string, number][] = parsedEntries
    .filter((e) => e.parts.length === 1)
    .map((e) => [e.parts[0], e.value]);
  const pairs = parsedEntries.filter((e) => e.parts.length === 2);
  const triples: [string, number][] = parsedEntries
    .filter((e) => e.parts.length >= 3)
    .map((e) => [e.key, e.value]);

  const is2Set = venn.sets.length === 2 && singles.length >= 2;
  const is3Set = venn.sets.length === 3 && singles.length >= 3;

  const strokeA = isLight ? '#005A9C' : '#34D399';
  const strokeB = isLight ? '#D97706' : '#F59E0B';
  const strokeC = isLight ? '#059669' : '#38BDF8';
  const fillA = isLight ? 'rgba(0, 90, 156, 0.08)' : 'rgba(52, 211, 153, 0.10)';
  const fillB = isLight ? 'rgba(217, 119, 6, 0.08)' : 'rgba(245, 158, 11, 0.10)';
  const fillC = isLight ? 'rgba(5, 150, 105, 0.08)' : 'rgba(56, 189, 248, 0.10)';
  const numFill = isLight ? '#111827' : '#F8FAFC';
  const lblFill = isLight ? '#334155' : '#CBD5E1';
  const boxStroke = isLight ? '#CBD5E1' : '#334155';

  // Helper to match pairwise intersections to set index pairs
  const findPair = (k1: string, k2: string): number | undefined => {
    const match = pairs.find((e) => e.parts.includes(k1) && e.parts.includes(k2));
    return match ? match.value : undefined;
  };

  return (
    <div
      className={`rounded border p-3.5 space-y-2.5 ${
        isLight
          ? 'border-[#CBD5E1] bg-[#F8FAFC] text-[#111827]'
          : 'border-[var(--rule)] bg-[var(--bg)] text-[var(--ink)]'
      }`}
    >
      <div className="text-xs font-semibold">
        Venn Diagram · Exclusive Regions ({venn.sets.join(', ')})
      </div>

      {is2Set ? (
        <svg viewBox="0 0 360 190" className="w-full max-w-[360px] mx-auto h-auto">
          <rect
            x={8}
            y={8}
            width={344}
            height={174}
            rx={6}
            fill="none"
            stroke={boxStroke}
            strokeDasharray="4 3"
          />
          <circle cx={138} cy={98} r={64} fill={fillA} stroke={strokeA} strokeWidth={2} />
          <circle cx={222} cy={98} r={64} fill={fillB} stroke={strokeB} strokeWidth={2} />

          <text x={102} y={28} textAnchor="middle" fontSize={11} fontWeight={600} fill={strokeA}>
            {venn.sets[0]}
          </text>
          <text x={258} y={28} textAnchor="middle" fontSize={11} fontWeight={600} fill={strokeB}>
            {venn.sets[1]}
          </text>

          <text x={112} y={103} textAnchor="middle" fontSize={14} fontWeight={700} fill={numFill} fontFamily="monospace">
            {singles[0]?.[1] ?? ''}
          </text>
          <text x={180} y={103} textAnchor="middle" fontSize={14} fontWeight={700} fill={numFill} fontFamily="monospace">
            {pairs[0]?.value ?? ''}
          </text>
          <text x={248} y={103} textAnchor="middle" fontSize={14} fontWeight={700} fill={numFill} fontFamily="monospace">
            {singles[1]?.[1] ?? ''}
          </text>
          {neitherEntry && (
            <text x={338} y={170} textAnchor="end" fontSize={11} fill={lblFill} fontFamily="monospace">
              Neither: {neitherEntry[1]}
            </text>
          )}
        </svg>
      ) : is3Set ? (
        <svg viewBox="0 0 360 250" className="w-full max-w-[360px] mx-auto h-auto">
          <rect
            x={8}
            y={8}
            width={344}
            height={234}
            rx={6}
            fill="none"
            stroke={boxStroke}
            strokeDasharray="4 3"
          />
          <circle cx={145} cy={100} r={62} fill={fillA} stroke={strokeA} strokeWidth={2} />
          <circle cx={215} cy={100} r={62} fill={fillB} stroke={strokeB} strokeWidth={2} />
          <circle cx={180} cy={156} r={62} fill={fillC} stroke={strokeC} strokeWidth={2} />

          <text x={92} y={32} textAnchor="middle" fontSize={11} fontWeight={600} fill={strokeA}>
            {venn.sets[0]}
          </text>
          <text x={268} y={32} textAnchor="middle" fontSize={11} fontWeight={600} fill={strokeB}>
            {venn.sets[1]}
          </text>
          <text x={180} y={234} textAnchor="middle" fontSize={11} fontWeight={600} fill={strokeC}>
            {venn.sets[2]}
          </text>

          {/* A only, B only, C only */}
          <text x={118} y={88} textAnchor="middle" fontSize={13} fontWeight={700} fill={numFill} fontFamily="monospace">
            {singles[0]?.[1] ?? ''}
          </text>
          <text x={242} y={88} textAnchor="middle" fontSize={13} fontWeight={700} fill={numFill} fontFamily="monospace">
            {singles[1]?.[1] ?? ''}
          </text>
          <text x={180} y={192} textAnchor="middle" fontSize={13} fontWeight={700} fill={numFill} fontFamily="monospace">
            {singles[2]?.[1] ?? ''}
          </text>

          {/* Pairwise overlaps: A∩B, A∩C, B∩C */}
          <text x={180} y={82} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={numFill} fontFamily="monospace">
            {findPair(singles[0][0], singles[1][0]) ?? pairs[0]?.value ?? ''}
          </text>
          <text x={142} y={142} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={numFill} fontFamily="monospace">
            {findPair(singles[0][0], singles[2][0]) ?? pairs[1]?.value ?? ''}
          </text>
          <text x={218} y={142} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={numFill} fontFamily="monospace">
            {findPair(singles[1][0], singles[2][0]) ?? pairs[2]?.value ?? ''}
          </text>

          {/* Triple intersection */}
          <text x={180} y={122} textAnchor="middle" fontSize={13} fontWeight={700} fill={numFill} fontFamily="monospace">
            {triples[0]?.[1] ?? ''}
          </text>

          {neitherEntry && (
            <text x={338} y={228} textAnchor="end" fontSize={11} fill={lblFill} fontFamily="monospace">
              Neither: {neitherEntry[1]}
            </text>
          )}
        </svg>
      ) : null}

      {/* Compact legend chips as exact fallback / accessibility */}
      <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-tabular">
        {entries.map(([k, v]) => (
          <span
            key={k}
            className={`px-2 py-0.5 rounded border ${
              isLight
                ? 'border-[#CBD5E1] bg-white text-[#111827]'
                : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)]'
            }`}
          >
            {k}: {v}
          </span>
        ))}
      </div>
    </div>
  );
};
