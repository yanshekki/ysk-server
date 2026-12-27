import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PRODUCT_NAME } from 'ysk-server-shared';
import { ProductWordmark } from './ProductWordmark';

describe('ProductWordmark', () => {
  it('renders YSK Server, not YSK.SERVER', () => {
    expect(PRODUCT_NAME).toBe('YSK Server');
    const { container } = render(<ProductWordmark />);
    const mark = container.querySelector('.arch-wordmark');
    expect(mark?.textContent).toBe('YSK Server');
    expect(mark?.textContent).not.toContain('YSK.SERVER');
    expect(screen.queryByText('YSK.SERVER')).not.toBeInTheDocument();
  });
});
