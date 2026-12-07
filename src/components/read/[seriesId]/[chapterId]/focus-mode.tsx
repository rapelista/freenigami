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

/** Upward swipe (px) that brings the bars back, when that is enabled. */
const SCROLL_UP_SHOW_PX = 48;
/** How long a tap's smooth scroll runs, so it isn't taken for a swipe. */
const TAP_SCROLL_MS = 700;

/**
 * The tap zones of each layout, top-to-bottom / left-to-right, with a
 * centre zone that shows the bars.
 */
const ZONES_WITH_BARS: Record<TapLayout, Zone[]> = {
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

/** The same layouts when scrolling up shows the bars: no centre zone. */
const ZONES_SCROLL_UP: Record<TapLayout, Zone[]> = {
  [TapLayout.VERTICAL]: [
    { action: 'up', x: 0, y: 0, w: 1, h: 0.3 },
    { action: 'down', x: 0, y: 0.3, w: 1, h: 0.7 },
  ],
  [TapLayout.HORIZONTAL]: [
    { action: 'up', x: 0, y: 0, w: 0.5, h: 1 },
    { action: 'down', x: 0.5, y: 0, w: 0.5, h: 1 },
  ],
  [TapLayout.DOWN]: [{ action: 'down', x: 0, y: 0, w: 1, h: 1 }],
};

function zonesFor(layout: TapLayout, scrollUpShowsBars: boolean) {
  return (scrollUpShowsBars ? ZONES_SCROLL_UP : ZONES_WITH_BARS)[layout];
}

/** Until when the page is scrolling because of a tap (performance.now()). */
let tapScrollUntil = 0;

function tapAction(zones: Zone[], event: MouseEvent): TapAction {
  const x = event.clientX / window.innerWidth;
  const y = event.clientY / window.innerHeight;

  const zone = zones.find(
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
  const { focusMode, tapLayout, scrollUpShowsBars } =
    useReaderSettings.getState();
  const action = focusMode
    ? tapAction(zonesFor(tapLayout, scrollUpShowsBars), event)
    : 'bars';

  if (action === 'bars') {
    setVisible((value) => !value);

    return;
  }

  const distance = window.innerHeight * SCROLL_SHARE;

  tapScrollUntil = performance.now() + TAP_SCROLL_MS;

  window.scrollBy({
    top: action === 'up' ? -distance : distance,
    behavior: 'smooth',
  });
}

/**
 * Watches scroll positions (call it from a scroll listener) and returns
 * true once the reader has swiped up far enough to bring the bars back,
 * when Focus Mode is on with "scroll up shows the toolbar". Scrolling
 * caused by a tap zone never counts.
 */
export function createScrollUpWatcher() {
  let anchor = window.scrollY;

  return (y: number) => {
    const { focusMode, scrollUpShowsBars } = useReaderSettings.getState();

    if (!focusMode || !scrollUpShowsBars || performance.now() < tapScrollUntil) {
      anchor = y;

      return false;
    }

    // Track the lowest point reached; measure the climb back from there.
    if (y > anchor) anchor = y;

    if (anchor - y >= SCROLL_UP_SHOW_PX) {
      anchor = y;

      return true;
    }

    return false;
  };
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
        'col-start-3 flex h-[54px] w-11 items-center justify-center justify-self-end rounded-2xl border shadow-(--bottom-bar-shadow) backdrop-blur transition-colors',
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
 * ▲ scrolls up, ☰ shows the bars (only without "scroll up shows the
 * toolbar"), ▼ scrolls down.
 */
export function TapLayoutDiagram({
  layout,
  scrollUpShowsBars,
  className,
}: {
  layout: TapLayout;
  scrollUpShowsBars: boolean;
  className?: string;
}) {
  const zones = zonesFor(layout, scrollUpShowsBars);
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
