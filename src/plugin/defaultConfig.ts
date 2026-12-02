/**
 * Plugin `config` Mirador merges under the host's: every annotation is drawn from the start
 * (metadata filters are what hide them); a host value wins. Shared by the annotation and
 * point marker plugins, so either one alone sets it.
 */
export const DEFAULT_PLUGIN_CONFIG = {
  window: { highlightAllAnnotations: true, forceDrawAnnotations: true },
};
