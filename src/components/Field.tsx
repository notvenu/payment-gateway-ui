import type { ReactNode } from 'react';
import { Icon } from './Icon';

interface InputA11y {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}
interface Props {
  name: string; // used for ids
  label: string;
  error?: string;
  hint?: ReactNode;
  children: (a11y: InputA11y) => ReactNode;
}

/** Label + input slot + linked error. Every form field goes through here. */
export function Field({ name, label, error, hint, children }: Props) {
  const id = `field-${name}`;
  const errId = `${id}-error`;
  return (
    <div className="field">
      <div className="label-row">
        <label htmlFor={id}>{label}</label>
        {hint}
      </div>
      {children({
        id,
        'aria-describedby': error ? errId : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      <p id={errId} className="error" hidden={!error}>
        <Icon name="alert" size={14} />
        <span>{error}</span>
      </p>
    </div>
  );
}
