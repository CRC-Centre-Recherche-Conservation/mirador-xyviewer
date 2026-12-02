# IIIF Annotation Structure Guide

This guide explains how to structure IIIF annotations for use with mirador-xyviewer.

## Table of Contents

- [Overview](#overview)
- [IIIF Presentation API v2 support](#iiif-presentation-api-v2-support)
- [Annotation Page Structure](#annotation-page-structure)
- [Annotation Structure](#annotation-structure)
- [Body Types](#body-types)
- [Target Structure](#target-structure)
- [Complete Examples](#complete-examples)
- [Protected datasets (IIIF Auth)](#protected-datasets-iiif-auth)

## Overview

Mirador-xyviewer supports **both IIIF Presentation API 2.0/2.1 and 3.0** annotations. v2
annotation lists are normalized internally to the v3 model, so everything in this guide
applies to either version (see [IIIF Presentation API v2 support](#iiif-presentation-api-v2-support)
for the v2 equivalents). The examples below use the v3 shape, which is also the canonical
internal model.

Annotations must be:

1. Referenced from a Canvas via `annotations` property (v3) or `otherContent` (v2)
2. Contained in an **AnnotationPage** (v3) or an **`sc:AnnotationList`** (v2)
3. Use `motivation: "supplementing"` (for physicochemical data)

```
Manifest
└── Canvas
    └── annotations (reference to AnnotationPage)
        └── AnnotationPage
            └── items[] (array of Annotations)
                └── Annotation
                    ├── body (content)
                    └── target (location on canvas)
```

## IIIF Presentation API v2 support

You do not need to author v3 to use the viewer: IIIF Presentation API **2.0/2.1**
(`sc:AnnotationList` / Open Annotation) lists are accepted as-is and converted to the
internal v3 model at load time. The conversion lives in a single module
(`src/utils/annotationNormalizer.ts`); every renderer, type guard and filter downstream
only ever sees the v3 shape. There is **no functional difference between 2.0 and 2.1** —
both use the `http://iiif.io/api/presentation/2/context.json` context.

### v2 ⇄ v3 mapping

| Internal model (v3)      | v3 source        | v2 source (Open Annotation)                                  |
|--------------------------|------------------|--------------------------------------------------------------|
| container                | `AnnotationPage` / `items[]` | `sc:AnnotationList` / `resources[]`               |
| `id`                     | `id`             | `@id`                                                        |
| `type` (`Annotation`)    | `type`           | `@type` (`oa:Annotation`)                                    |
| `motivation`             | `motivation`     | `motivation` (e.g. `oa:commenting`, `sc:painting`)           |
| `body`                   | `body`           | `resource` (single object or array)                          |
| `target`                 | `target`         | `on` (string `<canvas>#xywh=…` or `oa:SpecificResource`)     |
| `label` / `metadata`     | LocalizedString  | plain string or `{ "@value", "@language" }` (single/array)   |
| `seeAlso`                | `seeAlso`        | `seeAlso` (`@id` may be a URL string **or** a `{ url, url_label }` object — both preserved) |
| `homepage`               | `homepage`       | `related` (entries converted like `seeAlso`)                 |
| `rendering`              | `rendering`      | `rendering`                                                  |

### Body-type mapping (`resource.@type` → internal `type`)

| Internal body | Detected from v2 |
|---------------|------------------|
| `Dataset`     | `@type === 'dctypes:Dataset'`, or an open dataset MIME (`text/csv`, `text/plain`, `text/tab-separated-values`). `text/txt` is normalized to `text/plain`. |
| `Manifest`    | `@type === 'sc:Manifest'`, or `format === 'application/ld+json'`. |
| `TextualBody` | `@type ∈ { cnt:ContentAsText, dctypes:Text, oa:Tag, oa:SemanticTag }`, or a `chars` field is present (`value` ← `chars`). |
| (fallback)    | Unknown `@type`: the namespace prefix is stripped (`ns:Foo` → `Foo`) and the body degrades gracefully. |

### Open-format policy (binary datasets)

Only **open text** dataset formats are plotted (`text/csv`, `text/plain`,
`text/tab-separated-values`). Proprietary/binary payloads (e.g. `application/octet-stream`)
are **intentionally not plotted**: such a body is still recognized as a `Dataset`, but the
panel shows a short "format not supported for plotting" notice with a link to the resource
itself (its `homepage`, `rendering` and `seeAlso` links render just above). This is by design — see the open-format note
under [Body Types](#body-types).

### Minimal v2 annotation list

```json
{
  "@context": "http://iiif.io/api/presentation/2/context.json",
  "@id": "https://example.org/annotations/canvas1-list.json",
  "@type": "sc:AnnotationList",
  "resources": [
    {
      "@id": "https://example.org/annotation/xrf-001",
      "@type": "oa:Annotation",
      "motivation": "oa:commenting",
      "resource": {
        "@id": "https://example.org/data/xrf-blue-001.csv",
        "@type": "dctypes:Dataset",
        "format": "text/csv"
      },
      "on": "https://example.org/canvas/painting#xywh=1250,890,1,1"
    }
  ]
}
```

This is the v2 equivalent of [Example 1](#example-1-xrf-point-analysis) below and renders
identically.

## Annotation Page Structure

AnnotationPages are containers for annotations. They can be **embedded** or **external**.

### Embedded AnnotationPage

```json
{
  "@context": "http://iiif.io/api/presentation/3/context.json",
  "id": "https://example.org/manifest.json",
  "type": "Manifest",
  "items": [
    {
      "id": "https://example.org/canvas/1",
      "type": "Canvas",
      "height": 4000,
      "width": 3000,
      "annotations": [
        {
          "id": "https://example.org/canvas/1/annotations",
          "type": "AnnotationPage",
          "items": [
            { /* Annotation 1 */ },
            { /* Annotation 2 */ }
          ]
        }
      ]
    }
  ]
}
```

### External AnnotationPage (Recommended)

Manifest references an external AnnotationPage:

```json
{
  "id": "https://example.org/canvas/1",
  "type": "Canvas",
  "annotations": [
    {
      "id": "https://example.org/annotations/canvas1.json",
      "type": "AnnotationPage"
    }
  ]
}
```

External AnnotationPage file (`canvas1.json`):

```json
{
  "@context": "http://www.w3.org/ns/anno.jsonld",
  "id": "https://example.org/annotations/canvas1.json",
  "type": "AnnotationPage",
  "items": [
    { /* Annotation 1 */ },
    { /* Annotation 2 */ }
  ]
}
```

### Page label and panel sections

When a canvas references several annotation pages and every one of them has a `label`
(a language map in v3; a string or `@value` list on a v2 `sc:AnnotationList`), the Annotations
panel groups its cards under one collapsible header per page: the label in the reader's
language and the number of cards listed. Sections follow the order of the pages in the manifest
(`annotations` of the canvas). A page whose annotations are all hidden by a metadata filter
is not shown. With a single page, or when a page with annotations has no label, the panel
stays a flat list. Selecting an annotation (on the canvas or through a link) reopens its
section and scrolls to its card.

## Annotation Structure

### Required Fields

| Field | Type | Description |
|-------|------|-------------|
| `id` | URI | Unique identifier for the annotation |
| `type` | string | Must be `"Annotation"` |
| `motivation` | string | Use `"supplementing"` for physicochemical data |
| `body` | object/array | Content of the annotation |
| `target` | URI/object | Location on the canvas |

### Optional Fields

| Field | Type | Description |
|-------|------|-------------|
| `label` | LocalizedString | Display name |
| `metadata` | array | Key-value metadata entries |
| `seeAlso` | array | Machine-readable descriptions |
| `homepage` | array | Web pages for people (reports, DOIs) |
| `rendering` | array | Alternative representations (e.g. a downloadable raw file) |

The card lists `homepage`, `rendering` and `seeAlso` entries together under "Linked resources", in that order. Entries without a valid `http(s)` URL are dropped, a URL repeated across lists appears once, and a file the card already offers (a rendered Dataset, Manifest or text body, or a raw file) is not repeated.

### Minimal Annotation

```json
{
  "id": "https://example.org/annotation/1",
  "type": "Annotation",
  "motivation": "supplementing",
  "body": {
    "type": "TextualBody",
    "value": "Analysis note"
  },
  "target": "https://example.org/canvas/1"
}
```

### Full Annotation with Metadata

```json
{
  "id": "https://example.org/annotation/xrf-001",
  "type": "Annotation",
  "motivation": "supplementing",
  "label": {
    "en": ["XRF Analysis - Point 1"],
    "fr": ["Analyse XRF - Point 1"]
  },
  "metadata": [
    {
      "label": { "en": ["Technique"] },
      "value": { "en": ["X-Ray Fluorescence (XRF)"] }
    },
    {
      "label": { "en": ["Date"] },
      "value": { "en": ["2024-01-15"] }
    },
    {
      "label": { "en": ["Operator"] },
      "value": { "en": ["Dr. Smith"] }
    }
  ],
  "seeAlso": [
    {
      "id": "https://example.org/reports/xrf-001.pdf",
      "type": "Text",
      "format": "application/pdf",
      "label": { "en": ["Full Analysis Report"] }
    }
  ],
  "body": { /* see Body Types */ },
  "target": { /* see Target Structure */ }
}
```

**Metadata values and links.** Per IIIF Presentation 3 §4.5 (and 2.1), a metadata `value` may hold minimal HTML, and the standard way to link a term is `"value": {"en": ["<a href=\"https://example.org/concept/raman\">Raman</a>"]}`. Values with markup are sanitized by Mirador's `SanitizedHtml` (the `htmlSanitizationRuleSet`, default `iiif`: `a`, `b`, `br`, `i`, `img`, `p`, `span`; scripts, event handlers and `javascript:` URLs are removed), and links open in a new tab with `rel="noopener noreferrer"`. Where a value is used as plain text (filter facets and their labels, the linked-annotation subtitle), tags are stripped and entities decoded, so `<a href="…">Raman</a>` and `Raman` are the same facet value. Labels are plain text. The older `"Raman (https://example.org/concept/raman)"` convention is still rendered as a link for existing producers, but it is a legacy, non-standard form: prefer HTML.

> **Tip:** Metadata labels are used by the [Metadata Filters](./METADATA-FILTERS.md) plugin to create filter groups. Use consistent labels across annotations for effective filtering (e.g., always use "Technique" instead of mixing "Technique" and "Analysis Type"). Give several values of one metadata as an array of strings (`"value": {"en": ["lapis lazuli", "lead white"]}`): each entry is one filter value, and a joined string is never split. The `SpecificResource` bodies with a `classifying`, `identifying`, `assessing`, `describing` or `tagging` purpose are also filter facets, keyed by their source URI.

## Body Types

Mirador-xyviewer supports three body types:

### 1. Dataset Body (Spectral Data)

For CSV/TSV spectral data files.

```json
{
  "body": {
    "id": "https://example.org/data/spectrum.csv",
    "type": "Dataset",
    "format": "text/csv",
    "label": {
      "en": ["XRF Spectrum"],
      "fr": ["Spectre XRF"]
    }
  }
}
```

**Supported (plottable) formats:**
- `text/csv` - Comma-separated values
- `text/plain` - Plain text (auto-detect delimiter)
- `text/tab-separated-values` - Tab-separated values
- `text/txt` - non-standard alias, normalized to `text/plain`

**Optional reading hints.** A Dataset body may carry an advisory `xyReading` object (axis titles, column
roles, CSV dialect, reversed axis, corrections, link to the raw file). It is used when valid and ignored
otherwise; see [Reading hints](./SPECTRAL-DATA-FORMAT.md#reading-hints-the-xyreading-extension).

> **Open-format policy:** only the open text formats above are fetched and plotted. A
> Dataset body in a proprietary/binary format (e.g. `application/octet-stream`) is still
> recognized, but is **not** plotted: the panel shows a short "format not supported for
> plotting" notice linking to the resource (`body.id`). This applies identically to v2 and
> v3 inputs.

### 2. Manifest Body (Linked Manifests)

For linking to related IIIF manifests.

```json
{
  "body": {
    "id": "https://example.org/iiif/related-analysis/manifest.json",
    "type": "Manifest",
    "format": "application/ld+json",
    "label": {
      "en": ["Detailed Analysis View"]
    }
  }
}
```

### 3. TextualBody (Text Content)

For plain text or HTML annotations.

**Plain text:**
```json
{
  "body": {
    "type": "TextualBody",
    "value": "Blue pigment identified as lapis lazuli.",
    "format": "text/plain",
    "language": "en"
  }
}
```

**HTML content:**
```json
{
  "body": {
    "type": "TextualBody",
    "value": "<p>Elements detected: <strong>Fe</strong>, <strong>Cu</strong>, <strong>Pb</strong></p>",
    "format": "text/html",
    "language": "en"
  }
}
```

### 4. SpecificResource (Controlled Terms, Classifications)

A `SpecificResource` body points to another resource (a thesaurus concept, a controlled-list
item...) as defined by the W3C Web Annotation Data Model (§4.1). It works with any producer.
The `purpose` (§3.3.5) says what the reference is for: `classifying`, `identifying`,
`describing`, `assessing`, `tagging`... An unknown or absent purpose is rendered the same way.

Bodies that are not `linking` are shown as chips, grouped by purpose in source order. The chip
label comes from the body's `label`, else the `source`'s `label`, in the reader's language, and
falls back to the source id. `source` may be a string or an object. The chip is a link (new tab,
`rel="noopener noreferrer"`) only when the source id is an `http(s)` URL.

```json
{
  "motivation": "classifying",
  "body": [
    {
      "type": "SpecificResource",
      "purpose": "classifying",
      "source": "https://thesaurus.example.org/resource/lead-white",
      "label": { "en": ["lead white"], "fr": ["blanc de plomb"] }
    },
    {
      "type": "SpecificResource",
      "purpose": "assessing",
      "source": {
        "id": "https://vocab.example.org/confidence/reliable",
        "type": "Concept",
        "label": { "en": ["Reliable"], "fr": ["Fiable"] }
      }
    }
  ]
}
```

In IIIF Presentation 2, an `oa:SpecificResource` resource with a `full` source and an
`oa:hasPurpose` is normalized to the same model.

**Linked annotations (linking).** A `SpecificResource` with `"purpose": "linking"` is shown, under the caption "Linked annotations" (`labels.linkedAnnotations`, see [MIRADOR-CONFIGURATION.md](MIRADOR-CONFIGURATION.md#annotation-labels)),
as one named row per target (several bodies pointing to the same annotation give one row). The row title is the
body `label`, else the `label` of the target annotation, else the end of its id; the subtitle is the value of the
target's metadata named by `scientificAnnotations.linkSubtitleMetadataLabel`, then where it is
("on this page", "on <canvas label>", or "Not available in this viewer").

- The target is matched by id (or its `#target-N` form for an expanded multi-target annotation) among the
  annotations of the current canvas, then among the annotations already loaded for the other canvases of the
  manifest. Nothing is fetched: an annotation that is not loaded stays an unavailable row (still focusable,
  `aria-disabled`, with the reason).
- Clicking a row selects the target; on another canvas the viewer first goes to that canvas. The target card
  gets a "Back to ..." link and a "Cited by" line listing the annotations that link to it.
- Hovering or focusing a card lights its zone together with the zones it links to; hovering a row lights its target only.
  "Show all" frames the zone and its linked zones.
- A `linking` body whose source is not an `Annotation` (and is not loaded) is shown as a link that opens in a new tab.

```json
{
  "type": "SpecificResource",
  "purpose": "linking",
  "source": { "id": "https://iiif.example.org/annotation/xrf-point-1", "type": "Annotation" }
}
```

#### Classification cards

An annotation whose `motivation` contains `classifying` or `identifying` (the body purposes are not used for routing) is shown as a summary card. Collapsed: a kicker ("Classification" / "Identification"), the title (the annotation `label`, else the class labels, else the start of the text) and two lines of text. Selecting the card expands it:

| Body | Shown as |
|---|---|
| `TextualBody` with purpose `describing`, `commenting` or none | The text, in the reader's language (`language` variants with an explicit `purpose`, and `Choice`, are resolved) |
| `SpecificResource` `classifying` / `identifying` | "Classified as" / "Identified as" chips |
| `SpecificResource` `assessing` | "Assessment" chips |
| `SpecificResource` `describing` | "Description" chips |
| `SpecificResource` `tagging` | "Tags" chips |
| Any other purpose | "Other terms" |
| `SpecificResource` `linking` | "Linked annotations" |
| `TextualBody` with purpose `classifying`, `identifying`, `assessing` or `tagging` | A free-text chip of that group |

A chip label is the body `label`, else the source `label`, else the last segment of the source URI. Clicking a chip opens a menu ("Open in vocabulary" when the source is an http(s) URL). The report button ("Open report") uses `homepage`, else the first `text/html` `seeAlso`; every other `seeAlso` entry goes to the card's "⋮" menu.

**Assessments are never paired with classes by position**, since bodies may be deduplicated by their producer. They are paired with a class only when the data says so:

- the annotation has a single class: its assessments qualify it (shown as one row, the text moves under "Full statement");
- a `Composite` (non-normative in WADM, read tolerantly) holds one class and its assessments;
- one annotation per class (each card then has a single class).

Otherwise the assessments are captioned "Overall assessment (see text)" and the text carries the pairing. A `Composite` with a `label` and `describing` items, or a source with `inScheme.label` (or a URI named by the host's `propertyGroupOf` option), makes a named "Description" row. Without a text, only the term groups are shown.

### 5. Choice (Alternatives)

A `Choice` body (W3C §4.3, IIIF cookbook recipe 0346) lists alternatives of which one is shown:
the item whose `language` matches the reader's language, else the first. The item is rendered
like any other body (nesting is bounded).

```json
{
  "body": {
    "type": "Choice",
    "items": [
      { "type": "TextualBody", "language": "en", "value": "Red layer" },
      { "type": "TextualBody", "language": "fr", "value": "Couche rouge" }
    ]
  }
}
```

### Composite, List and Independents (tolerated)

The Web Annotation model also defines `Composite` (parts of one whole), `List` (ordered) and `Independents` (unrelated bodies). They are not normative in IIIF and rarely used, so the normalizer only reads them tolerantly into `{ type, items }` (`isCompositeBody`, `isListBody`, `isIndependentsBody`). Each item is normalized like any other body and keeps its own `purpose`; `id`, `label` (a plain string becomes a language map) and `purpose` of the construct are kept, as are its other properties (`creator`, `rights`, extensions). Items may be an array, a single object or a JSON-LD `{ "@list": [...] }` (also `item` / `oa:item` in v2); non-object items are dropped, nesting is bounded (as for `Choice`) and at most 500 items are kept. The construct itself is not rendered yet.

```json
{
  "body": {
    "type": "Composite",
    "label": { "en": ["Lead white"] },
    "items": [
      { "type": "SpecificResource", "purpose": "classifying", "source": "https://example.org/vocab/lead-white" },
      { "type": "SpecificResource", "purpose": "assessing", "source": "https://example.org/vocab/highly-reliable" }
    ]
  }
}
```

Body objects of an unknown `type` are ignored (nothing is rendered).

### Multiple Bodies

An annotation can have multiple bodies:

```json
{
  "body": [
    {
      "type": "TextualBody",
      "value": "XRF analysis showing iron-based pigment",
      "format": "text/plain"
    },
    {
      "id": "https://example.org/data/xrf-spectrum.csv",
      "type": "Dataset",
      "format": "text/csv",
      "label": { "en": ["XRF Spectrum"] }
    }
  ]
}
```

## Target Structure

### Full Canvas Target

Annotate the entire canvas:

```json
{
  "target": "https://example.org/canvas/1"
}
```

### Region Target (xywh selector)

Annotate a rectangular region using pixel coordinates:

```json
{
  "target": "https://example.org/canvas/1#xywh=100,200,50,50"
}
```

Format: `#xywh=x,y,width,height`

- `x`: X coordinate (left edge)
- `y`: Y coordinate (top edge)
- `width`: Width in pixels
- `height`: Height in pixels

### Point Annotation

For analysis points, use 1x1 pixel rectangle:

```json
{
  "target": "https://example.org/canvas/1#xywh=1500,2000,1,1"
}
```

> **Note:** The `annotationPostprocessor` automatically converts 1x1 rectangles to visible SVG circles.

A `PointSelector` works too, alone or in a selector array (items of an array select the same content, WADM 4.2):

```json
{
  "target": {
    "type": "SpecificResource",
    "source": "https://example.org/canvas/1",
    "selector": [
      { "type": "PointSelector", "x": 1500, "y": 2000 },
      { "type": "FragmentSelector", "value": "xywh=1480,1980,40,40" }
    ]
  }
}
```

An existing `SvgSelector` is preferred over a derived circle. Default styles: a point circle (or an unstyled `<circle>` / marker path the producer sent) gets the plugin's point style (`#00BFFF`, Mirador's default annotation colour: `fill-opacity` 0.18, 1.5 px stroke); a closed polygon is stroke-only (`fill="none"`, `stroke-width="2"`, `#1a73e8`) unless the SVG carries plain `fill` / `stroke` / `stroke-width` values, which are honoured. With `pointMarkersPlugin`, points are drawn as markers instead (see [MIRADOR-CONFIGURATION.md](./MIRADOR-CONFIGURATION.md#point-markers)). `<polygon>`/`<polyline>` SVGs are rebuilt as paths (pair them with a `FragmentSelector` bbox as fallback), `xywh=pixel:` is read as `xywh=`, and `xywh=percent:` is left untouched. Annotations embedded in a v3 manifest are processed by the postprocessor's manifest pass (or by `transformEmbeddedAnnotationPages` for manifests you inject yourself).

### Structured Target with Selector

For more complex selections:

```json
{
  "target": {
    "type": "SpecificResource",
    "source": "https://example.org/canvas/1",
    "selector": {
      "type": "FragmentSelector",
      "conformsTo": "http://www.w3.org/TR/media-frags/",
      "value": "xywh=100,200,50,50"
    }
  }
}
```

### Multiple Targets

An annotation can target multiple regions:

```json
{
  "target": [
    "https://example.org/canvas/1#xywh=100,200,1,1",
    "https://example.org/canvas/1#xywh=500,600,1,1",
    "https://example.org/canvas/1#xywh=900,300,1,1"
  ]
}
```

## Complete Examples

### Example 1: XRF Point Analysis

```json
{
  "@context": "http://www.w3.org/ns/anno.jsonld",
  "id": "https://example.org/annotations/canvas1.json",
  "type": "AnnotationPage",
  "items": [
    {
      "id": "https://example.org/annotation/xrf-001",
      "type": "Annotation",
      "motivation": "supplementing",
      "label": {
        "en": ["XRF - Blue pigment area"]
      },
      "metadata": [
        {
          "label": { "en": ["Technique"] },
          "value": { "en": ["X-Ray Fluorescence"] }
        },
        {
          "label": { "en": ["Elements"] },
          "value": { "en": ["Cu, As, S (Azurite)"] }
        }
      ],
      "body": {
        "id": "https://example.org/data/xrf-blue-001.csv",
        "type": "Dataset",
        "format": "text/csv",
        "label": { "en": ["XRF Spectrum"] }
      },
      "target": "https://example.org/canvas/painting#xywh=1250,890,1,1"
    }
  ]
}
```

### Example 2: Raman Analysis with Description

```json
{
  "id": "https://example.org/annotation/raman-001",
  "type": "Annotation",
  "motivation": "supplementing",
  "label": {
    "en": ["Raman - Red pigment identification"]
  },
  "body": [
    {
      "type": "TextualBody",
      "value": "Raman spectroscopy confirms the presence of vermilion (HgS) based on characteristic peaks at 253 and 343 cm⁻¹.",
      "format": "text/plain",
      "language": "en"
    },
    {
      "id": "https://example.org/data/raman-red-001.csv",
      "type": "Dataset",
      "format": "text/csv",
      "label": { "en": ["Raman Spectrum"] }
    }
  ],
  "target": "https://example.org/canvas/painting#xywh=2100,1500,1,1"
}
```

### Example 3: Linked Manifest for Detailed View

```json
{
  "id": "https://example.org/annotation/detail-001",
  "type": "Annotation",
  "motivation": "supplementing",
  "label": {
    "en": ["High-resolution detail"]
  },
  "body": {
    "id": "https://example.org/iiif/painting-detail/manifest.json",
    "type": "Manifest",
    "format": "application/ld+json",
    "label": { "en": ["Detail view with UV imaging"] }
  },
  "target": "https://example.org/canvas/painting#xywh=500,500,200,200"
}
```

## Validation Checklist

Before publishing your annotations, verify:

- [ ] Each annotation has a unique `id`
- [ ] `type` is `"Annotation"`
- [ ] `motivation` is `"supplementing"` (or other configured motivation)
- [ ] `body` has valid `type` (`Dataset`, `Manifest`, or `TextualBody`)
- [ ] Plottable Dataset bodies have an open `format` (`text/csv`, `text/plain`, `text/tab-separated-values`); binary formats are accepted but shown as a resource link, not plotted
- [ ] `target` references a valid canvas URI
- [ ] Point annotations use `xywh=x,y,1,1` or a `PointSelector`
- [ ] AnnotationPage is properly linked from Canvas `annotations` array (v3) or `otherContent` (v2 `sc:AnnotationList`)
- [ ] External resources (CSV files, linked manifests) are accessible via CORS

## Mirador Configuration

With Mirador 4.2+, leave `annotations.filteredMotivations` unset: its default (an empty array) shows
every motivation, including the W3C motivations `classifying`, `identifying`, `describing`, `assessing`
and `linking`, and IIIF `supplementing`. If you restrict it, list every motivation your annotations
use; anything missing is loaded but not displayed. Use the bare W3C names: `annotationPostprocessor`
converts IIIF v2 (Open Annotation) annotations to the W3C model, so `oa:commenting` reaches Mirador as
`commenting` (`sc:painting` is kept). The `oa:` forms only matter for v2 annotations that do not go
through `annotationPostprocessor`.

```javascript
annotations: {
  filteredMotivations: [
    'commenting', 'tagging', 'painting', 'classifying', 'identifying',
    'describing', 'assessing', 'linking', 'supplementing', 'sc:painting',
    // Only for v2 annotations that bypass annotationPostprocessor:
    'oa:commenting', 'oa:tagging', 'oa:classifying', 'oa:identifying',
    'oa:describing', 'oa:assessing', 'oa:linking',
  ],
}
```

## Protected datasets (IIIF Auth)

Manifests, images and their `info.json` go through Mirador, which implements the
[IIIF Authorization Flow API](https://iiif.io/api/auth/) (cookie + access-token
services). **Dataset/spectrum files, however, are fetched by this plugin directly.**

> **Recommended:** if your datasets share an origin (or a declared auth service) with
> protected images, use `wireMiradorDatasetAuth` to **reuse Mirador's session** — one
> login unlocks both. See the **[IIIF Auth integration guide](./IIIF-AUTH.md)**. The
> manual `configureDatasetRequests` path below is the lower-level escape hatch.

By default that fetch uses `credentials: 'omit'` and sends no authentication
headers — the safe, CORS-friendly default for open data. Under that default an
access-controlled dataset returns `401/403`; the panel then shows a **protected
record** — a quiet, sealed readout (not a red error) that names the host to sign in
against and offers a single **Sign in** action (a developer hint pointing to
`configureDatasetRequests` is logged to the console).

To fetch access-controlled datasets, register a **request provider** once at app
setup. The provider receives the dataset URL and returns optional `credentials`
and/or `headers`; returning `undefined` keeps the secure default. This mirrors the
spirit of Mirador's own `requests.preprocessors`.

```typescript
import { configureDatasetRequests } from 'mirador-xyviewer';

// Option A — same-origin cookie auth (the access cookie is sent with the request):
configureDatasetRequests(() => ({ credentials: 'include' }));

// Option B — Bearer token. Resolve it however your app stores it; e.g. from the
// IIIF access-token service kept in Mirador's store, or your own auth layer:
configureDatasetRequests((url) => {
  const token = resolveTokenForUrl(url);            // your logic
  return token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;
});

// Reset to the secure default:
configureDatasetRequests(undefined);
```

For one-off control (e.g. when rendering `<DatasetBody>` / `<AnnotationBodyRenderer>`
yourself), pass `requestOptions` as a prop instead — it takes precedence over the
global provider for that fetch.

**CORS caveat.** A cross-origin request with `credentials: 'include'` only succeeds
if the dataset server responds with `Access-Control-Allow-Credentials: true` and an
explicit (non-wildcard) `Access-Control-Allow-Origin`. Token requests
(`Authorization` header) similarly require the server to allow that header via
`Access-Control-Allow-Headers`. The design keeps `credentials: 'omit'` as the
default precisely to avoid this friction for open datasets.

> **Scope.** This seam does not couple to Mirador's internal auth state, so it stays
> stable across Mirador versions: the glue that reads a token lives in *your*
> provider callback, not in the plugin.

### Prompting the user to sign in

`configureDatasetRequests` carries credentials, but it can't *establish* a session.
When the data is hosted on a **different origin** than the viewer — e.g. a
physico-chemistry lab hosting embargoed spectra linked from a museum's manifest —
the user may need to log into that data host, and Mirador's own login flow only
covers images, not datasets.

Register a sign-in handler to surface a **"Sign in" button** on the dataset error.
It appears *only* on a `401/403` auth error *and* only when a handler is set. The
handler runs your login flow; if it returns a Promise, the dataset is re-fetched
automatically once that Promise resolves.

```typescript
import { configureDatasetAuth, configureDatasetRequests } from 'mirador-xyviewer';

// Plugin-wide (the Mirador plugin renders the panel internally, so use the global):
configureDatasetAuth(async (dataset) => {
  await openLabLogin(new URL(dataset.id).origin); // resolves when login completes
});

// Pair with credentials scoped to the data host, so the retry carries them:
configureDatasetRequests((url) =>
  new URL(url).origin === 'https://data.lab.example'
    ? { credentials: 'include' }
    : undefined,
);
```

For standalone use of `<DatasetBody>` / `<AnnotationBodyRenderer>`, pass an
`onAuthRequired` prop instead (it overrides the global handler). Without any handler,
the protected record still shows an **Open resource** link and a **Try again** action
— fine when the user signs in out-of-band (already logged into the data host).

> **Note.** A browser still won't send cross-origin credentials unless the data host
> returns the matching CORS headers (`Access-Control-Allow-Credentials: true` and an
> explicit `Access-Control-Allow-Origin`). That server-side configuration is the real
> prerequisite — the plugin can carry credentials, but only the data host can accept them.
