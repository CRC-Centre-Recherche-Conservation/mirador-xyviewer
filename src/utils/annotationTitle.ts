/** Display title of an annotation: its label, else (classification) its terms, else the id tail. */

import type { IIIFAnnotation } from '../types/iiif';
import { buildClassificationView, classificationKind } from './classificationModel';
import { getLocalizedString } from './localization';
import { idTail } from './linkIndex';

/** Label of an annotation, else (classification) its terms; empty when neither exists (no id tail). */
export function annotationHeading(resource: IIIFAnnotation | undefined, prefs: string[]): string {
  if (!resource) return '';
  const label = getLocalizedString(resource.label, prefs);
  if (label) return label;
  return classificationKind(resource.motivation) ? buildClassificationView(resource, prefs).title : '';
}

export function annotationTitle(resource: IIIFAnnotation | undefined, prefs: string[]): string {
  if (!resource) return '';
  return annotationHeading(resource, prefs) || (resource.id ? idTail(resource.id) : '');
}
