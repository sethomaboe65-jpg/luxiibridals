import type { ComponentProps, ReactNode } from 'react';

type Base = { label: string; name: string; hint?: ReactNode; error?: string; className?: string };
const ids = (name: string, hint?: ReactNode, error?: string) => ({
  id: name,
  'aria-describedby': [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(' ') || undefined,
  'aria-invalid': error ? true : undefined,
});
const Shell = ({ label, name, hint, error, className, children }: Base & { children: ReactNode }) => (
  <div className={`field ${className ?? ''}`}>
    <label htmlFor={name}>{label}</label>
    {hint && <span className="hint" id={`${name}-hint`}>{hint}</span>}
    {children}
    {error && <span className="error" id={`${name}-error`}>{error}</span>}
  </div>
);

export const Field = ({ label, name, hint, error, className, ...rest }: Base & Omit<ComponentProps<'input'>, 'className'>) => (
  <Shell {...{ label, name, hint, error, className }}><input className="input" name={name} {...ids(name, hint, error)} {...rest} /></Shell>
);
export const Area = ({ label, name, hint, error, className, ...rest }: Base & Omit<ComponentProps<'textarea'>, 'className'>) => (
  <Shell {...{ label, name, hint, error, className }}><textarea className="input" name={name} {...ids(name, hint, error)} {...rest} /></Shell>
);
export const Select = ({ label, name, hint, error, className, children, ...rest }: Base & Omit<ComponentProps<'select'>, 'className'>) => (
  <Shell {...{ label, name, hint, error, className }}><select className="input" name={name} {...ids(name, hint, error)} {...rest}>{children}</select></Shell>
);
export const Check = ({ label, name, hint, ...rest }: { label: ReactNode; name: string; hint?: string } & ComponentProps<'input'>) => (
  <label className="flex items-start gap-3"><input type="checkbox" name={name} className="mt-0.5" {...rest} /><span>{label}{hint && <span className="hint block">{hint}</span>}</span></label>
);
