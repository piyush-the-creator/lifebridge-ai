import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider, useLanguage } from '../i18n/LanguageContext';
import type { ResourceContact } from '../lib/resources';
import { ResourceList } from './ResourceList';

const contacts: ResourceContact[] = [
  {
    id: 'erss-112',
    number: '112',
    categories: ['emergency'],
    name: { en: 'National Emergency Number', hi: 'राष्ट्रीय आपातकालीन नंबर' },
    whenToCall: {
      en: 'Any life-threatening emergency.',
      hi: 'किसी भी जानलेवा आपात स्थिति में।',
    },
    source: 'National Portal of India (india.gov.in)',
  },
  {
    id: 'child-1098',
    number: '1098',
    categories: ['child'],
    name: { en: 'Child Helpline', hi: 'चाइल्ड हेल्पलाइन' },
    whenToCall: {
      en: 'A child is missing or in danger.',
      hi: 'बच्चा लापता या खतरे में हो।',
    },
    source: 'National Portal of India (india.gov.in)',
  },
];

function LanguageToggle() {
  const { setLanguage } = useLanguage();
  return (
    <button type="button" onClick={() => setLanguage('hi')}>
      Switch to Hindi
    </button>
  );
}

describe('ResourceList', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders contacts with large tel links and source notes', () => {
    render(
      <LanguageProvider>
        <ResourceList contacts={contacts} />
      </LanguageProvider>,
    );
    expect(
      screen.getByRole('heading', { name: 'Resource Connection', level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Call National Emergency Number: 112/ }),
    ).toHaveAttribute('href', 'tel:112');
    expect(
      screen.getByRole('link', { name: /Call Child Helpline: 1098/ }),
    ).toHaveAttribute('href', 'tel:1098');
    expect(screen.getAllByText(/National Portal of India/)).toHaveLength(2);
    expect(
      screen.getByText(/the AI never generates phone numbers/),
    ).toBeInTheDocument();
  });

  it('switches contact names and labels to Hindi with the UI language', async () => {
    render(
      <LanguageProvider>
        <LanguageToggle />
        <ResourceList contacts={contacts} />
      </LanguageProvider>,
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Switch to Hindi' }),
    );
    expect(screen.getByText('राष्ट्रीय आपातकालीन नंबर')).toBeInTheDocument();
    expect(screen.getByText('चाइल्ड हेल्पलाइन')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Resource Connection/, level: 2 }),
    ).toBeInTheDocument();
  });

  it('shows the 112 fallback message when there are no contacts', () => {
    render(
      <LanguageProvider>
        <ResourceList contacts={[]} />
      </LanguageProvider>,
    );
    expect(
      screen.getByText(/No matched contacts for this report/),
    ).toBeInTheDocument();
  });
});
