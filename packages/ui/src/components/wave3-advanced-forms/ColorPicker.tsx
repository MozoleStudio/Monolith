import { useId, useMemo, useState, useCallback } from 'react';
import type { CSSProperties, ChangeEvent, InputHTMLAttributes, KeyboardEvent } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { Slider } from '@base-ui/react/slider';
import { Check } from 'lucide-react';
import { mergeAriaIds } from '../../utils/aria.ts';
import {
  CONTROL_HEIGHTS,
  panelShellPadding,
  ROOT_COLORS,
  STATUS_COLORS,
  SURFACE_COLORS,
  apcaContrast,
  chooseOnAccent,
  cornerRadius,
  formatOklchCss,
  hexToRgb,
  maxSrgbChroma,
  oklchToHex,
  rgbToOklch,
} from '@mozole/monolith-core';
import type { Oklch } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { interiorPaddingStyle, interiorPaddingStyleXY } from '../interior-padding.ts';
import {
  ConcentricProvider,
  useMonolith,
  useMeasuredRadius,
} from '../../context/MonolithProvider.tsx';
import {
  clampOklchToSrgb,
  evaluateApca,
  normalizeHex,
  shapeStyle,
} from './helpers.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';
import { useFieldScope } from '../wave2-core-forms/Field.tsx';

export type ColorPickerContrastMode = 'on-fill' | 'on-background';

export interface ColorPickerProps {
  value?: string;
  defaultValue?: string;
  onChange?: (hex: string, oklch: Oklch) => void;
  compareBackground?: string;
  contrastMode?: ColorPickerContrastMode;
  presets?: string[];
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  className?: string;
}

interface ChannelSliderProps {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  gradient: string;
  disabled: boolean;
  dense: boolean;
  onChange: (next: number) => void;
}

function ChannelSlider({
  label,
  valueText,
  value,
  min,
  max,
  step,
  gradient,
  disabled,
  dense,
  onChange,
}: ChannelSliderProps) {
  const { density } = useMonolith();
  const safeMax = max > min ? max : min + step;
  const safeVal = Math.min(Math.max(value, min), safeMax);
  const trackRadius = cornerRadius(10, 0, density);
  const thumbSize = dense ? 16 : 18;
  const thumbRadius = cornerRadius(thumbSize, 0, density);

  return (
    <div className="flex flex-col gap-[var(--space-micro)]">
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-x-[var(--space-tight)] gap-y-[var(--space-hairline)]',
          controlType[density].secondary,
        )}
      >
        <span className="min-w-0 font-medium text-[var(--ink-secondary)]">{label}</span>
        <span className="min-w-0 font-mono text-[var(--ink-muted)] tabular-nums">
          {valueText}
        </span>
      </div>
      <Slider.Root
        dir="ltr"
        value={safeVal}
        min={min}
        max={safeMax}
        step={step}
        disabled={disabled}
        onValueChange={(val) => {
          if (typeof val === 'number') {
            onChange(val);
          }
        }}
        className="relative flex items-center select-none touch-none w-full"
      >
        <Slider.Control
          className={cn(
            'relative flex items-center w-full cursor-pointer',
            dense ? 'h-5' : 'h-6',
            'pointer-coarse:h-[var(--touch-min)]',
            disabled && 'cursor-not-allowed',
          )}
        >
          <Slider.Track
            style={shapeStyle(trackRadius, { background: gradient })}
            className="monolith-shape relative h-2.5 w-full border border-[var(--border-subtle)] overflow-hidden"
          />
          <Slider.Thumb
            // eslint-disable-next-line jsx-a11y/label-has-associated-control -- Base UI injects the associated <input type="range"> as Thumb's child at runtime
            render={<label />}
            aria-label={label}
            aria-valuetext={valueText}
            style={shapeStyle(thumbRadius, {
              width: `${thumbSize}px`,
              height: `${thumbSize}px`,
            })}
            className={withHitArea(
              'monolith-shape block cursor-pointer bg-[var(--ink-primary)]',
              'border-2 border-[var(--surface-1)] shadow-[var(--shadow-1)]',
              'transition-[transform,scale] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
              'hover:scale-110 active:scale-95 motion-reduce:hover:scale-100 motion-reduce:active:scale-100',
              'has-[:focus-visible]:outline has-[:focus-visible]:outline-[length:var(--focus-ring-width)] has-[:focus-visible]:outline-offset-[var(--focus-ring-offset)] has-[:focus-visible]:outline-[var(--accent-focus)]',
            )}
          />
        </Slider.Control>
      </Slider.Root>
    </div>
  );
}

/** Short side shared by the APCA status chip's corner radius and its pinned box height. */
const APCA_CHIP_SHORT_SIDE = 20;

interface ContrastReadoutProps {
  mode: ColorPickerContrastMode;
  fallbackHeight: number;
  swatchHex: string;
  swatchRadius: number;
  label: string;
  apca: ReturnType<typeof evaluateApca>;
  chipRadius: number;
}

function ContrastReadout({
  mode,
  fallbackHeight,
  swatchHex,
  swatchRadius,
  label,
  apca,
  chipRadius,
}: ContrastReadoutProps) {
  const { density } = useMonolith();
  const { measureRef, radius } = useMeasuredRadius<HTMLDivElement>(null, fallbackHeight, 0);

  return (
    <div
      ref={measureRef}
      data-contrast-mode={mode}
      style={shapeStyle(radius, interiorPaddingStyleXY(radius))}
      className={cn(
        'monolith-shape flex flex-wrap items-center justify-between gap-x-[var(--space-tight)] gap-y-[var(--space-inline)]',
        'bg-[var(--surface-1)] border border-[var(--border-subtle)]',
        controlType[density].secondary,
      )}
    >
      <div className="flex items-center gap-[var(--space-tight)] min-w-0">
        <span
          className="monolith-shape inline-block size-3 border border-[var(--border-strong)] shrink-0"
          style={shapeStyle(swatchRadius, { backgroundColor: swatchHex })}
          aria-hidden="true"
        />
        <span
          className="font-mono text-[var(--ink-secondary)] tabular-nums whitespace-nowrap"
          aria-label={`${label} APCA Lc ${apca.lc >= 0 ? `+${apca.lc.toFixed(1)}` : apca.lc.toFixed(1)}`}
        >
          {label} · Lc{' '}
          {apca.lc >= 0 ? `+${apca.lc.toFixed(1)}` : apca.lc.toFixed(1)}
        </span>
      </div>
      <div className={`flex shrink-0 items-center gap-[var(--space-micro)] font-mono ${pinnedControl.denseSecondary}`}>
        <span
          className={cn(
            'monolith-shape inline-flex items-center whitespace-nowrap',
            apca.passesPrimary
              ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
              : apca.passesSecondary
                ? 'bg-[color-mix(in_oklab,var(--accent)_16%,transparent)] text-[var(--accent-focus)]'
                : apca.passesMuted
                  ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                  : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]',
          )}
          style={shapeStyle(chipRadius, {
            height: `${APCA_CHIP_SHORT_SIDE}px`,
            ...interiorPaddingStyle(chipRadius),
          })}
        >
          {apca.label} ({Math.round(apca.absLc)})
        </span>
      </div>
    </div>
  );
}

const DEFAULT_PRESETS: string[] = [
  ROOT_COLORS.accent,
  oklchToHex(STATUS_COLORS.success),
  oklchToHex({ l: 0.56, c: 0.145, h: 250 }),
  oklchToHex(STATUS_COLORS.danger),
  oklchToHex(STATUS_COLORS.warning),
  ROOT_COLORS.light,
  ROOT_COLORS.dark,
];

export function ColorPicker({
  value,
  defaultValue = ROOT_COLORS.accent,
  onChange,
  compareBackground,
  contrastMode,
  presets = DEFAULT_PRESETS,
  disabled = false,
  invalid = false,
  id,
  'aria-label': ariaLabel = 'OKLCH Color Picker',
  'aria-describedby': ariaDescribedBy,
  className,
}: ColorPickerProps) {
  const { density, theme } = useMonolith();
  const {
    invalid: fieldInvalid,
    disabled: fieldDisabled,
    describedBy: fieldDescribedBy,
  } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const isDense = density === 'dense';

  const isControlled = value !== undefined;
  const controlledHex = isControlled ? normalizeHex(value) : null;
  const initialHex = controlledHex ?? normalizeHex(defaultValue) ?? ROOT_COLORS.accent;

  const [internalOklch, setInternalOklch] = useState<Oklch>(() => rgbToOklch(hexToRgb(initialHex)));
  const [preferredChroma, setPreferredChroma] = useState<number>(
    () => rgbToOklch(hexToRgb(initialHex)).c,
  );
  const [lastEmitted, setLastEmitted] = useState<{
    hex: string;
    oklch: Oklch;
    preferredChroma?: number;
  } | null>(null);
  const [hueAtMax, setHueAtMax] = useState(false);
  const [prevControlledHex, setPrevControlledHex] = useState<string | null>(controlledHex);
  const [hexDraft, setHexDraft] = useState<string>(initialHex);
  const [hexError, setHexError] = useState<string | null>(null);
  const hexErrorId = useId();
  const isHexInvalid = Boolean(isInvalid || hexError !== null);

  if (isControlled && controlledHex !== prevControlledHex) {
    setPrevControlledHex(controlledHex);
    if (controlledHex) {
      setHexDraft(controlledHex);
      setHexError(null);
      if (lastEmitted && lastEmitted.hex === controlledHex) {
        if (lastEmitted.preferredChroma !== undefined) {
          setPreferredChroma(lastEmitted.preferredChroma);
        }
      } else {
        setHueAtMax(false);
        setPreferredChroma(rgbToOklch(hexToRgb(controlledHex)).c);
      }
    }
  } else if (!isControlled && prevControlledHex !== null) {
    setPrevControlledHex(null);
  }

  const oklch = useMemo<Oklch>(() => {
    if (!isControlled || !controlledHex) {
      return internalOklch;
    }
    if (lastEmitted && lastEmitted.hex === controlledHex) {
      return lastEmitted.oklch;
    }
    return rgbToOklch(hexToRgb(controlledHex));
  }, [controlledHex, internalOklch, isControlled, lastEmitted]);

  const currentHex = isControlled && controlledHex ? controlledHex : oklchToHex(internalOklch);
  const displayHue = hueAtMax && Math.abs(oklch.h) < 1e-6 ? 360 : oklch.h;
  const maxC = useMemo(() => maxSrgbChroma(oklch.l, oklch.h), [oklch.l, oklch.h]);

  const resolvedContrastMode: ColorPickerContrastMode =
    contrastMode ?? (compareBackground !== undefined ? 'on-background' : 'on-fill');
  const bgHex =
    normalizeHex(compareBackground ?? '') ?? SURFACE_COLORS[theme][1];
  const onFillInk = useMemo(() => chooseOnAccent(currentHex), [currentHex]);
  const apca = useMemo(
    () =>
      evaluateApca(
        resolvedContrastMode === 'on-fill'
          ? apcaContrast(onFillInk, currentHex)
          : apcaContrast(currentHex, bgHex),
      ),
    [bgHex, currentHex, onFillInk, resolvedContrastMode],
  );
  const contrastSwatchHex =
    resolvedContrastMode === 'on-fill' ? onFillInk : bgHex;
  const contrastLabel =
    resolvedContrastMode === 'on-fill' ? 'On fill' : 'On surface';

  const estShortSide = isDense ? 240 : 280;
  const {
    measureRef,
    radius: outerRadius,
    shortSide: measuredShortSide,
  } = useMeasuredRadius<HTMLDivElement>(null, estShortSide, 0);
  const inputHeight = isDense
    ? CONTROL_HEIGHTS.dense.lg
    : CONTROL_HEIGHTS.editorial.sm;
  const innerRadius = cornerRadius(inputHeight, 0, density);
  const panelShell = panelShellPadding(outerRadius, innerRadius, 1);
  const isSpaciousPanel = panelShell.spacious;
  const containerPad = panelShell.padding;
  const bgSwatchRadius = cornerRadius(12, 0, density);
  const apcaChipRadius = cornerRadius(APCA_CHIP_SHORT_SIDE, 0, density);
  const presetSize = isDense ? 20 : 24;
  const presetRadius = cornerRadius(presetSize, 0, density);

  const commitOklch = useCallback(
    (nextRaw: Oklch, updatePreferredChroma = false, keepMaxHue = false) => {
      if (isDisabled) return;
      const clamped = clampOklchToSrgb(nextRaw);
      const nextHex = oklchToHex(clamped);
      setHueAtMax(keepMaxHue);
      if (isControlled) {
        setLastEmitted({
          hex: nextHex,
          oklch: clamped,
          preferredChroma: updatePreferredChroma ? nextRaw.c : undefined,
        });
        if (nextHex === controlledHex) {
          if (updatePreferredChroma) {
            setPreferredChroma(nextRaw.c);
          }
          setHexDraft(nextHex);
          setHexError(null);
        }
      } else {
        if (updatePreferredChroma) {
          setPreferredChroma(nextRaw.c);
        }
        setInternalOklch(clamped);
        setHexDraft(nextHex);
        setHexError(null);
      }
      onChange?.(nextHex, clamped);
    },
    [controlledHex, isControlled, isDisabled, onChange],
  );

  const formatHexError = (raw: string): string => {
    const trimmed = raw.trim();
    return trimmed
      ? `"${trimmed}" is not a valid hex color. Enter #RGB or #RRGGBB; your input is preserved.`
      : 'Hex color cannot be empty. Enter #RGB or #RRGGBB; your input is preserved.';
  };

  const commitHexString = useCallback(
    (raw: string) => {
      if (isDisabled) return;
      const normalized = normalizeHex(raw);
      if (!normalized) {
        setHexError(formatHexError(raw));
        return;
      }
      setHueAtMax(false);
      if (normalized === currentHex) {
        setHexDraft(normalized);
        setHexError(null);
        return;
      }
      const nextOklch = rgbToOklch(hexToRgb(normalized));
      if (isControlled) {
        setLastEmitted({ hex: normalized, oklch: nextOklch, preferredChroma: nextOklch.c });
        // Revert draft to controlledHex immediately; if the parent accepts the change,
        // controlledHex updates and syncs hexDraft to normalized on the next render.
        setHexDraft(controlledHex ?? currentHex);
        setHexError(null);
      } else {
        setPreferredChroma(nextOklch.c);
        setInternalOklch(nextOklch);
        setHexDraft(normalized);
        setHexError(null);
      }
      onChange?.(normalized, nextOklch);
    },
    [controlledHex, currentHex, isControlled, isDisabled, onChange],
  );

  const handleHexChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (isDisabled) return;
    const raw = e.target.value;
    setHexDraft(raw);
    const normalized = normalizeHex(raw);
    if (normalized) {
      setHueAtMax(false);
      const nextOklch = rgbToOklch(hexToRgb(normalized));
      if (isControlled) {
        setLastEmitted({ hex: normalized, oklch: nextOklch, preferredChroma: nextOklch.c });
      } else {
        setPreferredChroma(nextOklch.c);
        setInternalOklch(nextOklch);
      }
      setHexError(null);
      onChange?.(normalized, nextOklch);
    } else if (hexError !== null) {
      setHexError(formatHexError(raw));
    }
  };

  const uniquePresets = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const preset of presets) {
      const norm = normalizeHex(preset);
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        out.push(norm);
      }
    }
    return out;
  }, [presets]);

  const handleHexKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commitHexString(hexDraft);
    }
  };

  const lGradient = useMemo(() => {
    const refChroma = Math.max(oklch.c, preferredChroma);
    const stops = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map((l) =>
      oklchToHex({ l, c: Math.min(refChroma, maxSrgbChroma(l, oklch.h)), h: oklch.h }),
    );
    return `linear-gradient(to right, ${stops.join(', ')})`;
  }, [oklch.c, oklch.h, preferredChroma]);

  const cGradient = useMemo(() => {
    const stops = [0, 0.25, 0.5, 0.75, 1].map((t) =>
      oklchToHex({ l: oklch.l, c: maxC * t, h: oklch.h }),
    );
    return `linear-gradient(to right, ${stops.join(', ')})`;
  }, [maxC, oklch.h, oklch.l]);

  const hGradient = useMemo(() => {
    const displayL = Math.min(0.82, Math.max(0.28, oklch.l));
    const targetC = Math.max(0.12, oklch.c, preferredChroma);
    const hues = Array.from({ length: 13 }, (_, idx) => {
      const h = idx * 30;
      const c = Math.min(targetC, maxSrgbChroma(displayL, h));
      return oklchToHex({ l: displayL, c, h });
    });
    return `linear-gradient(to right, ${hues.join(', ')})`;
  }, [oklch.c, oklch.l, preferredChroma]);

  const panelContent = (
    <>
        <div className="flex flex-col gap-[var(--space-inline)]">
          <div className="flex items-center gap-[var(--space-sibling)]">
            <div
              role="img"
              aria-label={`Selected color ${currentHex}`}
              style={shapeStyle(innerRadius, {
                backgroundColor: currentHex,
                width: `${inputHeight}px`,
                height: `${inputHeight}px`,
              })}
              className="monolith-shape shrink-0 border border-[var(--border-strong)] shadow-[var(--shadow-1)]"
            />

            <div className="flex flex-col flex-1 min-w-0 gap-[var(--space-inline)]">
              <BaseField.Control
                disabled={isDisabled}
                render={(controlProps) => {
                  const inputControlProps = controlProps as InputHTMLAttributes<HTMLInputElement>;
                  const describedBy = mergeAriaIds(
                    inputControlProps['aria-describedby'],
                    fieldDescribedBy,
                    ariaDescribedBy,
                    hexError ? hexErrorId : undefined,
                  );
                  const invalidProp =
                    isHexInvalid ||
                    inputControlProps['aria-invalid'] === true ||
                    inputControlProps['aria-invalid'] === 'true'
                      ? true
                      : undefined;
                  const resolvedDisabled = isDisabled || Boolean(inputControlProps.disabled);
                  return (
                    <input
                      {...inputControlProps}
                      defaultValue={undefined}
                      type="text"
                      value={hexDraft}
                      disabled={resolvedDisabled}
                      aria-label="Hex color value"
                      aria-invalid={invalidProp}
                      data-invalid={invalidProp ? '' : undefined}
                      aria-describedby={describedBy}
                      onChange={(e) => {
                        controlProps.onChange?.(e);
                        handleHexChange(e);
                      }}
                      onBlur={(e) => {
                        controlProps.onBlur?.(e);
                        commitHexString(hexDraft);
                      }}
                      onKeyDown={(e) => {
                        controlProps.onKeyDown?.(e);
                        handleHexKeyDown(e);
                      }}
                      style={shapeStyle(innerRadius, {
                        '--cp-h': `${inputHeight}px`,
                        ...interiorPaddingStyle(innerRadius),
                      } as CSSProperties)}
                      className={cn(
                        'monolith-shape monolith-focusable w-full font-mono uppercase',
                        'h-[var(--cp-h)] pointer-coarse:h-[max(var(--cp-h),var(--touch-min))]',
                        controlType[density].primary,
                        'leading-none',
                        'bg-[var(--surface-3)] text-[var(--ink-primary)]',
                        'border',
                        isHexInvalid
                          ? 'border-[var(--status-danger-border)] focus:border-[var(--status-danger-border)] [transition:none]'
                          : 'border-[var(--border-strong)] enabled:hover:border-[var(--border-hover)] focus:border-[var(--accent-focus)]',
                      )}
                    />
                  );
                }}
              />
            </div>
          </div>

          {hexError ? (
            <p
              id={hexErrorId}
              role="alert"
              className={cn(
                controlType[density].secondary,
                'leading-snug text-[var(--status-danger-ink)]',
              )}
            >
              {hexError}
            </p>
          ) : null}
        </div>

        <div className={`font-mono ${pinnedControl.denseSecondary} text-[var(--ink-muted)] truncate`}>
          {formatOklchCss(oklch)}
        </div>

        <div className={cn('flex flex-col', isDense ? 'gap-[var(--space-snug)]' : 'gap-[var(--space-sibling)]')}>
          <ChannelSlider
            label="Lightness (L)"
            valueText={`${(oklch.l * 100).toFixed(1)}%`}
            value={oklch.l}
            min={0}
            max={1}
            step={0.005}
            gradient={lGradient}
            disabled={isDisabled}
            dense={isDense}
            onChange={(l) =>
              commitOklch({ ...oklch, l, c: preferredChroma }, false, hueAtMax)
            }
          />

          <ChannelSlider
            label="Chroma (C)"
            valueText={`${oklch.c.toFixed(3)} / ${maxC.toFixed(3)}`}
            value={oklch.c}
            min={0}
            max={maxC}
            step={0.002}
            gradient={cGradient}
            disabled={isDisabled || maxC <= 0.001}
            dense={isDense}
            onChange={(c) => commitOklch({ ...oklch, c }, true, hueAtMax)}
          />

          <ChannelSlider
            label="Hue (H)"
            valueText={`${Math.round(displayHue)}°`}
            value={displayHue}
            min={0}
            max={360}
            step={1}
            gradient={hGradient}
            disabled={isDisabled}
            dense={isDense}
            onChange={(h) =>
              commitOklch({ ...oklch, h, c: preferredChroma }, false, h >= 360)
            }
          />
        </div>

        <ContrastReadout
          mode={resolvedContrastMode}
          fallbackHeight={inputHeight}
          swatchHex={contrastSwatchHex}
          swatchRadius={bgSwatchRadius}
          label={contrastLabel}
          apca={apca}
          chipRadius={apcaChipRadius}
        />

        {uniquePresets.length > 0 ? (
          <div
            className={cn(
              'flex flex-wrap items-center gap-[var(--space-micro)]',
              !isSpaciousPanel && 'px-[var(--space-inline)] pb-[var(--space-inline)]',
            )}
            role="group"
            aria-label="Color presets"
          >
            {uniquePresets.map((norm) => {
              const selected = norm === currentHex;
              return (
                <button
                  key={norm}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => commitHexString(norm)}
                  aria-label={`Select color ${norm}`}
                  aria-pressed={selected}
                  style={shapeStyle(presetRadius, {
                    backgroundColor: norm,
                    '--swatch-s': `${presetSize}px`,
                  } as CSSProperties)}
                  className={withHitArea(
                    'monolith-shape monolith-focusable inline-flex items-center justify-center',
                    'size-[var(--swatch-s)] pointer-coarse:size-[var(--touch-min)]',
                    'border transition-[transform,scale,border-color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                    'hover:scale-110 motion-reduce:hover:scale-100',
                    selected
                      ? 'border-2 border-[var(--ink-primary)]'
                      : 'border-[var(--border-strong)] enabled:hover:border-[var(--border-hover)]',
                  )}
                >
                  {selected ? (
                    <Check
                      size={12}
                      style={{
                        color:
                          Math.abs(apcaContrast(ROOT_COLORS.light, norm)) >=
                          Math.abs(apcaContrast(ROOT_COLORS.dark, norm))
                            ? ROOT_COLORS.light
                            : ROOT_COLORS.dark,
                      }}
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
    </>
  );

  return (
    // eslint-disable-next-line jsx-a11y/role-supports-aria-props -- composite color picker surfaces validation state on its group root in addition to the hex input
    <div
      data-slot="color-picker"
      ref={measureRef}
      id={id}
      role="group"
      aria-label={ariaLabel}
      aria-invalid={isInvalid || undefined}
      aria-describedby={mergeAriaIds(ariaDescribedBy, fieldDescribedBy)}
      data-invalid={isInvalid ? '' : undefined}
      style={shapeStyle(outerRadius, { padding: `${containerPad}px` })}
      className={cn(
        'monolith-shape flex flex-col w-full max-w-[var(--panel-picker-max)]',
        isDense ? 'gap-[var(--space-sibling)]' : 'gap-[var(--space-loose)]',
        isInvalid
          ? 'bg-[var(--surface-2)] border border-[var(--status-danger-border)] [transition:none]'
          : 'bg-[var(--surface-2)] border border-[var(--border-subtle)]',
        isDisabled && 'opacity-[var(--disabled-opacity)] pointer-events-none',
        className,
      )}
    >
      <ConcentricProvider
        reset={isSpaciousPanel}
        outerShortSide={measuredShortSide}
        accumulatedPadding={containerPad}
        borderWidth={1}
      >
        {panelContent}
      </ConcentricProvider>
    </div>
  );
}
