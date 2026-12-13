import {
  FieldError,
  ListEditor,
  TextField,
  describedBy,
  focusSoon,
  hintClass,
  inputClass,
  labelClass,
  secondaryButton,
} from '@/app/(admin)/dashboard/phones/form-fields';
import { formatInr } from '@/lib/laptops/format';
import { LAPTOP_LIMITS } from '@/lib/laptops/types';
import {
  LAPTOP_LIST_LIMITS,
  blankColor,
  blankLaptopVariant,
  blankStore,
  fieldId,
  nextRowKey,
  patchRow,
  previewLaptopPriceFrom,
  removeRow,
  todayIso,
  updateLaptopList,
  type ColorRow,
  type LaptopDraftProps,
  type LaptopVariantRow,
  type StoreRow,
} from './form-model';

type RowProps<T> = { row: T; update: LaptopDraftProps['update']; errors: LaptopDraftProps['errors'] };

function VariantFields({ row, update, errors }: RowProps<LaptopVariantRow>): React.JSX.Element {
  const base = `variants.${row.key}`;
  const patch = (change: Partial<LaptopVariantRow>): void =>
    update((d) => updateLaptopList(d, 'variants', (rows) => patchRow(rows, row.key, change)));
  return (
    <>
      <TextField
        path={`${base}.processor`}
        label="Processor"
        value={row.processor}
        onChange={(processor) => patch({ processor })}
        maxLength={LAPTOP_LIMITS.shortText}
        placeholder="e.g. Core Ultra 7 155H"
        hint="Only when the laptop is sold with several chips."
        error={errors[`${base}.processor`]}
      />
      <TextField
        path={`${base}.graphics`}
        label="Graphics"
        value={row.graphics}
        onChange={(graphics) => patch({ graphics })}
        maxLength={LAPTOP_LIMITS.shortText}
        placeholder="e.g. RTX 4060"
        hint="Only when the laptop is sold with several graphics chips."
        error={errors[`${base}.graphics`]}
      />
      <TextField
        path={`${base}.ramGb`}
        label="RAM (GB)"
        value={row.ramGb}
        onChange={(ramGb) => patch({ ramGb })}
        inputMode="decimal"
        maxLength={4}
        placeholder="e.g. 16"
        error={errors[`${base}.ramGb`]}
      />
      <TextField
        path={`${base}.storageGb`}
        label="Storage (GB, 1 TB = 1024)"
        value={row.storageGb}
        onChange={(storageGb) => patch({ storageGb })}
        inputMode="decimal"
        maxLength={6}
        placeholder="e.g. 512"
        error={errors[`${base}.storageGb`]}
      />
      <TextField
        path={`${base}.price`}
        label="Launch price (₹)"
        value={row.price}
        onChange={(price) => patch({ price })}
        inputMode="numeric"
        maxLength={14}
        placeholder="e.g. 1,29,990"
        error={errors[`${base}.price`]}
      />
    </>
  );
}

function ColorFields({ row, update, errors }: RowProps<ColorRow>): React.JSX.Element {
  const base = `colors.${row.key}`;
  const swatchId = fieldId(`${base}.hex`);
  const swatchError = errors[`${base}.hex`];
  const patch = (change: Partial<ColorRow>): void =>
    update((d) => updateLaptopList(d, 'colors', (rows) => patchRow(rows, row.key, change)));
  return (
    <>
      <TextField
        path={`${base}.name`}
        label="Colour name"
        value={row.name}
        onChange={(name) => patch({ name })}
        maxLength={40}
        placeholder="e.g. Platinum Silver"
        error={errors[`${base}.name`]}
      />
      <div className="space-y-1.5">
        <label htmlFor={swatchId} className={labelClass}>
          Swatch
        </label>
        <div className="flex items-center gap-3">
          <input
            id={swatchId}
            type="color"
            value={row.hex}
            onChange={(event) => patch({ hex: event.target.value.toLowerCase() })}
            aria-invalid={swatchError ? true : undefined}
            aria-describedby={describedBy(swatchId, true, Boolean(swatchError))}
            className="h-11 w-16 cursor-pointer rounded-md border-2 border-foreground/70 bg-white p-1 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          />
          <span className="font-mono text-sm tabular-nums">{row.hex}</span>
        </div>
        <p id={`${swatchId}-hint`} className={hintClass}>
          Tints the drawn laptop. AI picks are approximate.
        </p>
        <FieldError id={swatchId} message={swatchError} />
      </div>
    </>
  );
}

function StoreFields({ row, update, errors }: RowProps<StoreRow>): React.JSX.Element {
  const base = `stores.${row.key}`;
  const patch = (change: Partial<StoreRow>): void =>
    update((d) => updateLaptopList(d, 'stores', (rows) => patchRow(rows, row.key, change)));
  return (
    <>
      <TextField
        path={`${base}.store`}
        label="Store"
        value={row.store}
        onChange={(store) => patch({ store })}
        maxLength={40}
        placeholder="e.g. Amazon"
        error={errors[`${base}.store`]}
      />
      <TextField
        path={`${base}.price`}
        label="Price (₹)"
        value={row.price}
        onChange={(price) => patch({ price })}
        inputMode="numeric"
        maxLength={14}
        placeholder="e.g. 1,19,990"
        error={errors[`${base}.price`]}
      />
      <TextField
        path={`${base}.url`}
        label="Link"
        type="url"
        inputMode="url"
        value={row.url}
        onChange={(url) => patch({ url })}
        maxLength={2000}
        placeholder="https://… or an Amazon ASIN"
        hint="The product page, or an Amazon ASIN. Shown as a sponsored link; Amazon links get the site's affiliate tag and show no price (Amazon's rule)."
        error={errors[`${base}.url`]}
        className="sm:col-span-2"
      />
    </>
  );
}

/** Configurations with launch prices, colours, and retailer links (ADR-021; the phone form's twin with chip fields). */
export default function PricesFields({ draft, update, errors }: LaptopDraftProps): React.JSX.Element {
  const priceFrom = previewLaptopPriceFrom(draft);
  const dateId = fieldId('priceUpdatedAt');

  return (
    <>
      <p className="font-mono text-sm text-foreground/80">
        {priceFrom
          ? `The page will say “from ${formatInr(priceFrom)}”: the lowest launch price, or else the lowest store price.`
          : 'Add a launch price or a store price to show a “from ₹…” price. Without one, the page shows no price.'}
      </p>

      <ListEditor
        path="variants"
        legend="Configurations"
        description="Each configuration sold: the chip and graphics where they differ, RAM and storage, and the launch price in rupees if known."
        rows={draft.variants}
        max={LAPTOP_LIST_LIMITS.variants}
        noun="configuration"
        onAdd={() => {
          const key = nextRowKey();
          update((d) => updateLaptopList(d, 'variants', (rows) => [...rows, blankLaptopVariant(key)]));
          focusSoon(fieldId(`variants.${key}.ramGb`));
        }}
        onRemove={(key) => update((d) => updateLaptopList(d, 'variants', (rows) => removeRow(rows, key)))}
        error={errors.variants}
        rowGridClassName="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        renderRow={(row) => <VariantFields row={row} update={update} errors={errors} />}
      />

      <ListEditor
        path="colors"
        legend="Colours"
        description="The colours it is sold in. The first one tints the drawn laptop when there is no photo."
        rows={draft.colors}
        max={LAPTOP_LIST_LIMITS.colors}
        noun="colour"
        onAdd={() => {
          const key = nextRowKey();
          update((d) => updateLaptopList(d, 'colors', (rows) => [...rows, blankColor(key)]));
          focusSoon(fieldId(`colors.${key}.name`));
        }}
        onRemove={(key) => update((d) => updateLaptopList(d, 'colors', (rows) => removeRow(rows, key)))}
        error={errors.colors}
        renderRow={(row) => <ColorFields row={row} update={update} errors={errors} />}
      />

      <ListEditor
        path="stores"
        legend="Where to buy"
        description="Retailer links with today's price. They open in a new tab and are marked as sponsored."
        rows={draft.stores}
        max={LAPTOP_LIST_LIMITS.stores}
        noun="store link"
        onAdd={() => {
          const key = nextRowKey();
          update((d) => updateLaptopList(d, 'stores', (rows) => [...rows, blankStore(key)]));
          focusSoon(fieldId(`stores.${key}.store`));
        }}
        onRemove={(key) => update((d) => updateLaptopList(d, 'stores', (rows) => removeRow(rows, key)))}
        error={errors.stores}
        renderRow={(row) => <StoreFields row={row} update={update} errors={errors} />}
      />

      <div className="space-y-1.5">
        <label htmlFor={dateId} className={labelClass}>
          Prices checked on
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <input
            id={dateId}
            name="priceUpdatedAt"
            type="date"
            value={draft.priceUpdatedAt}
            onChange={(event) => {
              const priceUpdatedAt = event.target.value;
              update((d) => ({ ...d, priceUpdatedAt }));
            }}
            aria-invalid={errors.priceUpdatedAt ? true : undefined}
            aria-describedby={describedBy(dateId, true, Boolean(errors.priceUpdatedAt))}
            className={`${inputClass} max-w-56`}
          />
          <button
            type="button"
            onClick={() => {
              const priceUpdatedAt = todayIso();
              update((d) => ({ ...d, priceUpdatedAt }));
            }}
            className={secondaryButton}
          >
            Set to today
          </button>
        </div>
        <p id={`${dateId}-hint`} className={hintClass}>
          Shown next to the prices, and the month appears in the page title. Update it whenever you check prices.
        </p>
        <FieldError id={dateId} message={errors.priceUpdatedAt} />
      </div>
    </>
  );
}
