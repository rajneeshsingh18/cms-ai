import { PHONE_LIMITS } from '@/lib/phones/types';
import { FieldGroup, ListEditor, SelectField, TextAreaField, TextField, focusSoon } from './form-fields';
import {
  CAMERA_ROLE_OPTIONS,
  LIST_LIMITS,
  SPEC_FIELDS,
  SPEC_GROUP_OPTIONS,
  blankCamera,
  blankExtra,
  fieldId,
  nextRowKey,
  patchRow,
  removeRow,
  setSpecField,
  updateList,
  type CameraRow,
  type DraftProps,
  type ExtraRow,
  type SpecGroupKey,
  type SpecsDraft,
} from './form-model';

const YES_NO_OPTIONS = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
] as const;

/** One fieldset of structured spec fields (Display, Battery…). */
function SpecGroup<G extends SpecGroupKey>({
  group,
  draft,
  update,
  errors,
}: DraftProps & { group: G }): React.JSX.Element {
  const { legend, fields } = SPEC_FIELDS[group];
  const values = draft.specs[group] as Record<string, string>;
  return (
    <FieldGroup legend={legend}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {fields.map((field) => {
          const path = `specs.${group}.${field.name}`;
          const set = (value: string): void =>
            update((d) => setSpecField(d, group, field.name as keyof SpecsDraft[G] & string, value));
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

function CameraFields({
  row,
  update,
  errors,
}: {
  row: CameraRow;
  update: DraftProps['update'];
  errors: DraftProps['errors'];
}): React.JSX.Element {
  const base = `specs.cameras.${row.key}`;
  const patch = (change: Partial<CameraRow>): void =>
    update((d) => updateList(d, 'specs.cameras', (rows) => patchRow(rows, row.key, change)));
  return (
    <>
      <SelectField
        path={`${base}.role`}
        label="Type"
        value={row.role}
        onChange={(role) => patch({ role })}
        options={CAMERA_ROLE_OPTIONS}
        emptyLabel="Choose…"
        error={errors[`${base}.role`]}
      />
      <TextField
        path={`${base}.megapixels`}
        label="Resolution (MP)"
        value={row.megapixels}
        onChange={(megapixels) => patch({ megapixels })}
        inputMode="decimal"
        maxLength={8}
        placeholder="e.g. 200"
        error={errors[`${base}.megapixels`]}
      />
      <TextField
        path={`${base}.aperture`}
        label="Aperture"
        value={row.aperture}
        onChange={(aperture) => patch({ aperture })}
        maxLength={12}
        placeholder="e.g. f/1.7"
        error={errors[`${base}.aperture`]}
      />
      <TextField
        path={`${base}.zoom`}
        label="Optical zoom"
        value={row.zoom}
        onChange={(zoom) => patch({ zoom })}
        maxLength={12}
        placeholder="e.g. 3x"
        error={errors[`${base}.zoom`]}
      />
      <TextField
        path={`${base}.features`}
        label="Features"
        value={row.features}
        onChange={(features) => patch({ features })}
        maxLength={PHONE_LIMITS.longText}
        placeholder="e.g. OIS, laser autofocus"
        error={errors[`${base}.features`]}
        className="sm:col-span-2"
      />
    </>
  );
}

function ExtraFields({
  row,
  update,
  errors,
}: {
  row: ExtraRow;
  update: DraftProps['update'];
  errors: DraftProps['errors'];
}): React.JSX.Element {
  const base = `specs.extras.${row.key}`;
  const patch = (change: Partial<ExtraRow>): void =>
    update((d) => updateList(d, 'specs.extras', (rows) => patchRow(rows, row.key, change)));
  return (
    <>
      <SelectField
        path={`${base}.group`}
        label="Section"
        value={row.group}
        onChange={(group) => patch({ group })}
        options={SPEC_GROUP_OPTIONS}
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
        maxLength={PHONE_LIMITS.longText}
        placeholder="e.g. S Pen, built in"
        error={errors[`${base}.value`]}
        className="sm:col-span-2"
      />
    </>
  );
}

/**
 * Every structured field of the spec table, grouped as the page shows them.
 * All optional: the page leaves out whatever is empty.
 */
export default function SpecsFields({ draft, update, errors }: DraftProps): React.JSX.Element {
  const props = { draft, update, errors };
  const { cameras, extras } = draft.specs;
  return (
    <>
      <p className="font-mono text-sm text-foreground/80">
        Fill what you know; empty fields are simply left off the page. Put units in the value only where the label has
        none.
      </p>
      <SpecGroup group="display" {...props} />
      <SpecGroup group="performance" {...props} />

      <ListEditor
        path="specs.cameras"
        legend="Cameras"
        description="Rear cameras first, starting with the main one, then the front camera."
        rows={cameras}
        max={LIST_LIMITS['specs.cameras']}
        noun="camera"
        onAdd={() => {
          const key = nextRowKey();
          const role = cameras.length === 0 ? 'main' : '';
          update((d) => updateList(d, 'specs.cameras', (rows) => [...rows, blankCamera(key, role)]));
          focusSoon(fieldId(`specs.cameras.${key}.${role ? 'megapixels' : 'role'}`));
        }}
        onRemove={(key) => update((d) => updateList(d, 'specs.cameras', (rows) => removeRow(rows, key)))}
        error={errors['specs.cameras']}
        renderRow={(row) => <CameraFields row={row} update={update} errors={errors} />}
      />

      <SpecGroup group="video" {...props} />
      <SpecGroup group="battery" {...props} />
      <SpecGroup group="build" {...props} />
      <SpecGroup group="software" {...props} />
      <SpecGroup group="connectivity" {...props} />
      <SpecGroup group="audio" {...props} />

      <FieldGroup legend="Sensors">
        <TextAreaField
          path="specs.sensors"
          label="Sensors, separated by commas"
          value={draft.specs.sensors}
          onChange={(sensors) => update((d) => ({ ...d, specs: { ...d.specs, sensors } }))}
          maxLength={PHONE_LIMITS.longText}
          rows={2}
          placeholder="e.g. Ultrasonic fingerprint, accelerometer, gyro, barometer"
          error={errors['specs.sensors']}
        />
      </FieldGroup>

      <ListEditor
        path="specs.extras"
        legend="Extra rows"
        description="Anything the fields above do not cover, such as a stylus, SAR values or network bands. Each row joins the section you pick."
        rows={extras}
        max={LIST_LIMITS['specs.extras']}
        noun="extra row"
        onAdd={() => {
          const key = nextRowKey();
          update((d) => updateList(d, 'specs.extras', (rows) => [...rows, blankExtra(key)]));
          focusSoon(fieldId(`specs.extras.${key}.label`));
        }}
        onRemove={(key) => update((d) => updateList(d, 'specs.extras', (rows) => removeRow(rows, key)))}
        error={errors['specs.extras']}
        renderRow={(row) => <ExtraFields row={row} update={update} errors={errors} />}
      />
    </>
  );
}
