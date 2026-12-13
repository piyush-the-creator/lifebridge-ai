import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TextInput } from './TextInput';

describe('TextInput', () => {
  it('associates the label with the input', () => {
    render(<TextInput label="Email" type="email" />);
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('links the hint via aria-describedby', () => {
    render(<TextInput label="Message" hint="At least 10 characters." />);
    const input = screen.getByLabelText('Message');
    const hint = screen.getByText('At least 10 characters.');
    expect(input.getAttribute('aria-describedby')).toContain(hint.id);
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('announces errors and marks the input invalid', () => {
    render(<TextInput label="Email" error="Enter a valid email address." />);
    const input = screen.getByLabelText('Email');
    const error = screen.getByRole('alert');
    expect(error).toHaveTextContent('Enter a valid email address.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(error.id);
  });

  it('describes the input by both hint and error', () => {
    render(<TextInput label="Message" hint="Be brief." error="Too short." />);
    const input = screen.getByLabelText('Message');
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    expect(describedBy).toContain(screen.getByText('Be brief.').id);
    expect(describedBy).toContain(screen.getByRole('alert').id);
  });

  it('reports typed values through onChange', async () => {
    const onChange = vi.fn();
    render(<TextInput label="Name" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText('Name'), 'Asha');
    expect(onChange).toHaveBeenCalledTimes(4);
  });
});
