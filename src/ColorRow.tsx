import { ColorPickerModal, DropdownItem, showModal } from '@decky/ui';
import { Choice, hexToHsl, hslToHex, isHex } from './colors';

const PICK = 'pick';

const Name = ({ color, text }: { color: string; text: string }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
    <span style={{ width: 14, height: 14, borderRadius: 7, background: color, boxShadow: '0 0 0 1px rgba(255,255,255,.35)' }} />{text}
  </span>
);

export function ColorRow({ label, value, choices, onChange }: { label: string; value: string; choices: Choice[]; onChange: (v: string) => void }) {
  const own = isHex(value) && !choices.some((c) => c.data === value);
  const pick = () => {
    const [defaultH, defaultS, defaultL] = hexToHsl(isHex(value) ? value : '#4CC2FF');
    showModal(<ColorPickerModal closeModal={() => {}} title={label} defaultH={defaultH} defaultS={defaultS} defaultL={defaultL}
      onConfirm={(hsl) => onChange(hslToHex(hsl))} />);
  };
  return (
      <DropdownItem label={label} selectedOption={value}
        rgOptions={[
          ...choices.map((c) => ({ data: c.data, label: <Name color={c.swatch} text={c.label} /> })),
          ...(own ? [{ data: value, label: <Name color={value} text="Your colour" /> }] : []),
          { data: PICK, label: 'Pick a colour…' },
        ]}
        onChange={(o) => (o.data === PICK ? pick() : onChange(o.data))} />
  );
}
