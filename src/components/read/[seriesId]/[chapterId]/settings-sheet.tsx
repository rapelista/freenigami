'use client';

import {
  ChevronDown,
  ChevronUp,
  ChevronsUp,
  Focus,
  Infinity as InfinityIcon,
  Menu,
} from 'lucide-react';

import { BottomSheet } from '~/components/ui/bottom-sheet';
import { cn } from '~/lib/utils';
import {
  AUTO_SCROLL_SPEED_LABEL,
  AutoScrollSpeed,
  NEXT_CHAPTER_DELAYS,
  TAP_LAYOUT_LABEL,
  TapLayout,
  useReaderSettings,
} from '~/stores/reader';

import { TapLayoutDiagram } from './focus-mode';

interface SettingsSheetProps {
  chapterNumber?: number;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

export function SettingsSheet({
  chapterNumber,
  isOpen,
  onOpenChange,
}: SettingsSheetProps) {
  const speed = useReaderSettings((state) => state.speed);
  const setSpeed = useReaderSettings((state) => state.setSpeed);
  const infinityChapter = useReaderSettings((state) => state.infinityChapter);
  const setInfinityChapter = useReaderSettings(
    (state) => state.setInfinityChapter,
  );
  const delay = useReaderSettings((state) => state.nextChapterDelay);
  const setDelay = useReaderSettings((state) => state.setNextChapterDelay);
  const tapLayout = useReaderSettings((state) => state.tapLayout);
  const setTapLayout = useReaderSettings((state) => state.setTapLayout);
  const scrollUpShowsBars = useReaderSettings(
    (state) => state.scrollUpShowsBars,
  );
  const setScrollUpShowsBars = useReaderSettings(
    (state) => state.setScrollUpShowsBars,
  );

  return (
    <BottomSheet
      isOpen={isOpen}
      subtitle={chapterNumber !== undefined && `Chapter ${chapterNumber}`}
      title="Pengaturan baca"
      onOpenChange={onOpenChange}
    >
      <div className="space-y-6 overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),20px)]">
        <Section title="Kecepatan Autoscroll">
          <Options
            label="Kecepatan Autoscroll"
            options={Object.values(AutoScrollSpeed).map((value) => ({
              value,
              label: AUTO_SCROLL_SPEED_LABEL[value],
            }))}
            value={speed}
            onChange={setSpeed}
          />
        </Section>

        <Section title="Lanjut otomatis">
          <div className="flex items-center gap-3 py-1">
            <InfinityIcon className="size-5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold" id="infinity-chapter-label">
                Infinity Chapter
              </p>
              <p className="text-xs text-muted">
                Abis chapter ini, lanjut sendiri ke chapter berikutnya
              </p>
            </div>
            <Switch
              checked={infinityChapter}
              labelledBy="infinity-chapter-label"
              onChange={setInfinityChapter}
            />
          </div>

          <div
            className={cn(
              'space-y-2 pt-2 transition-opacity',
              !infinityChapter && 'pointer-events-none opacity-40',
            )}
          >
            <p className="text-xs text-muted">Jeda sebelum lanjut</p>
            <Options
              disabled={!infinityChapter}
              label="Jeda sebelum lanjut"
              options={NEXT_CHAPTER_DELAYS.map((value) => ({
                value,
                label: value === 0 ? 'Instan' : `${value} dtk`,
              }))}
              value={delay}
              onChange={setDelay}
            />
          </div>
        </Section>

        <Section title="Focus Mode">
          <p className="flex items-start gap-2 text-xs text-muted">
            <Focus className="mt-px size-4 shrink-0 text-accent" />
            <span>
              Nyalakan lewat tombol di kanan bar bawah. Selama aktif, ketuk
              layar untuk menggulir. Swipe tetap jalan seperti biasa.
            </span>
          </p>

          <div className="flex items-center gap-3 py-1">
            <ChevronsUp className="size-5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold" id="scroll-up-bars-label">
                Scroll atas untuk menampilkan toolbar
              </p>
              <p className="text-xs text-muted">
                {scrollUpShowsBars
                  ? 'Area ketuk jadi lebih luas, tanpa zona toolbar'
                  : 'Toolbar muncul lewat ketuk zona tengah'}
              </p>
            </div>
            <Switch
              checked={scrollUpShowsBars}
              labelledBy="scroll-up-bars-label"
              onChange={setScrollUpShowsBars}
            />
          </div>

          <div
            aria-label="Area ketuk"
            className="grid grid-cols-3 gap-2"
            role="radiogroup"
          >
            {Object.values(TapLayout).map((layout) => {
              const checked = layout === tapLayout;

              return (
                <button
                  key={layout}
                  aria-checked={checked}
                  className={cn(
                    'flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-medium transition-colors',
                    checked
                      ? 'border-accent bg-amber-soft text-accent'
                      : 'border-border bg-amber-soft/30 hover:bg-amber-soft/60',
                  )}
                  role="radio"
                  type="button"
                  onClick={() => setTapLayout(layout)}
                >
                  <TapLayoutDiagram
                    className="h-24 w-auto"
                    layout={layout}
                    scrollUpShowsBars={scrollUpShowsBars}
                  />
                  {TAP_LAYOUT_LABEL[layout]}
                </button>
              );
            })}
          </div>

          <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-1 text-xs text-muted">
            <li className="flex items-center gap-1.5">
              <ChevronUp className="size-3.5 text-accent" /> naik
            </li>
            {!scrollUpShowsBars && (
              <li className="flex items-center gap-1.5">
                <Menu className="size-3.5" /> tampilkan toolbar
              </li>
            )}
            <li className="flex items-center gap-1.5">
              <ChevronDown className="size-3.5 text-accent" /> turun
            </li>
          </ul>
        </Section>
      </div>
    </BottomSheet>
  );
}

function Switch({
  checked,
  labelledBy,
  onChange,
}: {
  checked: boolean;
  labelledBy: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      aria-checked={checked}
      aria-labelledby={labelledBy}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full transition-colors',
        checked ? 'bg-accent' : 'bg-surface-tertiary',
      )}
      role="switch"
      type="button"
      onClick={() => onChange(!checked)}
    >
      <span
        className={cn(
          'absolute top-1 size-4 rounded-full transition-all',
          checked ? 'left-6 bg-accent-foreground' : 'left-1 bg-foreground',
        )}
      />
    </button>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-medium uppercase tracking-widest text-muted">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Options<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div aria-label={label} className="flex flex-wrap gap-2" role="radiogroup">
      {options.map((option) => {
        const checked = option.value === value;

        return (
          <button
            key={option.value}
            aria-checked={checked}
            className={cn(
              'h-9 rounded-lg px-3.5 text-sm font-medium transition-colors',
              checked
                ? 'accent-gradient font-semibold'
                : 'bg-amber-soft/70 hover:bg-amber-soft',
            )}
            disabled={disabled}
            role="radio"
            type="button"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
