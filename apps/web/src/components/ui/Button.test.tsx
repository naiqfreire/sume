import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('shows a pointer cursor while enabled', () => {
    render(<Button>Aprovar</Button>);

    expect(screen.getByRole('button', { name: 'Aprovar' })).toHaveClass(
      'cursor-pointer',
    );
  });

  it('keeps the not-allowed cursor while disabled', () => {
    render(<Button disabled>Rejeitar</Button>);

    const button = screen.getByRole('button', { name: 'Rejeitar' });
    expect(button).toHaveClass('disabled:cursor-not-allowed');
    expect(button).toBeDisabled();
  });
});
