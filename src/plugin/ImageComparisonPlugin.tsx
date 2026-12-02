/**
 * ImageComparisonPlugin
 * Mirador plugin for comparing images within the same manifest
 */

import React, { useState, forwardRef } from 'react';
import { connect } from 'react-redux';
import { updateWindow as miradorUpdateWindow } from 'mirador';
import { Box, IconButton, Tooltip } from '@mui/material';
import CompareIcon from '@mui/icons-material/Compare';
import { ImageComparisonSlider, type CanvasInfo } from '../components/ImageComparisonSlider';
import type { MiradorState, MiradorPlugin } from '../types/mirador';
import type { LocalizedString } from '../types/iiif';
import { getLocalizedString, resolvePreferredLanguages } from '../utils/localization';
import { manifestCanvasImages, type RawManifest } from '../utils/annotationNormalizer';
import { containPlugin } from './containPlugin';

/**
 * Extract canvases from manifest
 * @internal Exposed for tests; not part of the public API.
 */
export function extractCanvases(
  manifest: RawManifest | null | undefined,
  preferredLanguages?: string[]
): CanvasInfo[] {
  return manifestCanvasImages(manifest).map((c) => ({
    id: c.id || `canvas-${c.index}`,
    label: getCanvasLabel(c.label, c.index, preferredLanguages),
    imageUrl: c.imageUrl,
    thumbnailUrl: c.thumbnailUrl,
  }));
}

/**
 * Get canvas label as string
 * @internal Exposed for tests; not part of the public API.
 */
export function getCanvasLabel(
  label: LocalizedString | string | undefined,
  index: number,
  preferredLanguages?: string[]
): string {
  if (!label) return `Image ${index + 1}`;
  if (typeof label === 'string') return label;
  return getLocalizedString(label, preferredLanguages) || `Image ${index + 1}`;
}

/** Plugin component props */
interface ImageComparisonPluginProps {
  /** Inner ref for positioning */
  innerRef?: React.Ref<HTMLDivElement>;
  /** Window ID */
  windowId: string;
  /** Whether comparison is enabled */
  imageComparisonEnabled?: boolean;
  /** Whether comparison panel is open */
  imageComparisonOpen?: boolean;
  /** Current canvas ID */
  canvasId?: string;
  /** Canvases extracted from manifest */
  canvases?: CanvasInfo[];
  /** Update window action */
  updateWindow?: (windowId: string, payload: Record<string, unknown>) => void;
}

/**
 * Image Comparison Plugin Component
 * Adds a comparison button and slider overlay to OpenSeadragon viewer
 */
const ImageComparisonPluginComponent = forwardRef<HTMLDivElement, ImageComparisonPluginProps>(
  function ImageComparisonPluginComponent(
    {
      windowId,
      imageComparisonEnabled = true,
      imageComparisonOpen = false,
      canvasId,
      canvases = [],
      updateWindow,
    },
    ref
  ) {
    // Local state for when not using Redux
    const [localOpen, setLocalOpen] = useState(false);
    const isOpen = imageComparisonOpen || localOpen;

    const handleToggle = () => {
      if (updateWindow) {
        updateWindow(windowId, { imageComparisonOpen: !isOpen });
      } else {
        setLocalOpen(!localOpen);
      }
    };

    const handleClose = () => {
      if (updateWindow) {
        updateWindow(windowId, { imageComparisonOpen: false });
      } else {
        setLocalOpen(false);
      }
    };

    // Don't render if not enough canvases
    if (!imageComparisonEnabled || canvases.length < 2) {
      return <Box ref={ref} sx={{ position: 'static' }} />;
    }

    return (
      <Box ref={ref} sx={{ position: 'static' }}>
        {/* Comparison button */}
        <Tooltip title="Compare images">
          <IconButton
            onClick={handleToggle}
            sx={{
              position: 'absolute',
              bottom: 100,
              right: 20,
              zIndex: 999,
              bgcolor: isOpen ? 'primary.main' : 'rgba(0,0,0,0.6)',
              color: 'white',
              '&:hover': {
                bgcolor: isOpen ? 'primary.dark' : 'rgba(0,0,0,0.8)',
              },
            }}
            aria-label="Compare images"
            aria-expanded={isOpen}
          >
            <CompareIcon />
          </IconButton>
        </Tooltip>

        {/* Comparison slider overlay */}
        {isOpen && (
          <ImageComparisonSlider
            canvases={canvases}
            currentCanvasId={canvasId}
            onClose={handleClose}
            windowId={windowId}
          />
        )}
      </Box>
    );
  }
);

/**
 * Map Mirador state to props
 */
function mapStateToProps(
  state: MiradorState,
  { windowId }: { windowId: string }
): Partial<ImageComparisonPluginProps> {
  const window = state.windows?.[windowId];
  const manifestId = window?.manifestId;
  const canvasId = window?.canvasId;

  // Get manifest JSON
  const manifestData = manifestId ? state.manifests?.[manifestId] : null;
  const manifest = manifestData?.json as RawManifest | undefined;

  // Extract canvases
  const canvases = extractCanvases(manifest, resolvePreferredLanguages(state.config?.language));

  // Get window config with safe boolean extraction
  const imageComparisonEnabled = window?.imageComparisonEnabled !== false;
  const imageComparisonOpen = window?.imageComparisonOpen === true;

  return {
    canvasId,
    canvases,
    imageComparisonEnabled,
    imageComparisonOpen,
  };
}

/**
 * Map dispatch to props
 */
const mapDispatchToProps = {
  updateWindow: miradorUpdateWindow,
};

/**
 * Connected plugin component
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ConnectedImageComparisonPlugin = (connect as any)(
  mapStateToProps,
  mapDispatchToProps,
  null,
  { forwardRef: true }
)(ImageComparisonPluginComponent);

/**
 * Plugin definition for Mirador
 */
export const imageComparisonPlugin: MiradorPlugin = containPlugin({
  target: 'OpenSeadragonViewer',
  mode: 'add',
  name: 'ImageComparisonPlugin',
  component: ConnectedImageComparisonPlugin as unknown as React.ComponentType<{
    targetProps: Record<string, unknown>;
    TargetComponent: React.ComponentType<unknown>;
  }>,
  mapStateToProps: mapStateToProps as unknown as MiradorPlugin['mapStateToProps'],
  mapDispatchToProps: mapDispatchToProps as unknown as MiradorPlugin['mapDispatchToProps'],
});

export default imageComparisonPlugin;
