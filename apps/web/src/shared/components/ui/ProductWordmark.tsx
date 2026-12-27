import { PRODUCT_NAME } from 'ysk-server-shared';

export type ProductWordmarkProps = {
  className?: string;
};

/**
 * Visible product brand. Frozen English in every locale.
 * Renders PRODUCT_NAME ("YSK Server"), not the dotted architectural form.
 */
export function ProductWordmark({ className }: ProductWordmarkProps) {
  const space = PRODUCT_NAME.indexOf(' ');
  const lead = space === -1 ? PRODUCT_NAME : PRODUCT_NAME.slice(0, space);
  const rest = space === -1 ? '' : PRODUCT_NAME.slice(space);
  return (
    <span className={['arch-wordmark', className].filter(Boolean).join(' ')}>
      {lead}
      {rest ? <span className="arch-wordmark__accent">{rest}</span> : null}
    </span>
  );
}
