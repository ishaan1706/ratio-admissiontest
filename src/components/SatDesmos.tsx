import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calculator, ExternalLink, Grip, Maximize2, X } from 'lucide-react';
import { loadDesmos } from '../lib/desmos';

type Panel = { x: number; y: number; width: number; height: number };

function fitPanel(panel: Panel): Panel {
  const maxWidth = window.innerWidth - 16;
  const maxHeight = window.innerHeight - 16;
  const width = Math.max(Math.min(320, maxWidth), Math.min(panel.width, maxWidth));
  const height = Math.max(Math.min(260, maxHeight), Math.min(panel.height, maxHeight));
  return {
    width,
    height,
    x: Math.max(8, Math.min(panel.x, window.innerWidth - width - 8)),
    y: Math.max(8, Math.min(panel.y, window.innerHeight - height - 8)),
  };
}

const BLUEBOOK_BUTTON = 'rounded-full border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]';
const STANDARD_BUTTON = 'rounded-lg border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]';

export function SatDesmos({ available = true, bluebook = false }: { available?: boolean; bluebook?: boolean }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number; panel: Panel } | null>(null);
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [panel, setPanel] = useState<Panel>(() =>
    fitPanel({ x: window.innerWidth - 616, y: 96, width: 600, height: 424 })
  );
  const visible = available && open;

  useEffect(() => {
    if (!started) return;
    let active = true;
    let calculator: { destroy(): void } | undefined;
    loadDesmos(import.meta.env.VITE_DESMOS_API_KEY)
      .then((api) => {
        if (!active || !mount.current) return;
        calculator = api.GraphingCalculator(mount.current, { border: false, pasteGraphLink: false });
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('failed');
      });
    return () => {
      active = false;
      calculator?.destroy();
    };
  }, [started]);

  useEffect(() => {
    if (!visible) return;
    closeButton.current?.focus();
    const resize = () => setPanel(fitPanel);
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [visible]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const adjust = (from: Panel, dx: number, dy: number, resize: boolean) => {
    setPanel(fitPanel(resize
      ? { ...from, width: from.width + dx, height: from.height + dy }
      : { ...from, x: from.x + dx, y: from.y + dy }));
  };

  const handle = (resize: boolean) => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      gesture.current = { x: event.clientX, y: event.clientY, panel };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: React.PointerEvent<HTMLButtonElement>) => {
      const start = gesture.current;
      if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
      adjust(start.panel, event.clientX - start.x, event.clientY - start.y, resize);
    },
    onLostPointerCapture: () => { gesture.current = null; },
    onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => {
      const direction: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
      };
      const delta = direction[event.key];
      if (!delta) return;
      event.preventDefault();
      adjust(panel, delta[0] * 16, delta[1] * 16, resize);
    },
  });

  return (
    <>
      {available && (
        <button
          ref={trigger}
          type="button"
          aria-label="Calculator"
          aria-expanded={visible}
          aria-controls={started ? id : undefined}
          onClick={() => {
            if (visible) close();
            else {
              setStarted(true);
              setOpen(true);
            }
          }}
          className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold ${bluebook ? BLUEBOOK_BUTTON : STANDARD_BUTTON}`}
        >
          <Calculator className="h-3.5 w-3.5 shrink-0" />
          <span className={bluebook ? 'hidden sm:inline' : undefined}>Calculator</span>
        </button>
      )}
      {started && createPortal(
        <section
          id={id}
          role="dialog"
          aria-labelledby={`${id}-title`}
          hidden={!visible}
          onKeyDown={(event) => {
            if (event.key === 'Escape') close();
          }}
          style={{ left: panel.x, top: panel.y, width: panel.width, height: panel.height }}
          className={`fixed z-[100] overflow-hidden rounded-xl border shadow-2xl ${visible ? 'flex flex-col' : ''} ${bluebook ? 'border-[#CBD5E1] bg-white text-[#111827]' : 'border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)]'}`}
        >
          <div className="flex items-center border-b border-current/15">
            <button
              type="button"
              aria-label="Move calculator with arrow keys or drag"
              {...handle(false)}
              className="flex min-w-0 flex-1 touch-none cursor-move select-none items-center gap-2 px-3 py-2 text-left text-sm font-semibold"
            >
              <Grip className="h-4 w-4 shrink-0" />
              <span id={`${id}-title`}>Desmos Graphing Calculator</span>
            </button>
            <button ref={closeButton} type="button" aria-label="Close calculator" onClick={close} className="m-1 cursor-pointer rounded p-1.5 hover:bg-current/10">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="relative min-h-0 flex-1">
            <div ref={mount} className="absolute inset-0" />
            {status === 'loading' && <p role="status" className="relative p-4 text-sm">Loading Desmos…</p>}
            {status === 'failed' && (
              <div className="relative p-4 text-sm">
                <p role="status">The embedded calculator is unavailable.</p>
                <a href="https://www.desmos.com/calculator" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 underline">
                  Open Desmos in a new tab <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
          <div className="flex justify-end border-t border-current/15">
            <button
              type="button"
              aria-label="Resize calculator with arrow keys or drag"
              {...handle(true)}
              className="touch-none cursor-nwse-resize px-2 py-1"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
        </section>,
        document.body
      )}
    </>
  );
}
