import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../Icon.tsx';

type Variant = 'primary' | 'secondary' | 'quiet' | 'reward';

interface Shared {
  variant?: Variant;
  large?: boolean;
  icon?: IconName;
  iconEnd?: IconName;
  block?: boolean;
  children: ReactNode;
}

function classes(variant: Variant, large?: boolean, block?: boolean, extra?: string) {
  return ['button', `button--${variant}`, large && 'button--large', block && 'button--block', extra]
    .filter(Boolean)
    .join(' ');
}

function Content({ icon, iconEnd, children }: Pick<Shared, 'icon' | 'iconEnd' | 'children'>) {
  return (
    <>
      {icon && <Icon name={icon} />}
      <span className="button__text">{children}</span>
      {iconEnd && <Icon name={iconEnd} />}
    </>
  );
}

/** Schaltfläche aus gefaltetem Papier, die sich eindrücken lässt. */
export const Button = forwardRef<
  HTMLButtonElement,
  Shared & ButtonHTMLAttributes<HTMLButtonElement>
>(function Button(
  {
    variant = 'primary',
    large,
    icon,
    iconEnd,
    block,
    className,
    children,
    type = 'button',
    onClick,
    ...rest
  },
  ref,
) {
  // Mit `aria-disabled` gesperrt, etwa während des Speicherns, behält die Schaltfläche
  // den Fokus, löst aber nichts aus und schickt auch kein Formular ab
  const blocked = rest['aria-disabled'] === true || rest['aria-disabled'] === 'true';
  return (
    <button
      ref={ref}
      type={type}
      className={classes(variant, large, block, className)}
      {...rest}
      onClick={(event) => {
        if (blocked) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    >
      <Content icon={icon} iconEnd={iconEnd}>
        {children}
      </Content>
    </button>
  );
});

/** Verweis im Aussehen einer Schaltfläche. */
export function ButtonLink({
  to,
  variant = 'primary',
  large,
  icon,
  iconEnd,
  block,
  children,
  className,
  viewTransition,
  label,
}: Shared & {
  to: string;
  className?: string;
  viewTransition?: boolean;
  /** Vollständiger Name, wenn der sichtbare Text allein nicht eindeutig ist. Er beginnt mit dem sichtbaren Text. */
  label?: string;
}) {
  return (
    <Link
      to={to}
      className={classes(variant, large, block, className)}
      viewTransition={viewTransition}
      aria-label={label}
    >
      <Content icon={icon} iconEnd={iconEnd}>
        {children}
      </Content>
    </Link>
  );
}
