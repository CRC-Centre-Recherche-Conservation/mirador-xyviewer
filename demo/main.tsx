/**
 * Demo application for mirador-xyviewer
 *
 * This demo shows how to integrate the scientific annotation plugin with Mirador 4.
 * Every manifest, annotation, spectrum and image is real and public (see demo-config.ts).
 */

import Mirador from 'mirador';
import { miradorImageToolsPlugin } from 'mirador-image-tools';
import { scientificAnnotationPlugin, imageComparisonPlugin, metadataFiltersPlugin, selectionHighlightPlugin, searchResultFocusPlugin, pointMarkersPlugin, localizedLinksPlugin, annotationPostprocessor } from '../src';
import { linkAvranches, loadAnnotationPages } from './avranches';
import { declareSimulatedServices, SEARCH_SERVICE, setupDemoAuth, startSimulation } from './demo-auth';
import { AVRANCHES_CANVAS, AVRANCHES_MANIFEST, AVRANCHES_V3_MANIFEST } from './demo-config';
import { contentStateFromLocation, createContentStateOpener, openContentState, setupContentStateInputs } from './contentStateInputs';
import { openLocalFilePlugins } from './openLocalFilePlugin';

// The INHA thesaurus holds both colours and layers under one host, so the host alone cannot tell
// the rows apart: the demo names the concepts of the sample data. Loterre terms are all elements.
const INHA_GROUPS: Record<string, string> = {
  'd549884f-ed29-4a28-87c8-07311d9a14ad': 'Colour', // Blue
  '65911707-7503-4511-a7f8-50d7950e8178': 'Colour', // Orange
  '40a69b4b-2477-4c60-b301-4fc97cb6bcc8': 'Layer', // Colored layer
};

function demoPropertyGroupOf(uri: string): string | undefined {
  try {
    const { hostname, pathname } = new URL(uri);
    if (hostname === 'data.loterre.fr') return 'Elements';
    if (hostname === 'thesaurus.inha.fr') {
      const id = pathname.split('/').pop() ?? '';
      return Object.prototype.hasOwnProperty.call(INHA_GROUPS, id) ? INHA_GROUPS[id] : undefined;
    }
  } catch {
    // not a URL: no group
  }
  return undefined;
}

/**
 * Initialize Mirador with the scientific annotation plugin
 */
async function initMirador() {
  const isDev = import.meta.env.DEV;
  const [pages, simulated] = await Promise.all([loadAnnotationPages(), startSimulation()]);

  // ?iiif-content= / ?manifest= replace the default window (see contentStateInputs.ts).
  const requestedState = contentStateFromLocation();

  // Initialize Mirador with our plugin
  const miradorInstance = Mirador.viewer(
    {
      id: 'mirador-container',
      windows: requestedState ? [] : [
        {
          manifestId: AVRANCHES_MANIFEST,
          // Open directly on an annotated folio (canvas 10) so the analyses show.
          canvasId: `${AVRANCHES_CANVAS}10`,
          // Enable info panel (annotations panel requires mirador-annotations plugin)
          sideBarOpen: true,
          sideBarPanel: 'info',
        },
      ],
      // "Add resource" catalog: the manuscript in both IIIF versions.
      catalog: [
        { manifestId: AVRANCHES_MANIFEST },
        { manifestId: AVRANCHES_V3_MANIFEST },
      ],
      // Host options of the scientific annotation plugin.
      scientificAnnotations: {
        labels: {
          linkedAnnotations: 'Evidence',
          linkUnavailable: 'Evidence not available in this viewer',
        },
        propertyGroupOf: demoPropertyGroupOf,
        linkSubtitleMetadataLabel: 'Technique',
        hiddenFilterGroups: ['Identified materials'],
      },
      // Mirador configuration
      window: {
        allowClose: true,
        allowFullscreen: true,
        allowMaximize: true,
        allowTopMenuButton: true,
        allowWindowSideBar: true,
        sideBarOpenByDefault: true,
        defaultSideBarPanel: 'info',
        // Widen the side panel (annotations / analyses) beyond Mirador's 235px default so the
        // spectrum plots have room to breathe.
        defaultSidebarPanelWidth: 360,
        panels: {
          annotations: true,
          info: true,
          attribution: true,
          canvas: true,
          search: true,
        },
      },
      // Workspace configuration
      workspace: {
        type: 'mosaic',
        allowNewWindows: true,
      },
      // Annotation configuration
      annotations: {
        htmlSanitizationRuleSet: 'iiif',
      },
      // OpenSeadragon configuration for CORS
      osdConfig: {
        crossOriginPolicy: 'Anonymous',
      },
      // en/fr strings for the "Open local file" plugins (see openLocalFilePlugin.tsx).
      translations: {
        en: {
          openLocalFile: 'Open local file',
          openLocalFileHelp: 'IIIF manifest or Content State (.json). Tip: you can also paste a link or drop a file onto the viewer.',
          or: 'or',
        },
        fr: {
          openLocalFile: 'Ouvrir un fichier local',
          openLocalFileHelp: 'Manifeste IIIF ou Content State (.json). Astuce : vous pouvez aussi coller un lien ou déposer un fichier sur la visionneuse.',
          or: 'ou',
        },
      },
      requests: {
        postprocessors: [
          linkAvranches(pages, simulated ? SEARCH_SERVICE : undefined),
          // Always: the worker may take control after startup, and a locked file needs its sign-in.
          declareSimulatedServices,
          annotationPostprocessor,
        ],
      },
    },
    // Pass the plugins (image tools + scientific annotation + image comparison + metadata filters + selection highlight + search result focus + localized links)
    [...miradorImageToolsPlugin, scientificAnnotationPlugin, imageComparisonPlugin, ...metadataFiltersPlugin, selectionHighlightPlugin, pointMarkersPlugin, searchResultFocusPlugin, localizedLinksPlugin, ...openLocalFilePlugins]
  );

  setupDemoAuth(miradorInstance.store);

  // IIIF Content State 1.0: query string, paste, drag and drop, "Open local file" (rail + Add resource drawer).
  setupContentStateInputs(miradorInstance.store);
  if (requestedState) void openContentState(createContentStateOpener(miradorInstance.store), requestedState);

  // Expose to window for DevTools inspection (dev only)
  if (isDev && typeof window !== 'undefined') {
    (window as unknown as { miradorInstance: typeof miradorInstance }).miradorInstance = miradorInstance;
  }

  return miradorInstance;
}

// The script is a module: the DOM is parsed when it runs.
export const ready = initMirador();
