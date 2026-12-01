/**
 * AnnotationCard
 * One entry of the annotation panel: Mirador-style item for a plain annotation, or a
 * scientific card (classification summary, or metadata + body renderer).
 */

import React from 'react';
import { SanitizedHtml } from 'mirador';
import { Box, Typography, MenuItem, ListItemText, Chip } from '@mui/material';
import type { AnnotationBody, IIIFAnnotation } from '../types/iiif';
import type { SpectrumData } from '../types/dataset';
import type { AnnotationBodyLabels } from '../types/mirador';
import { annotationHeading } from '../utils/annotationTitle';
import { classificationKind } from '../utils/classificationModel';
import type { resolveLabels } from '../utils/annotationLabels';
import { bodyResourceIds } from '../utils/xyReading';
import { AnnotationBodyRenderer } from './AnnotationBodyRenderer';
import { AnnotationCardMenu } from './AnnotationCardMenu';
import { ClassificationCard } from './ClassificationCard';
import { CitedBy } from './CitedBy';
import { ErrorBoundary, ErrorNotice } from './ErrorBoundary';
import { MetadataDisplay } from './MetadataDisplay';

/** Banner shown on an annotation surfaced only because it is selected while filtered out. */
const FILTER_HIDDEN_BADGE = 'Shown because selected — hidden by the metadata filter';

/** Evaluates its render function in its own render so an enclosing boundary catches parent-built expressions. */
const InsideBoundary: React.FC<{ children: () => React.ReactNode }> = ({ children }) => <>{children()}</>;

/** Metadata block; links to a resource the bodies already present (a body's file or its raw source) are not repeated. */
const AnnotationMetadata: React.FC<
  Omit<React.ComponentProps<typeof MetadataDisplay>, 'hiddenSeeAlsoIds' | 'compact'> & { body?: unknown }
> = ({ body, ...rest }) => {
  const hidden = React.useMemo(() => bodyResourceIds(body), [body]);
  return <MetadataDisplay {...rest} hiddenSeeAlsoIds={hidden} compact />;
};

export interface AnnotationCardProps {
  /** Mirador's annotation item (`CanvasAnnotations` row). */
  annotation: { id: string; content: string | null; tags: string[] };
  /** Normalized resource of the annotation. */
  resource: IIIFAnnotation | undefined;
  /** Scientific card (classification, metadata or typed body) rather than Mirador's default item. */
  isScientific: boolean;
  /** Named as MUI's MenuList reads it on its children to pick the tab stop. */
  selected: boolean;
  /** Tab stop injected by MenuList (MUI 7); forwarded to the default item. */
  tabIndex?: number;
  isHovered: boolean;
  /** Listed only because it is selected while the metadata filter hides it. */
  showFilterBadge: boolean;
  /** Text of the "shown because linked to ..." note, when the card has one. */
  linkedNote?: string;
  /** "Back to ..." button, when this card is the one a followed link landed on. */
  backLink: React.ReactNode;
  /** The panel is split in sections (keeps the card clear of the sticky header). */
  hasSections: boolean;
  /** Resolved UI strings. */
  textLabels: ReturnType<typeof resolveLabels>;
  /** Host label overrides, passed down to the bodies. */
  labels?: AnnotationBodyLabels;
  ruleSet: string;
  prefs: string[];
  showAnnotationId: 'menu' | 'inline';
  propertyGroupOf?: (uri: string) => string | undefined;
  windowId: string;
  canvasAnnotationIds: string[];
  dispatch: (action: unknown) => void;
  addWindow: (config: { manifestId: string }) => unknown;
  selectAnnotation: (windowId: string, annotationId: string) => void;
  onDataLoaded?: (id: string, data: SpectrumData) => void;
  onVisibilityChange?: (id: string, visible: boolean) => void;
  /** Toggles the selection of this annotation. */
  onToggleSelect: (annotationId: string) => void;
  /** Hover / focus of a card (`null` when it ends). */
  onHover: (annotationId: string | null) => void;
  /** Registers the card element (`null` on unmount) for scrolling and focus. */
  registerRef: (annotationId: string, el: HTMLLIElement | null) => void;
}

export const AnnotationCard: React.FC<AnnotationCardProps> = ({
  annotation,
  resource,
  isScientific,
  selected: isSelected,
  tabIndex,
  isHovered,
  showFilterBadge,
  linkedNote,
  backLink,
  hasSections,
  textLabels,
  labels,
  ruleSet,
  prefs,
  showAnnotationId,
  propertyGroupOf,
  windowId,
  canvasAnnotationIds,
  dispatch,
  addWindow,
  selectAnnotation,
  onDataLoaded,
  onVisibilityChange,
  onToggleSelect,
  onHover,
  registerRef,
}) => {
  const setRef = (el: HTMLLIElement | null) => registerRef(annotation.id, el);
  const hoverProps = {
    onMouseEnter: () => onHover(annotation.id),
    onMouseLeave: () => onHover(null),
  };
  const filterBadge = (padRight?: boolean) =>
    showFilterBadge && (
      <Typography
        variant="caption"
        role="note"
        sx={{ display: 'block', mb: 0.5, ...(padRight ? { pr: 4.5 } : {}), color: 'warning.main' }}
      >
        {FILTER_HIDDEN_BADGE}
      </Typography>
    );
  const becauseNote = linkedNote ? (
    <Typography variant="caption" role="note" sx={{ display: 'block', mb: 0.5, color: 'text.secondary' }}>
      {linkedNote}
    </Typography>
  ) : null;
  const citedBy = <CitedBy annotationId={annotation.id} labels={labels} />;

  if (!isScientific) {
    // Render default annotation
    return (
      <MenuItem
        component="li"
        ref={setRef}
        onClick={() => onToggleSelect(annotation.id)}
        {...hoverProps}
        selected={isSelected}
        tabIndex={tabIndex}
        sx={{
          bgcolor: isHovered && !isSelected ? 'action.hover' : undefined,
          // Keep a scrolled-to card clear of the sticky section header.
          scrollMarginTop: hasSections ? 36 : undefined,
        }}
      >
        {filterBadge()}
        {becauseNote}
        {backLink}
        <ErrorBoundary resetKey={resource} label="annotation" fallback={<ErrorNotice />}>
          <InsideBoundary>
            {() => (
              <ListItemText
                primary={<SanitizedHtml ruleSet={ruleSet} htmlString={annotation.content ?? ''} />}
                secondary={annotation.tags?.map((tag) => (
                  <Chip component="span" size="small" variant="outlined" label={tag} key={tag} />
                ))}
                slotProps={{ primary: { variant: 'body2' } }}
              />
            )}
          </InsideBoundary>
        </ErrorBoundary>
        {citedBy}
      </MenuItem>
    );
  }

  // Render scientific annotation
  const body = resource?.body as AnnotationBody | AnnotationBody[] | undefined;
  const label = resource?.label;
  const annotationId = resource?.id;
  const isClassification = !!resource && !!classificationKind(resource.motivation);

  return (
    <Box
      component="li"
      ref={setRef}
      onClick={(e: React.MouseEvent<HTMLElement>) => {
        const target = e.target as Element;
        // Ignore portaled content (expand dialog) bubbling through the React tree.
        if (!e.currentTarget.contains(target)) return;
        // Buttons inside the body (Retry, Sign in, ...) must not also select the annotation.
        const control = target.closest?.('button, a, [role="button"]');
        if (control && e.currentTarget.contains(control)) return;
        onToggleSelect(annotation.id);
      }}
      role="group"
      aria-label={annotationHeading(resource, prefs) || undefined}
      aria-expanded={isClassification ? isSelected : undefined}
      aria-current={isSelected || undefined}
      tabIndex={0}
      onFocus={() => onHover(annotation.id)}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        onHover(null);
      }}
      // Keep MenuList roving focus / typeahead away from the body and its dialog.
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (e.target !== e.currentTarget) {
          e.stopPropagation();
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggleSelect(annotation.id);
        }
      }}
      {...hoverProps}
      sx={{
        position: 'relative',
        scrollMarginTop: hasSections ? 36 : undefined,
        p: 1.5,
        cursor: 'pointer',
        // A selected card is not greyed: focus shows as an outline only.
        bgcolor: isHovered && !isSelected ? 'action.hover' : 'transparent',
        borderBottom: '1px solid',
        borderColor: 'divider',
        borderLeft: '3px solid',
        borderLeftColor: isSelected ? 'primary.main' : isHovered ? 'action.hover' : 'transparent',
        '&:hover': { bgcolor: isSelected ? 'transparent' : 'action.hover' },
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
      }}
    >
      {filterBadge(true)}
      {becauseNote}
      <ErrorBoundary resetKey={resource} label="annotation" fallback={<ErrorNotice />}>
        <InsideBoundary>
          {() =>
            resource && isClassification ? (
              <ClassificationCard
                annotation={resource}
                isSelected={isSelected}
                labels={labels}
                ruleSet={ruleSet}
                showAnnotationId={showAnnotationId}
                propertyGroupOf={propertyGroupOf}
                windowId={windowId}
                selectAnnotation={selectAnnotation}
                canvasAnnotationIds={canvasAnnotationIds}
                beforeKicker={backLink}
                afterTitle={citedBy}
                renderOther={(rest) => (
                  <AnnotationBodyRenderer
                    body={rest}
                    annotationLabel={label}
                    dispatch={dispatch}
                    addWindow={addWindow}
                    isActive={isSelected}
                    ruleSet={ruleSet}
                    labels={labels}
                  />
                )}
              />
            ) : (
              <>
                <Box sx={{ position: 'absolute', top: 4, right: 4 }}>
                  <AnnotationCardMenu
                    annotationId={annotationId}
                    hideJson={showAnnotationId === 'inline'}
                    labels={textLabels}
                  />
                </Box>
                {/* Metadata (right padding keeps the title clear of the menu button) */}
                <Box sx={{ pr: 4.5 }}>
                  {backLink}
                  <AnnotationMetadata
                    label={label}
                    metadata={resource?.metadata}
                    annotationId={showAnnotationId === 'inline' ? annotationId : undefined}
                    seeAlso={resource?.seeAlso}
                    homepage={resource?.homepage}
                    rendering={resource?.rendering}
                    body={body}
                    ruleSet={ruleSet}
                  />
                  {citedBy}
                </Box>

                {/* Body renderer */}
                {body && (
                  <AnnotationBodyRenderer
                    body={body}
                    annotationLabel={label}
                    dispatch={dispatch}
                    addWindow={addWindow}
                    isActive={isSelected}
                    onDataLoaded={onDataLoaded}
                    onVisibilityChange={onVisibilityChange}
                    ruleSet={ruleSet}
                    annotationId={annotationId}
                    windowId={windowId}
                    selectAnnotation={selectAnnotation}
                    canvasAnnotationIds={canvasAnnotationIds}
                    labels={labels}
                  />
                )}

                {/* Tags */}
                {annotation.tags.length > 0 && (
                  <Box sx={{ mt: 1, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                    {annotation.tags.map((tag, idx) => (
                      <Typography
                        key={idx}
                        variant="caption"
                        sx={{ px: 0.75, py: 0.25, bgcolor: 'action.hover', borderRadius: 1 }}
                      >
                        {tag}
                      </Typography>
                    ))}
                  </Box>
                )}
              </>
            )
          }
        </InsideBoundary>
      </ErrorBoundary>
    </Box>
  );
};
