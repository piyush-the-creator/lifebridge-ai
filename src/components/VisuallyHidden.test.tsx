import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VisuallyHidden } from './VisuallyHidden';

describe('VisuallyHidden', () => {
  it('renders text available to screen readers only', () => {
    render(<VisuallyHidden>Loading results</VisuallyHidden>);
    const text = screen.getByText('Loading results');
    expect(text).toBeInTheDocument();
    expect(text.className).toContain('sr-only');
  });
});
