import { Focus } from 'lucide-react';
import { useId } from 'react';

import { cn } from '~/lib/utils';
import { TapLayout, useReaderSettings } from '~/stores/reader';

/** Share of the screen one Focus Mode tap scrolls; the rest overlaps. */
const SCROLL_SHARE = 0.85;

type TapAction = 'up' | 'bars' | 'down';

interface Zone {
  action: TapAction;
  /** Fractions of the screen: left, top, width, height. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The tap zones of each layout, top-to-bottom / left-to-right. */
const ZONES: Record<TapLayout, Zone[]> = {
  [TapLayout.VERTICAL]: [
    { action: 'up', x: 0, y: 0, w: 1, h: 0.25 },
    { action: 'bars', x: 0, y: 0.25, w: 1, h: 0.15 },
    { action: 'down', x: 0, y: 0.4, w: 1, h: 0.6 },
  ],
  [TapLayout.HORIZONTAL]: [
    { action: 'up', x: 0, y: 0, w: 0.4, h: 1 },
    { action: 'bars', x: 0.4, y: 0, w: 0.2, h: 1 },
    { action: 'down', x: 0.6, y: 0, w: 0.4, h: 1 },
  ],
  [TapLayout.DOWN]: [
    { action: 'down', x: 0, y: 0, w: 1, h: 0.425 },
    { action: 'bars', x: 0, y: 0.425, w: 1, h: 0.15 },
    { action: 'down', x: 0, y: 0.575, w: 1, h: 0.425 },
  ],
};

function tapAction(layout: TapLayout, event: MouseEvent): TapAction {
  const x = event.clientX / window.innerWidth;
  const y = event.clientY / window.innerHeight;

  const zone = ZONES[layout].find(
    (z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h,
  );

  return zone?.action ?? 'bars';
}

/**
 * Handles a tap on the page (not on a control): in Focus Mode it scrolls
 * by the chosen tap layout, otherwise it toggles the bars.
 */
export function handleReaderTap(
  event: MouseEvent,
  setVisible: (update: (visible: boolean) => boolean) => void,
) {
  const { focusMode, tapLayout } = useReaderSettings.getState();
  const action = focusMode ? tapAction(tapLayout, event) : 'bars';

  if (action === 'bars') {
    setVisible((value) => !value);

    return;
  }

  const distance = window.innerHeight * SCROLL_SHARE;

  window.scrollBy({
    top: action === 'up' ? -distance : distance,
    behavior: 'smooth',
  });
}

/** Toggles Focus Mode; sits right of the bottom bar's centred pill. */
export function FocusModeButton({
  onEnable,
  className,
}: {
  onEnable: () => void;
  className?: string;
}) {
  const focusMode = useReaderSettings((state) => state.focusMode);
  const setFocusMode = useReaderSettings((state) => state.setFocusMode);

  return (
    <button
      aria-label={focusMode ? 'Matikan Focus Mode' : 'Nyalakan Focus Mode'}
      aria-pressed={focusMode}
      className={cn(
        'col-start-3 flex h-[54px] w-11 items-center justify-center justify-self-end rounded-2xl border shadow-2xl shadow-black/60 backdrop-blur transition-colors',
        focusMode
          ? 'border-accent/50 bg-amber-soft text-accent'
          : 'border-border bg-background/90 text-foreground/80 hover:text-foreground',
        className,
      )}
      title="Focus Mode"
      type="button"
      onClick={() => {
        if (!focusMode) onEnable();
        setFocusMode(!focusMode);
      }}
    >
      <Focus className={cn('size-5', focusMode && '[&_circle]:fill-current')} />
    </button>
  );
}

// Diagram geometry (SVG user units): a phone with its screen inset.
const PHONE = { w: 56, h: 88 };
const SCREEN = { x: 4, y: 4, w: 48, h: 80 };

const ZONE_FILL: Record<TapAction, string> = {
  up: 'fill-accent/20',
  bars: 'fill-foreground/10',
  down: 'fill-accent/35',
};

function ZoneIcon({ action, cx, cy }: { action: TapAction; cx: number; cy: number }) {
  if (action === 'bars') {
    return (
      <path
        className="stroke-foreground"
        d={`M${cx - 3.5} ${cy - 3}h7M${cx - 3.5} ${cy}h7M${cx - 3.5} ${cy + 3}h7`}
      />
    );
  }

  const d =
    action === 'up'
      ? `M${cx - 4} ${cy + 2}l4 -4l4 4`
      : `M${cx - 4} ${cy - 2}l4 4l4 -4`;

  return <path className="stroke-accent" d={d} />;
}

/**
 * A small phone showing where each tap goes in a Focus Mode layout:
 * ▲ scrolls up, ☰ shows the bars, ▼ scrolls down.
 */
export function TapLayoutDiagram({
  layout,
  className,
}: {
  layout: TapLayout;
  className?: string;
}) {
  const zones = ZONES[layout];
  const clipId = useId();

  return (
    <svg
      aria-hidden
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox={`0 0 ${PHONE.w} ${PHONE.h}`}
    >
      <rect
        className="fill-background stroke-border"
        height={PHONE.h - 1}
        rx={9}
        strokeWidth={1}
        width={PHONE.w - 1}
        x={0.5}
        y={0.5}
      />
      <clipPath id={clipId}>
        <rect
          height={SCREEN.h}
          rx={5}
          width={SCREEN.w}
          x={SCREEN.x}
          y={SCREEN.y}
        />
      </clipPath>
      <g clipPath={`url(#${clipId})`} strokeWidth={1.5}>
      {zones.map((zone, i) => {
        const x = SCREEN.x + zone.x * SCREEN.w;
        const y = SCREEN.y + zone.y * SCREEN.h;
        const w = zone.w * SCREEN.w;
        const h = zone.h * SCREEN.h;

        return (
          <g key={i}>
            <rect
              className={ZONE_FILL[zone.action]}
              height={h}
              width={w}
              x={x}
              y={y}
            />
            <ZoneIcon action={zone.action} cx={x + w / 2} cy={y + h / 2} />
          </g>
        );
      })}
      {zones.slice(1).map((zone, i) => {
        const horizontal = layout === TapLayout.HORIZONTAL;
        const x = SCREEN.x + zone.x * SCREEN.w;
        const y = SCREEN.y + zone.y * SCREEN.h;

        return (
          <path
            key={i}
            className="stroke-accent/60"
            d={
              horizontal
                ? `M${x} ${SCREEN.y}V${SCREEN.y + SCREEN.h}`
                : `M${SCREEN.x} ${y}H${SCREEN.x + SCREEN.w}`
            }
            strokeDasharray="2 2"
            strokeWidth={0.75}
          />
        );
      })}
      </g>
      <rect
        className="stroke-border"
        height={SCREEN.h}
        rx={5}
        strokeWidth={1}
        width={SCREEN.w}
        x={SCREEN.x}
        y={SCREEN.y}
      />
    </svg>
  );
}
