import { FieldGroup, ListEditor, SelectField, TextField, focusSoon } from '@/app/(admin)/dashboard/phones/form-fields';
import { LAPTOP_LIMITS } from '@/lib/laptops/types';
import {
  LAPTOP_LIST_LIMITS,
  LAPTOP_SPEC_FIELDS,
  LAPTOP_SPEC_GROUP_KEYS,
  LAPTOP_SPEC_GROUP_OPTIONS,
  blankLaptopExtra,
  fieldId,
  nextRowKey,
  patchRow,
  removeRow,
  setLaptopSpecField,
  updateLaptopList,
  type LaptopDraftProps,
  type LaptopExtraRow,
  type LaptopSpecGroupKey,
  type LaptopSpecsDraft,
} from './form-model';

const YES_NO_OPTIONS = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
] as const;

/** One fieldset of structured spec fields (Processor, Display…). */
function SpecGroup<G extends LaptopSpecGroupKey>({
  group,
  draft,
  update,
  errors,
}: LaptopDraftProps & { group: G }): React.JSX.Element {
  const { legend, fields } = LAPTOP_SPEC_FIELDS[group];
  const values = draft.specs[group] as Record<string, string>;
  return (
    <FieldGroup legend={legend}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {fields.map((field) => {
          const path = `specs.${group}.${field.name}`;
          const set = (value: string): void =>
            update((d) => setLaptopSpecField(d, group, field.name as keyof LaptopSpecsDraft[G] & string, value));
          if (field.kind === 'yesno') {
            return (
              <SelectField
                key={field.name}
                path={path}
                label={field.label}
                value={(values[field.name] ?? '') as 'yes' | 'no' | ''}
                onChange={set}
                options={YES_NO_OPTIONS}
                emptyLabel="Not stated"
                error={errors[path]}
              />
            );
          }
          return (
            <TextField
              key={field.name}
              path={path}
              label={field.label}
              value={values[field.name] ?? ''}
              onChange={set}
              maxLength={field.kind === 'number' ? 12 : field.max}
              placeholder={field.placeholder}
              inputMode={field.kind === 'number' ? 'decimal' : undefined}
              error={errors[path]}
            />
          );
        })}
      </div>
    </FieldGroup>
  );
}

function ExtraFields({
  row,
  update,
  errors,
}: {
  row: LaptopExtraRow;
  update: LaptopDraftProps['update'];
  errors: LaptopDraftProps['errors'];
}): React.JSX.Element {
  const base = `specs.extras.${row.key}`;
  const patch = (change: Partial<LaptopExtraRow>): void =>
    update((d) => updateLaptopList(d, 'specs.extras', (rows) => patchRow(rows, row.key, change)));
  return (
    <>
      <SelectField
        path={`${base}.group`}
        label="Section"
        value={row.group}
        onChange={(group) => patch({ group })}
        options={LAPTOP_SPEC_GROUP_OPTIONS}
        error={errors[`${base}.group`]}
      />
      <TextField
        path={`${base}.label`}
        label="Name"
        value={row.label}
        onChange={(label) => patch({ label })}
        maxLength={40}
        placeholder="e.g. Stylus"
        error={errors[`${base}.label`]}
      />
      <TextField
        path={`${base}.value`}
        label="Value"
        value={row.value}
        onChange={(value) => patch({ value })}
        maxLength={LAPTOP_LIMITS.longText}
        placeholder="e.g. Active pen, sold separately"
        error={errors[`${base}.value`]}
        className="sm:col-span-2"
      />
    </>
  );
}

/** Every structured field of the laptop spec table, grouped as the page shows them. All optional. */
export default function SpecsFields({ draft, update, errors }: LaptopDraftProps): React.JSX.Element {
  const props = { draft, update, errors };
  return (
    <>
      <p className="font-mono text-sm text-foreground/80">
        Fill what you know; empty fields are simply left off the page. Put units in the value only where the label has
        none. Configurations (chip, RAM, storage and price) go under Variants, colours and prices.
      </p>
      {LAPTOP_SPEC_GROUP_KEYS.map((group) => (
        <SpecGroup key={group} group={group} {...props} />
      ))}

      <ListEditor
        path="specs.extras"
        legend="Extra rows"
        description="Anything the fields above do not cover, such as a stylus, a security chip or certifications. Each row joins the section you pick."
        rows={draft.specs.extras}
        max={LAPTOP_LIST_LIMITS['specs.extras']}
        noun="extra row"
        onAdd={() => {
          const key = nextRowKey();
          update((d) => updateLaptopList(d, 'specs.extras', (rows) => [...rows, blankLaptopExtra(key)]));
          focusSoon(fieldId(`specs.extras.${key}.label`));
        }}
        onRemove={(key) => update((d) => updateLaptopList(d, 'specs.extras', (rows) => removeRow(rows, key)))}
        error={errors['specs.extras']}
        renderRow={(row) => <ExtraFields row={row} update={update} errors={errors} />}
      />
    </>
  );
}
