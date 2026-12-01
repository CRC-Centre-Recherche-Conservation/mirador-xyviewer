/**
 * ConnectedScientificAnnotationPlugin
 * Wraps Mirador's CanvasAnnotations: reads the annotations of the canvas from the Redux store,
 * applies the metadata filter, groups them by AnnotationPage and renders each as an
 * AnnotationCard, owning selection, hover, link navigation and the Back stack.
 */

import React, { useCallback, useContext, useMemo, useRef, useEffect, useState, useSyncExternalStore } from 'react';
import { connect, ReactReduxContext } from 'react-redux';
import { addWindow as miradorAddWindow } from 'mirador';
import { Box, Button, MenuList, Snackbar } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { getLocalizedString, resolvePreferredLanguages } from '../utils/localization';
import { LanguageProvider } from '../utils/LanguageContext';
import { classificationKind } from '../utils/classificationModel';
import type { Term } from '../utils/classificationModel';
import { fillTemplate, resolveLabels, sanitizeLabels } from '../utils/annotationLabels';
import { AnnotationSignIn } from '../components/AnnotationSignIn';
import { getAnnotationAuth } from '../services/annotationAuth';
import type { AnnotationPageRef } from '../services/annotationAuth';
import { filtersStore, facetGroupKey } from '../state/filtersStore';
import { TermActionsContext, type TermActionsValue, type TermFacetRef } from '../components/TermActionsContext';
import { linkNavigationStore } from '../state/linkNavigationStore';
import { DEFAULT_PLUGIN_CONFIG } from './defaultConfig';
import { LinkContext } from '../components/LinkContext';
import { EMPTY_LINK_INDEX, baseAnnotationId, getLinkIndex, type LinkIndex } from '../utils/linkIndex';
import { cancelPendingNavigation, useLinkController } from './useLinkController';
import { normalizeAnnotationResources, normalizeAnnotationPages } from '../utils/annotationNormalizer';
import type { AnnotationPageGroup } from '../utils/annotationNormalizer';
import { AnnotationCard } from '../components/AnnotationCard';
import { AnnotationPageSection } from '../components/AnnotationPageSection';
import type {
  AnnotationBody,
  IIIFAnnotation,
} from '../types/iiif';
import { isSpecificResourceBody, isItemsBody } from '../types/iiif';
import type { SpectrumData } from '../types/dataset';
import type { MiradorState, MiradorPlugin, AnnotationBodyLabels } from '../types/mirador';
import type { Dispatch, AnyAction } from 'redux';
import { containPlugin } from './containPlugin';
import { asPropertyGroupOf } from '../utils/termFacets';

/**
 * Check if body is a scientific type (Manifest or Dataset)
 * @internal Exposed for tests; not part of the public API.
 */
export function isScientificBodyType(type: string | undefined): boolean {
  return type === 'Manifest' || type === 'Dataset';
}

/**
 * Check if annotation has scientific body
 * @internal Exposed for tests; not part of the public API.
 */
export function hasScientificBody(body: unknown): boolean {
  if (!body) return false;
  const bodies = Array.isArray(body) ? body : [body];
  return bodies.some(b => isScientificBodyType((b as AnnotationBody | null)?.type));
}

/** Web Annotation body types rendered by the plugin (chips, evidence links, Choice and other item containers). */
function isWebAnnotationBody(body: AnnotationBody | null | undefined): boolean {
  return !!body && typeof body === 'object' && (isSpecificResourceBody(body) || isItemsBody(body));
}

/** Check if annotation has a SpecificResource or an item container (Choice, ...) body. */
function hasWebAnnotationBody(body: unknown): boolean {
  if (!body) return false;
  const bodies = Array.isArray(body) ? body : [body];
  return bodies.some(b => isWebAnnotationBody(b as AnnotationBody | null));
}

/**
 * Check if annotation has metadata that should be displayed
 * @internal Exposed for tests; not part of the public API.
 */
export function hasMetadata(annotation: IIIFAnnotation | undefined): boolean {
  if (!annotation) return false;
  return Array.isArray(annotation.metadata) && annotation.metadata.length > 0;
}

/**
 * Check if annotation should use custom rendering (scientific or Web Annotation body, OR has metadata)
 * @internal Exposed for tests; not part of the public API.
 */
export function shouldUseCustomRendering(annotation: IIIFAnnotation | undefined): boolean {
  if (!annotation) return false;
  return (
    !!classificationKind(annotation.motivation) ||
    hasScientificBody(annotation.body) ||
    hasWebAnnotationBody(annotation.body) ||
    hasMetadata(annotation)
  );
}

/**
 * Annotations to render: the filter-visible ones, plus the currently-selected
 * annotation even when the metadata filter has hidden it — so selecting it (via
 * search hit, canvas click, or deep link) still surfaces its body.
 * @internal Exposed for tests; not part of the public API.
 */
export function computeVisibleAnnotations<T extends { id: string }>(
  annotations: T[],
  hiddenAnnotationIds: Set<string>,
  selectedAnnotationId: string | undefined,
): T[] {
  return annotations.filter(
    (ann) => !hiddenAnnotationIds.has(ann.id) || ann.id === selectedAnnotationId,
  );
}

/**
 * True when an annotation is shown ONLY because it is selected while the metadata
 * filter would otherwise hide it (drives the "hidden by filter" badge).
 * @internal Exposed for tests; not part of the public API.
 */
export function shownOnlyBecauseSelected(
  id: string,
  hiddenAnnotationIds: Set<string>,
  selectedAnnotationId: string | undefined,
): boolean {
  return hiddenAnnotationIds.has(id) && id === selectedAnnotationId;
}

/**
 * Plugin wrapper component props
 */
interface TargetProps {
  annotations?: Array<{
    id: string;
    content: string | null;
    tags: string[];
    targetId: string;
  }>;
  windowId: string;
  canvasId?: string;
  selectedAnnotationId?: string;
  hoveredAnnotationIds?: string[];
  selectAnnotation: (windowId: string, annotationId: string) => void;
  deselectAnnotation: (windowId: string, annotationId: string) => void;
  hoverAnnotation: (windowId: string, annotationIds: string[]) => void;
  containerRef?: React.RefObject<HTMLElement>;
  /** Mirador's HTML sanitization rule set (iiif, liberal, mirador2, noHtml). */
  htmlSanitizationRuleSet?: string;
}

interface PluginWrapperProps {
  targetProps: TargetProps;
  TargetComponent: React.ComponentType<TargetProps>;
  // Connected props
  dispatch: (action: unknown) => void;
  addWindow: (config: { manifestId: string }) => unknown;
  annotationResources: Record<string, IIIFAnnotation>;
  /** Mirador config language (reader's language for IIIF language maps). */
  language?: string;
  /** UI string overrides from `config.scientificAnnotations.labels`. */
  labels?: AnnotationBodyLabels;
  /** `config.scientificAnnotations.showAnnotationId` (default 'menu'). */
  showAnnotationId?: 'menu' | 'inline';
  /** First annotation page of this canvas for which a sign-in can be offered. */
  signInPage?: AnnotationPageRef;
  /** Links between the annotations loaded for the window's manifest. */
  linkIndex?: LinkIndex;
  /** `config.scientificAnnotations.propertyGroupOf`. */
  propertyGroupOf?: (uri: string) => string | undefined;
  /** `config.scientificAnnotations.linkSubtitleMetadataLabel`. */
  linkSubtitleMetadataLabel?: string;
  /** Canvas the window shows (a panel in book view may show another). */
  windowCanvasId?: string;
  /** Canvases the window shows (two in book view). */
  visibleCanvasIds?: string[];
  /** Annotations hovered in the window (Mirador does not pass them to CanvasAnnotations). */
  hoveredAnnotationIds?: string[];
  /** The canvas's annotation pages in manifest order, with their labels. */
  pageGroups?: AnnotationPageGroup[];
  /** Rest of Mirador's wrap chain, when other plugins wrap the same target. */
  children?: React.ReactNode;
}

/**
 * Main plugin component that wraps CanvasAnnotations
 */
const ScientificAnnotationPluginComponent: React.FC<PluginWrapperProps> = ({
  targetProps,
  TargetComponent,
  dispatch,
  addWindow,
  annotationResources,
  language,
  labels,
  showAnnotationId = 'menu',
  signInPage,
  linkIndex = EMPTY_LINK_INDEX,
  linkSubtitleMetadataLabel,
  propertyGroupOf,
  windowCanvasId,
  visibleCanvasIds,
  hoveredAnnotationIds: hoveredFromState,
  pageGroups = EMPTY_PAGE_GROUPS,
  children,
}) => {
  const {
    annotations = [],
    windowId,
    canvasId,
    selectedAnnotationId,
    selectAnnotation,
    deselectAnnotation,
    hoverAnnotation,
    htmlSanitizationRuleSet,
  } = targetProps;
  const hoveredAnnotationIds = hoveredFromState ?? targetProps.hoveredAnnotationIds ?? EMPTY_IDS;
  const ruleSet = htmlSanitizationRuleSet ?? 'iiif';

  // Refs for scrolling to annotations
  const annotationRefs = useRef<Map<string, HTMLElement>>(new Map());

  // State for hidden annotations (from filters - only when metadataFiltersPlugin is used)
  const [hiddenAnnotationIds, setHiddenAnnotationIds] = useState<Set<string>>(new Set());

  // Subscribe to filter changes (only applies when metadataFiltersPlugin initializes filters)
  useEffect(() => {
    if (!windowId || !canvasId) return;
    const unsubscribe = filtersStore.subscribe((event) => {
      if (event.windowId === windowId && event.canvasId === canvasId && (event.type === 'update-hidden' || event.type === 'init')) {
        // Only apply filters if they were explicitly initialized by metadataFiltersPlugin
        if (filtersStore.hasFiltersInitialized(windowId, canvasId)) {
          setHiddenAnnotationIds(new Set(filtersStore.getHiddenAnnotationIds(windowId, canvasId)));
        }
      }
    });
    // Get initial hidden annotations only if filters are initialized
    if (filtersStore.hasFiltersInitialized(windowId, canvasId)) {
      setHiddenAnnotationIds(new Set(filtersStore.getHiddenAnnotationIds(windowId, canvasId)));
    }
    return unsubscribe;
  }, [windowId, canvasId]);

  const registerCardRef = useCallback((id: string, el: HTMLLIElement | null) => {
    if (el) annotationRefs.current.set(id, el);
    else annotationRefs.current.delete(id);
  }, []);

  // Scroll to selected annotation when selection changes (e.g., from clicking SVG on canvas)
  useEffect(() => {
    if (selectedAnnotationId) {
      const element = annotationRefs.current.get(selectedAnnotationId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [selectedAnnotationId]);

  // Determine if we have any annotations that need custom rendering
  // (scientific body OR has metadata)
  const customRenderingIds = useMemo(() => {
    const ids = new Set<string>();
    annotations.forEach(ann => {
      const resource = annotationResources[ann.id];
      if (resource && shouldUseCustomRendering(resource)) {
        ids.add(ann.id);
      }
    });
    return ids;
  }, [annotations, annotationResources]);

  // Ids on this canvas, for linking bodies to find their target annotation.
  const canvasAnnotationIds = useMemo(() => annotations.map((a) => a.id), [annotations]);

  const prefs = useMemo(() => resolvePreferredLanguages(language), [language]);

  const { context: linkContext, back } = useLinkController({
    windowId,
    canvasId,
    visibleCanvasIds,
    dispatch,
    selectAnnotation,
    hoverAnnotation,
    hoveredAnnotationIds,
    selectedAnnotationId,
    index: linkIndex,
    canvasAnnotationIds,
    annotationResources,
    hiddenIds: hiddenAnnotationIds,
    subtitleLabel: linkSubtitleMetadataLabel,
    prefs,
  });

  // Hover lights the zone and its linked zones; leaving clears it (debounced).
  const handleAnnotationHover = useCallback((annotationId: string | null) => {
    linkContext.hover(annotationId ? linkContext.groupOf(annotationId) : []);
  }, [linkContext]);

  // Term chips: filter by a term, highlight its annotations (same facet as the filter panel).
  const textLabels = useMemo(() => resolveLabels(labels), [labels]);
  const termActions = useMemo<TermActionsValue>(() => {
    const locate = (term: Term, facet: TermFacetRef): string | undefined => {
      if (!windowId || !canvasId) return undefined;
      return [facet.purpose]
        .flat()
        .map((purpose) => facetGroupKey(purpose, purpose === 'describing' ? facet.group : undefined))
        .find((group) => filtersStore.hasFacet(windowId, canvasId, group, term.key));
    };
    return {
      actionsFor: (term, facet) => {
        const group = locate(term, facet);
        if (!group || !windowId || !canvasId) return [];
        const filtering = filtersStore.isFacetActive(windowId, canvasId, group, term.key);
        return [
          {
            key: 'filter',
            label: fillTemplate(filtering ? textLabels.removeFilter : textLabels.filterBy, { term: term.label }),
            onClick: () => {
              filtersStore.toggleFacet(windowId, canvasId, group, term.key, 'only');
            },
          },
          {
            key: 'highlight',
            label: textLabels.highlightTerm,
            onClick: () => linkContext.hover(filtersStore.getAnnotationIdsWithValue(windowId, canvasId, group, term.key)),
          },
        ];
      },
      isFiltering: (term, facet) => {
        const group = locate(term, facet);
        return !!group && !!windowId && !!canvasId && filtersStore.isFacetActive(windowId, canvasId, group, term.key);
      },
      filterActiveLabel: textLabels.filterActive,
    };
    // The hidden set changes with every filter change: chips re-read the store.
  }, [windowId, canvasId, textLabels, linkContext, hiddenAnnotationIds]);
  const shownBecause =
    windowId && canvasId && hiddenAnnotationIds.size > 0 ? filtersStore.getShownBecauseLinked(windowId, canvasId) : undefined;

  // Back stack of followed links: dropped when the reader moves on.
  const nav = useSyncExternalStore(
    useCallback((cb: () => void) => linkNavigationStore.subscribe((w) => w === windowId && cb()), [windowId]),
    () => linkNavigationStore.get(windowId),
  );
  const shownCanvasIds = useMemo(
    () => (visibleCanvasIds?.length ? visibleCanvasIds : [windowCanvasId ?? canvasId]),
    [visibleCanvasIds, windowCanvasId, canvasId],
  );
  useEffect(() => {
    linkNavigationStore.reconcile(windowId, selectedAnnotationId, shownCanvasIds);
  }, [windowId, selectedAnnotationId, shownCanvasIds]);
  const reduxStore = useContext(ReactReduxContext)?.store;
  useEffect(
    () => () => {
      const st = reduxStore?.getState() as MiradorState | undefined;
      if (st && !st.windows?.[windowId]) {
        cancelPendingNavigation(windowId);
        linkNavigationStore.clear(windowId);
      }
    },
    [windowId, reduxStore],
  );

  // "Back" returns focus to the card it came from (the store survives a remount on canvas change).
  const wantedFocus = nav.focus;
  useEffect(() => {
    if (!wantedFocus || !selectedAnnotationId || baseAnnotationId(selectedAnnotationId) !== baseAnnotationId(wantedFocus)) return;
    const el = annotationRefs.current.get(selectedAnnotationId);
    if (!el) return;
    el.focus({ preventScroll: true });
    linkNavigationStore.setFocus(windowId, undefined);
  }, [windowId, wantedFocus, selectedAnnotationId, annotations]);

  // Spectrum data callbacks
  const handleDataLoaded = useCallback((id: string, data: SpectrumData) => {
    console.debug('[XYViewer] Spectrum loaded:', id, data.points.length, 'points');
  }, []);

  const handleVisibilityChange = useCallback((id: string, visible: boolean) => {
    console.debug('[XYViewer] Visibility changed:', id, visible);
  }, []);

  // Handle annotation click - triggers selection which updates Redux state
  // Note: Mirador's selectAnnotation takes (windowId, annotationId) - no canvasId needed
  const handleAnnotationClick = useCallback((annotationId: string) => {
    if (selectedAnnotationId === annotationId) {
      deselectAnnotation(windowId, annotationId);
    } else {
      selectAnnotation(windowId, annotationId);
    }
  }, [windowId, selectedAnnotationId, selectAnnotation, deselectAnnotation]);

  // Filter annotations, but keep the selected one even if the filter hid it.
  const visibleAnnotations = useMemo(
    () => computeVisibleAnnotations(annotations, hiddenAnnotationIds, selectedAnnotationId),
    [annotations, hiddenAnnotationIds, selectedAnnotationId],
  );

  // Sections per labeled AnnotationPage; none for a single page or when a page has no label.
  const sections = useMemo(
    () => groupByPage(visibleAnnotations, pageGroups, prefs),
    [visibleAnnotations, pageGroups, prefs],
  );
  const [collapsedPages, setCollapsedPages] = useState<Set<string>>(new Set());
  const togglePage = useCallback((pageId: string) => {
    setCollapsedPages((prev) => {
      const next = new Set(prev);
      if (!next.delete(pageId)) next.add(pageId);
      return next;
    });
  }, []);
  // A newly selected annotation opens its section (adjusting state during render, before the scroll effect).
  const [openedFor, setOpenedFor] = useState(selectedAnnotationId);
  if (openedFor !== selectedAnnotationId) {
    setOpenedFor(selectedAnnotationId);
    const owner = sections?.find((sec) => sec.annotations.some((a) => a.id === selectedAnnotationId));
    if (owner && collapsedPages.has(owner.id)) {
      const next = new Set(collapsedPages);
      next.delete(owner.id);
      setCollapsedPages(next);
    }
  }

  const backOrigin = nav.stack[nav.stack.length - 1];

  // If no scientific annotations and no hidden annotations, render original component
  const failureNotice = (
    <Snackbar
      open={!!nav.failed}
      autoHideDuration={5000}
      onClose={() => linkNavigationStore.dismissFailure(windowId)}
      message={textLabels.linkNavigationFailed}
    />
  );
  if (customRenderingIds.size === 0 && hiddenAnnotationIds.size === 0) {
    return (
      <>
        {signInPage && <AnnotationSignIn page={signInPage} />}
        {children ?? <TargetComponent {...targetProps} />}
        {failureNotice}
      </>
    );
  }

  const renderCard = (annotation: (typeof visibleAnnotations)[number]): React.ReactNode => {
    const becauseIds = shownBecause?.get(annotation.id);
    const backLink =
      backOrigin && nav.current && baseAnnotationId(nav.current.annotationId) === baseAnnotationId(annotation.id) ? (
        <Button
          size="small"
          startIcon={<ArrowBackIcon fontSize="inherit" />}
          onClick={(e: React.MouseEvent) => {
            e.stopPropagation();
            back();
          }}
          sx={{ textTransform: 'none', mb: 0.5, maxWidth: '100%', justifyContent: 'flex-start' }}
        >
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {fillTemplate(textLabels.backTo, { title: linkContext.titleOf(backOrigin.annotationId) })}
          </Box>
        </Button>
      ) : null;

    return (
      <AnnotationCard
        key={annotation.id}
        annotation={annotation}
        resource={annotationResources[annotation.id]}
        isScientific={customRenderingIds.has(annotation.id)}
        selected={selectedAnnotationId === annotation.id}
        isHovered={hoveredAnnotationIds.includes(annotation.id)}
        showFilterBadge={shownOnlyBecauseSelected(annotation.id, hiddenAnnotationIds, selectedAnnotationId)}
        linkedNote={
          becauseIds?.length
            ? fillTemplate(textLabels.shownBecauseLinked, {
                title: [...new Set(becauseIds.map((id) => linkContext.titleOf(id)))].join(', '),
              })
            : undefined
        }
        backLink={backLink}
        hasSections={!!sections}
        textLabels={textLabels}
        labels={labels}
        ruleSet={ruleSet}
        prefs={prefs}
        showAnnotationId={showAnnotationId}
        propertyGroupOf={propertyGroupOf}
        windowId={windowId}
        canvasAnnotationIds={canvasAnnotationIds}
        dispatch={dispatch}
        addWindow={addWindow}
        selectAnnotation={selectAnnotation}
        onDataLoaded={handleDataLoaded}
        onVisibilityChange={handleVisibilityChange}
        onToggleSelect={handleAnnotationClick}
        onHover={handleAnnotationHover}
        registerRef={registerCardRef}
      />
    );
  };

  // Render mixed annotations - scientific ones custom, others default
  return (
    <LanguageProvider language={language}>
     <LinkContext.Provider value={linkContext}>
     <TermActionsContext.Provider value={termActions}>
      {signInPage && <AnnotationSignIn page={signInPage} />}
      <MenuList disablePadding>
        {sections
          ? sections.map((section) => (
              <AnnotationPageSection
                key={section.id}
                title={section.title}
                count={section.annotations.length}
                collapsed={collapsedPages.has(section.id)}
                onToggle={() => togglePage(section.id)}
              >
                {section.annotations.map(renderCard)}
              </AnnotationPageSection>
            ))
          : visibleAnnotations.map(renderCard)}
      </MenuList>
      {failureNotice}
     </TermActionsContext.Provider>
     </LinkContext.Provider>
    </LanguageProvider>
  );
};

const EMPTY_PAGE_GROUPS: AnnotationPageGroup[] = [];
const EMPTY_IDS: string[] = [];

/**
 * Visible annotations grouped by AnnotationPage, in page order, or `undefined` when the
 * panel stays flat (one page, or a page with annotations but no label).
 * @internal Exposed for tests; not part of the public API.
 */
export function groupByPage<T extends { id: string }>(
  annotations: T[],
  pages: AnnotationPageGroup[],
  prefs: string[],
): Array<{ id: string; title: string; annotations: T[] }> | undefined {
  if (pages.length < 2) return undefined;
  const titles = pages.map((page) => getLocalizedString(page.label, prefs).trim());
  if (titles.some((t) => !t)) return undefined;
  const pageOf = new Map<string, number>();
  pages.forEach((page, i) => page.annotationIds.forEach((id) => pageOf.set(id, i)));
  const groups = pages.map((page, i) => ({ id: page.id, title: titles[i], annotations: [] as T[] }));
  for (const ann of annotations) {
    const i = pageOf.get(ann.id);
    // An annotation of no known page would be lost in a section: stay flat.
    if (i === undefined) return undefined;
    groups[i].annotations.push(ann);
  }
  return groups.filter((g) => g.annotations.length > 0);
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);

/** Stable per window object: the canvases a window shows. */
const visibleCache = new WeakMap<object, string[]>();
function visibleIds(win: object | undefined): string[] | undefined {
  const raw = (win as { visibleCanvases?: unknown } | undefined)?.visibleCanvases;
  if (!Array.isArray(raw)) return undefined;
  let ids = visibleCache.get(raw);
  if (!ids) {
    ids = raw.filter((c): c is string => typeof c === 'string');
    visibleCache.set(raw, ids);
  }
  return ids;
}

/**
 * Map state to props - extract annotation resources from Mirador state
 * @internal Exposed for tests; not part of the public API.
 */
export function mapStateToProps(
  state: MiradorState,
  { targetProps }: { targetProps: { windowId: string; canvasId?: string } },
) {
  const { windowId } = targetProps;

  // Mirador renders one panel per visible canvas (book view); fall back to the window's canvas.
  const window = state.windows?.[windowId];
  const canvasId = targetProps.canvasId ?? window?.canvasId;

  // Normalize annotation resources for this canvas (handles both v2 and v3).
  const annotationResources: Record<string, IIIFAnnotation> = normalizeAnnotationResources(
    canvasId ? state.annotations?.[canvasId] : undefined
  );

  return {
    annotationResources,
    language: state.config?.language,
    labels: sanitizeLabels(state.config?.scientificAnnotations?.labels),
    showAnnotationId:
      state.config?.scientificAnnotations?.showAnnotationId === 'inline' ? ('inline' as const) : ('menu' as const),
    signInPage: findSignInPage(canvasId ? state.annotations?.[canvasId] : undefined),
    linkIndex: getLinkIndex(state, windowId),
    linkSubtitleMetadataLabel: str(state.config?.scientificAnnotations?.linkSubtitleMetadataLabel),
    propertyGroupOf: asPropertyGroupOf(state.config?.scientificAnnotations?.propertyGroupOf),
    windowCanvasId: window?.canvasId,
    // Mirador's CanvasAnnotations does not pass the hover state down.
    hoveredAnnotationIds: window?.hoveredAnnotationIds ?? EMPTY_IDS,
    visibleCanvasIds: visibleIds(window),
    pageGroups: canvasId ? safePageGroups(state.annotations?.[canvasId]) : EMPTY_PAGE_GROUPS,
  };
}

// A malformed page must fall back to the flat list, never break the window.
function safePageGroups(canvasAnnotations: Parameters<typeof normalizeAnnotationPages>[0]) {
  try {
    return normalizeAnnotationPages(canvasAnnotations);
  } catch {
    return EMPTY_PAGE_GROUPS;
  }
}

// Stable reference per Redux page object, so connect() doesn't re-render on unrelated ticks.
const signInRefs = new WeakMap<object, AnnotationPageRef>();

/**
 * The first fetched annotation page (a 401 stub, an anonymous 200 or a fetch error) whose
 * declared auth `service` the registered handler says can sign in. An error entry has no
 * body, so the handler falls back to the service the page declared earlier.
 * @internal Exposed for tests; not part of the public API.
 */
export function findSignInPage(
  pages: Record<string, { id?: string; json?: unknown; error?: unknown }> | undefined,
): AnnotationPageRef | undefined {
  const auth = getAnnotationAuth();
  if (!auth || !pages || typeof pages !== 'object') return undefined;
  for (const [key, entry] of Object.entries(pages)) {
    const json = entry?.json;
    // A fetch error has no body: let the handler fall back to the service it saw earlier.
    const failed = json === undefined && entry?.error !== undefined;
    if (!failed && (!json || typeof json !== 'object')) continue;
    const service = failed ? undefined : (json as { service?: unknown }).service;
    if (!failed && !service) continue;
    let ref = signInRefs.get(entry as object);
    if (!ref || ref.service !== service) {
      ref = { id: entry.id ?? key, service };
      signInRefs.set(entry as object, ref);
    }
    if (auth.canSignIn(ref)) return ref;
  }
  return undefined;
}

/**
 * Map dispatch to props - provide Mirador actions
 */
function mapDispatchToProps(dispatch: Dispatch<AnyAction>) {
  return {
    dispatch: dispatch as (action: unknown) => void,
    addWindow: (config: { manifestId: string }) => {
      // Use Mirador's addWindow action creator (thunk)
      // The thunk expects manifestId to be passed directly in the config
      return miradorAddWindow({ manifestId: config.manifestId });
    },
  };
}

/**
 * Connected plugin component
 */
export const ConnectedScientificAnnotationPlugin = connect(
  mapStateToProps,
  mapDispatchToProps
)(ScientificAnnotationPluginComponent);

/**
 * Plugin definition for Mirador
 */
export const scientificAnnotationPlugin: MiradorPlugin = containPlugin({
  target: 'CanvasAnnotations',
  mode: 'wrap',
  name: 'ScientificAnnotationPlugin',
  component: ConnectedScientificAnnotationPlugin as unknown as React.ComponentType<{
    targetProps: Record<string, unknown>;
    TargetComponent: React.ComponentType<unknown>;
  }>,
  mapStateToProps: mapStateToProps as MiradorPlugin['mapStateToProps'],
  mapDispatchToProps: mapDispatchToProps as unknown as MiradorPlugin['mapDispatchToProps'],
  config: DEFAULT_PLUGIN_CONFIG,
});

/** @internal Exposed for tests; not part of the public API. */
export { ScientificAnnotationPluginComponent };

export default scientificAnnotationPlugin;
