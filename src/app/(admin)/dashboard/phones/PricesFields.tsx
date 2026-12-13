import { formatInr } from '@/lib/phones/format';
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
} from './form-fields';
import {
  LIST_LIMITS,
  blankColor,
  blankStore,
  blankVariant,
  fieldId,
  nextRowKey,
  patchRow,
  previewPriceFrom,
  removeRow,
  todayIso,
  updateList,
  type ColorRow,
  type DraftProps,
  type StoreRow,
  type VariantRow,
} from './form-model';

type RowProps<T> = { row: T; update: DraftProps['update']; errors: DraftProps['errors'] };

function VariantFields({ row, update, errors }: RowProps<VariantRow>): React.JSX.Element {
  const base = `variants.${row.key}`;
  const patch = (change: Partial<VariantRow>): void =>
    update((d) => updateList(d, 'variants', (rows) => patchRow(rows, row.key, change)));
  return (
    <>
      <TextField
        path={`${base}.ramGb`}
        label="RAM (GB)"
        value={row.ramGb}
        onChange={(ramGb) => patch({ ramGb })}
        inputMode="decimal"
        maxLength={4}
        placeholder="e.g. 12"
        error={errors[`${base}.ramGb`]}
      />
      <TextField
        path={`${base}.storageGb`}
        label="Storage (GB, 1 TB = 1024)"
        value={row.storageGb}
        onChange={(storageGb) => patch({ storageGb })}
        inputMode="decimal"
        maxLength={5}
        placeholder="e.g. 256"
        error={errors[`${base}.storageGb`]}
      />
      <TextField
        path={`${base}.price`}
        label="Launch price (₹)"
        value={row.price}
        onChange={(price) => patch({ price })}
        inputMode="numeric"
        maxLength={14}
        placeholder="e.g. 1,24,999"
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
    update((d) => updateList(d, 'colors', (rows) => patchRow(rows, row.key, change)));
  return (
    <>
      <TextField
        path={`${base}.name`}
        label="Colour name"
        value={row.name}
        onChange={(name) => patch({ name })}
        maxLength={40}
        placeholder="e.g. Phantom Black"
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
          Tints the drawn phone. AI picks are approximate.
        </p>
        <FieldError id={swatchId} message={swatchError} />
      </div>
    </>
  );
}

function StoreFields({ row, update, errors }: RowProps<StoreRow>): React.JSX.Element {
  const base = `stores.${row.key}`;
  const patch = (change: Partial<StoreRow>): void =>
    update((d) => updateList(d, 'stores', (rows) => patchRow(rows, row.key, change)));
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
        placeholder="e.g. 1,09,999"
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

/** RAM/storage variants with launch prices, colours, and retailer links. */
export default function PricesFields({ draft, update, errors }: DraftProps): React.JSX.Element {
  const priceFrom = previewPriceFrom(draft);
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
        legend="Variants"
        description="Each RAM and storage combination sold, with its launch price in rupees if known."
        rows={draft.variants}
        max={LIST_LIMITS.variants}
        noun="variant"
        onAdd={() => {
          const key = nextRowKey();
          update((d) => updateList(d, 'variants', (rows) => [...rows, blankVariant(key)]));
          focusSoon(fieldId(`variants.${key}.ramGb`));
        }}
        onRemove={(key) => update((d) => updateList(d, 'variants', (rows) => removeRow(rows, key)))}
        error={errors.variants}
        rowGridClassName="grid gap-4 sm:grid-cols-3"
        renderRow={(row) => <VariantFields row={row} update={update} errors={errors} />}
      />

      <ListEditor
        path="colors"
        legend="Colours"
        description="The colours it is sold in. The first one tints the drawn phone when there is no photo."
        rows={draft.colors}
        max={LIST_LIMITS.colors}
        noun="colour"
        onAdd={() => {
          const key = nextRowKey();
          update((d) => updateList(d, 'colors', (rows) => [...rows, blankColor(key)]));
          focusSoon(fieldId(`colors.${key}.name`));
        }}
        onRemove={(key) => update((d) => updateList(d, 'colors', (rows) => removeRow(rows, key)))}
        error={errors.colors}
        renderRow={(row) => <ColorFields row={row} update={update} errors={errors} />}
      />

      <ListEditor
        path="stores"
        legend="Where to buy"
        description="Retailer links with today's price. They open in a new tab and are marked as sponsored."
        rows={draft.stores}
        max={LIST_LIMITS.stores}
        noun="store link"
        onAdd={() => {
          const key = nextRowKey();
          update((d) => updateList(d, 'stores', (rows) => [...rows, blankStore(key)]));
          focusSoon(fieldId(`stores.${key}.store`));
        }}
        onRemove={(key) => update((d) => updateList(d, 'stores', (rows) => removeRow(rows, key)))}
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
