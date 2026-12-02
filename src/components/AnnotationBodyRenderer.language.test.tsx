/**
 * Reader-language selection among TextualBodies that differ only by language
 * (IIIF Presentation 3 §4.4), for v3 and v2 sources, plus the language-aware
 * metadata rendering through LanguageProvider.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AnnotationBodyRenderer } from './AnnotationBodyRenderer';
import { MetadataDisplay } from './MetadataDisplay';
import { LanguageProvider } from '../utils/LanguageContext';
import type { AnnotationBody } from '../types/iiif';

vi.mock('react-plotly.js', () => ({ default: () => <div data-testid="plotly" /> }));

const props = { dispatch: vi.fn(), addWindow: vi.fn(() => ({ type: 'ADD_WINDOW' })) };

const v3Bodies: AnnotationBody[] = [
  { type: 'TextualBody', value: 'Lead white', language: 'en', purpose: 'describing', format: 'text/plain' },
  { type: 'TextualBody', value: 'Blanc de plomb', language: 'fr', purpose: 'describing', format: 'text/plain' },
];

describe('language through the React tree', () => {
  it('renders only the French body under LanguageProvider language="fr"', () => {
    render(
      <LanguageProvider language="fr">
        <AnnotationBodyRenderer body={v3Bodies} {...props} />
      </LanguageProvider>,
    );
    expect(screen.getByText('Blanc de plomb')).toBeInTheDocument();
    expect(screen.queryByText('Lead white')).toBeNull();
  });

  it('renders the English body for language="en"', () => {
    render(
      <LanguageProvider language="en">
        <AnnotationBodyRenderer body={v3Bodies} {...props} />
      </LanguageProvider>,
    );
    expect(screen.getByText('Lead white')).toBeInTheDocument();
    expect(screen.queryByText('Blanc de plomb')).toBeNull();
  });

  it('MetadataDisplay shows all values of the reader language only', () => {
    render(
      <LanguageProvider language="fr">
        <MetadataDisplay
          label={{ en: ['Pigment'], fr: ['Pigment FR'] }}
          metadata={[
            {
              label: { en: ['Colour'], fr: ['Couleur'] },
              value: { en: ['White'], fr: ['Blanc', 'Clair'] },
            },
          ]}
        />
      </LanguageProvider>,
    );
    expect(screen.getByText('Pigment FR')).toBeInTheDocument();
    expect(screen.getByText(/Couleur/)).toBeInTheDocument();
    expect(screen.getByText(/Blanc/)).toHaveTextContent('Blanc, Clair');
    expect(screen.queryByText(/White/)).toBeNull();
  });

  it('MetadataDisplay fallback link label is English and overridable', () => {
    const entry = { id: 'https://iiif.example.org/see' };
    const { unmount } = render(<MetadataDisplay seeAlso={entry} />);
    expect(screen.getByRole('link', { name: 'Linked resource' })).toBeInTheDocument();
    unmount();
    render(<MetadataDisplay seeAlso={entry} fallbackLinkLabel="Ressource liée" />);
    expect(screen.getByRole('link', { name: 'Ressource liée' })).toBeInTheDocument();
  });
});
