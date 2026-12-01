import { describe, it, expect, vi } from 'vitest';
import { render as rtlRender, screen, fireEvent } from '@testing-library/react';
import { MenuList } from '@mui/material';
import type { ReactElement } from 'react';
import { AnnotationCard, type AnnotationCardProps } from './AnnotationCard';
import { resolveLabels } from '../utils/annotationLabels';
import type { IIIFAnnotation } from '../types/iiif';

// Cards live in Mirador's MenuList.
const inList = (ui: ReactElement) => <MenuList>{ui}</MenuList>;
const render = (ui: ReactElement) => {
  const r = rtlRender(inList(ui));
  return { ...r, rerender: (next: ReactElement) => r.rerender(inList(next)) };
};

vi.mock('mirador', () => ({
  SanitizedHtml: ({ htmlString }: { htmlString: string }) => <span>{htmlString}</span>,
}));

const scientific = {
  id: 'a1',
  type: 'Annotation',
  motivation: 'describing',
  label: { en: ['Pigment A'] },
  metadata: [{ label: { en: ['Technique'] }, value: { en: ['XRF'] } }],
  target: 'canvas#xywh=0,0,10,10',
} as unknown as IIIFAnnotation;

function props(over: Partial<AnnotationCardProps> = {}): AnnotationCardProps {
  return {
    annotation: { id: 'a1', content: 'Plain text', tags: ['tag1'] },
    resource: undefined,
    isScientific: false,
    selected: false,
    isHovered: false,
    showFilterBadge: false,
    backLink: null,
    hasSections: false,
    textLabels: resolveLabels(),
    ruleSet: 'iiif',
    prefs: ['en'],
    showAnnotationId: 'menu',
    windowId: 'w1',
    canvasAnnotationIds: ['a1'],
    dispatch: vi.fn(),
    addWindow: vi.fn(),
    selectAnnotation: vi.fn(),
    onToggleSelect: vi.fn(),
    onHover: vi.fn(),
    registerRef: vi.fn(),
    ...over,
  };
}

describe('AnnotationCard', () => {
  it('default cards keep the list tab stop: the selected one, else the first', () => {
    const two = (selected: boolean) => (
      <MenuList>
        <AnnotationCard {...props({ annotation: { id: 'a1', content: 'One', tags: [] } })} />
        <AnnotationCard {...props({ annotation: { id: 'a2', content: 'Two', tags: [] }, selected })} />
      </MenuList>
    );
    const view = rtlRender(two(false));
    expect(screen.getAllByRole('menuitem').map((el) => el.tabIndex)).toEqual([0, -1]);
    view.rerender(two(true));
    expect(screen.getAllByRole('menuitem').map((el) => el.tabIndex)).toEqual([-1, 0]);
  });

  it('forwards a tab stop injected by the list (MUI 7 clones its active child)', () => {
    rtlRender(
      <MenuList>
        <AnnotationCard {...props({ annotation: { id: 'a1', content: 'One', tags: [] }, tabIndex: -1 })} />
        <AnnotationCard {...props({ annotation: { id: 'a2', content: 'Two', tags: [] }, tabIndex: 0 })} />
      </MenuList>,
    );
    expect(screen.getAllByRole('menuitem').map((el) => el.tabIndex)).toEqual([-1, 0]);
  });

  it('default card: shows content and tags, click toggles selection, hover is reported', () => {
    const p = props();
    render(<AnnotationCard {...p} />);
    const item = screen.getByRole('menuitem');
    expect(item).toHaveTextContent('Plain text');
    expect(screen.getByText('tag1')).toBeInTheDocument();
    fireEvent.click(item);
    expect(p.onToggleSelect).toHaveBeenCalledWith('a1');
    fireEvent.mouseEnter(item);
    expect(p.onHover).toHaveBeenCalledWith('a1');
    fireEvent.mouseLeave(item);
    expect(p.onHover).toHaveBeenLastCalledWith(null);
    expect(p.registerRef).toHaveBeenCalledWith('a1', item);
  });

  it('scientific card: labelled group, selection by click and keyboard', () => {
    const p = props({ resource: scientific, isScientific: true, selected: true });
    render(<AnnotationCard {...p} />);
    const card = screen.getByRole('group', { name: 'Pigment A' });
    expect(card).toHaveAttribute('aria-current', 'true');
    expect(card).not.toHaveAttribute('aria-expanded');
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(p.onToggleSelect).toHaveBeenCalledTimes(2);
  });

  it('shows the filter badge only when asked, on both kinds of card', () => {
    const { rerender } = render(<AnnotationCard {...props()} />);
    expect(screen.queryByRole('note')).toBeNull();
    rerender(<AnnotationCard {...props({ showFilterBadge: true })} />);
    expect(screen.getByRole('note')).toHaveTextContent(/hidden by the metadata filter/);
    rerender(<AnnotationCard {...props({ resource: scientific, isScientific: true, showFilterBadge: true })} />);
    expect(screen.getByRole('note')).toHaveTextContent(/hidden by the metadata filter/);
  });

  it('the filter badge text is a host label', () => {
    const textLabels = resolveLabels({ shownBecauseSelected: 'Visible car sélectionnée' });
    render(<AnnotationCard {...props({ showFilterBadge: true, textLabels })} />);
    expect(screen.getByRole('note')).toHaveTextContent('Visible car sélectionnée');
  });

  it('a click on an inner button does not select the annotation', () => {
    const p = props({ resource: scientific, isScientific: true, backLink: <button>Back</button> });
    render(<AnnotationCard {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(p.onToggleSelect).not.toHaveBeenCalled();
  });

  it('shows the note of a card kept by a link', () => {
    render(<AnnotationCard {...props({ linkedNote: 'shown because linked to B' })} />);
    expect(screen.getByRole('note')).toHaveTextContent('shown because linked to B');
  });
});
