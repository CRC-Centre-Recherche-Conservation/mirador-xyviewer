# [2.0.0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/compare/v1.1.0...v2.0.0) (2026-12-02)

* feat(deps)!: require Mirador 4.2.2+, support MUI 9 and Plotly 4 ([182cc2b](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/182cc2b4c90fb9983055f0a857f8060a033dfd7a))
* feat(filters)!: build filter facets from annotation bodies ([09797c8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/09797c80ad84d91e47b75a0c5fe6695662aea198))
* feat(filters)!: hide filtered annotations on the canvas ([5f071e8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/5f071e8e0092b5e3bbc1ff9742cafdcf24c6ef20)), closes [#39](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/39)

### Bug Fixes

* accept CSS colour keywords that contain "url" or "var" ([f851d7f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/f851d7f62b518d3c1791578adbcbb01d0a5b3456))
* apply filters initialized before the point markers subscribe ([ca7737c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ca7737c5ca880d27c22904e03349be285a90c103))
* **build:** keep React, MUI, OpenSeadragon and other host dependencies out of the bundle ([a231bde](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a231bdee8dcfde28175b2995ff26874bd5a9990b))
* chain wrap plugins that share a Mirador target ([40ad884](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/40ad884acd78c6ea79b9b31668cc9cc9904c92ac))
* clear the back link after following a link to the selected annotation ([2ba9e03](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/2ba9e033211672370ac8a57e3a8d20426f66915d))
* contain plugin rendering errors so one malformed annotation cannot take down a window ([41b38b0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/41b38b0bf7f369dc7eea7a45aea860375a0cfea1))
* count blank lines in the declared header rows ([bd88c6c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/bd88c6ceb16a24c4f70f9f066ee31f0957468c16))
* derive the canvas scale on Mirador builds without canvasScale ([10cd6d4](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/10cd6d4855898348b9215de4514a280600f10426))
* do not repeat a body's file in the classification card menu ([c7e0e8f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c7e0e8f3868bcc0e0ece06edc4e1cbd4ed1bcb15))
* do not repeat body files under linked resources ([9426b2e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/9426b2e11ed00744ec92678d5cb0b80d0338e840))
* drop the polled viewer when the window changes ([74ca15e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/74ca15eb7e866c368d501533ca1f543f4be60ac8))
* filter classification card links by language and list rendering links ([7d988eb](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7d988eb29aefbc132e3b21af9b3a43248f601f00))
* **filters:** announce a partly selected group on MUI 7 ([0783ec9](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/0783ec92431867f4df62f50e615bf1f4d1b5b9e4))
* **filters:** count only the listed annotations in the panel header ([ec00851](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ec00851d83c2230d8f16a59cddf9ed45e77a76ad))
* **filters:** filter the annotations of both pages in book view ([0ae2ac6](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/0ae2ac6ea725ba6c0c0de03aa20bcab394d05bf5))
* **filters:** forget the filter scopes of closed windows ([3c7fa0e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/3c7fa0ea9156dafe2e3c600445f30bf0f8749b21))
* **filters:** hide shapes whose annotation is listed on another canvas ([49bf701](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/49bf701021fa0120dca207d86eb5c4948c059361))
* **filters:** hide the "show more" button when no value is folded ([6e97b92](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/6e97b9292fa4fb4b171b243558fe187a36c9aef7))
* **filters:** keep the hidden-count badge after changing canvas ([c61a68f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c61a68fc984a354172f277a82ef8a430fa781e18))
* frame a linked zone on its own canvas ([2d98f66](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/2d98f6697e55e92fe24211482171742f2ad321cd))
* frame linked zones with the viewer's own fit ([2bab8f8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/2bab8f8ddc6f9a946e997c4e2fae2b1756aecbe9))
* harden link language matching and failure logging ([ee9e395](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ee9e3954527d3b7bbf4e59b61a9ace8ec936bca8))
* ignore malformed link types and labels ([32254b4](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/32254b40d193e1678eb10163646045c0f77b1cae))
* keep looking for the viewer until point markers can be placed ([e5ff90f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/e5ff90fb3ca0bdbb17014d0da2c3721293bd9eb1))
* keep point markers usable with Mirador's display rules ([873c940](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/873c9400448e4a07de001d8c237c5b4457b49806))
* keep texts in different languages that declare no purpose ([dc252a6](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/dc252a6d7b17402808a2eda578f0c1f269e98796))
* keep the link to a file the card does not show ([f4159a4](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/f4159a4f6e8b0c515d0f8ebe4076e505fe71f88c))
* **mirador-auth:** append origin to the IIIF Auth 1.0 login service URL ([c9fb711](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c9fb711c0eb0c4dafbf480e1da3d0b849686ceed)), closes [#70](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/70)
* **mirador-auth:** never re-request annotation pages embedded in a manifest ([d74a0c1](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/d74a0c1bc92b94a8b371bd26af097cd46e8514c3))
* **normalizer:** index annotation resources in a prototype-less object ([4ed7bcb](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/4ed7bcb92fdf23289843d6d3f90fcad3e291e77b))
* **normalizer:** map v2 SpecificResource, purpose, Dataset extras, Choice selectors and oa: motivations ([c0cb190](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c0cb1909c9d4877a182f9b4038bc56e6ca6242c0)), closes [#76](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/76)
* **normalizer:** read id when [@id](https://github.com/id) is not a string ([0a949cb](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/0a949cbd74723ed31100b48740eed4348c6b4741))
* open a linked annotation on the canvas that lists it ([476bf50](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/476bf50c728e5991fc617987b0697f97bedde20f))
* open the place a content state points to inside its manifest ([5e9af8f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/5e9af8f58271b7a895b8c8c57d6c2ce934e6db23))
* pass annotation labels from the Mirador config to body renderers ([ee40918](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ee40918f22f8a31717bd10e355117348c7657919))
* pass language-filtered links through the whole wrap chain ([999b213](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/999b213f2a0454c2077e7b8b2c0d4ced2ce52314))
* read hovered annotations from the window state ([da7d94d](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/da7d94d4e1a85015b8b8b636407b49737cd510a8))
* read the canvas of a zone from its own target ([69f4962](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/69f49620820883b4518b45cd7c4f5ece4ef4660e))
* render nested Choice bodies as deep as the body model reads them ([72071a8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/72071a88d52255be4f3bcdf2206cd78f7b752f9b))
* sanitize markup in text bodies without a format ([c1a7d65](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c1a7d65217c02d6cef1c6f038e05afd985d55505))
* scale linked-zone framing by the canvas scale in book view ([95f6ea4](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/95f6ea467b077789be942601d377175fac21c492))
* **security:** bound the points read from one SVG path command ([1018b6c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/1018b6cc930f30a8c65aa96b38bef4e4b815cf1f))
* **security:** read the last IRI segment in linear time ([1631538](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/1631538b09699965adc43e7e7031b7562593694c))
* **security:** require a tag name boundary to treat a value as markup ([7f6f0e7](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7f6f0e7db011563b05715e094ee0a774176362f4))
* **security:** sanitize annotation HTML and stop double-escaping plain text ([1e73b6e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/1e73b6ede5fffdf5fdcddb056b15ff68dded9368)), closes [#71](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/71)
* **security:** strip tags in sanitizeText until the text is stable ([54bdd37](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/54bdd37da31f6191884f85a50bfb22f302dff7df))
* **security:** strip tags in sanitizeText with a linear scan ([dcb7bcd](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/dcb7bcda1266b6fe999775a8bb2f0cbf00555fd8))
* **security:** treat only complete tags as markup in metadata values ([e963cd0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/e963cd019c9ce3ed22cc7fa78ad783a5e58784b9))
* select a linked annotation in place when it is listed in the current panel ([8619f37](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8619f373da4328e70c9ffc4956ce56fa2ae5aa26))
* show failed downloads with a direct link ([93523e7](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/93523e7ab9cf46c36ab22f4fe5904ccf45e70e30))
* **transformer:** apply the display pass to annotation pages embedded in manifests ([53ba8f0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/53ba8f0497014a470d594ea39ca54c9fbc1a1038)), closes [#75](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/75)
* **transformer:** handle WADM selector arrays, PointSelector, SVG polygons and pixel: fragments ([b496fe6](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/b496fe6de007d6f2b0ce5650bc982e0c5bbfc60a)), closes [#75](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/75)
* **transformer:** leave SVG selectors with comments or CDATA untouched ([b51bf12](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/b51bf12e53bb02cf0bdac2b7ddead9523a088450))
* treat a link target listed in the panel as on this page ([6f2f79f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/6f2f79ffbbee1a596721f1eec687b2d813e71c60))

### Documentation

* complete the 2.0.0 migration notes ([b3de618](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/b3de618c4f5564a875686a6456b7020f887ef747))

### Features

* draw point annotations as markers above the canvas ([3a12f9a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/3a12f9a66995176c872669658887b3695a8f3190))
* draw point markers as translucent lenses ([b0fa1af](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/b0fa1af8d8cbecfba0eb5457be6664e1bd520def))
* export LinkedAnnotationList from the package entry ([c788504](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c78850493468c73ede3abca0f7072edf027fc67f))
* **filters:** one count per value and a tri-state group checkbox ([301f64a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/301f64ad0423057ccc0ae8a3ff2e1fc794d73737))
* follow the reader's language for IIIF language maps ([aece90f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/aece90fef196779a95b191bb399fb209b2c91d76)), closes [#74](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/74)
* group annotations by annotation page ([7b0c5b3](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7b0c5b387239c81692d50c273da5a2b6d337b0af))
* group descriptive terms with a host property-group hook ([6669e1c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/6669e1c7a3713fb9fadc4a04adc4290e94f041d3))
* hollow point markers and annotations shown from the start ([50804ea](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/50804eaee5e2ef9c138bd2f78fc670fee4585987))
* list homepage and rendering links on annotations ([b5a150e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/b5a150e0e194063684b72fd764bc1616fab8fb53))
* make the "hidden by the filter" note a host label ([f0565d0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/f0565d01a829e1f05e8f828c2acc47eca27e6ff6))
* **mirador-auth:** send IIIF Auth tokens with annotation page requests and offer sign-in ([08ceb70](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/08ceb70ff91c2d37bf992f3ad9e46301b2f41de8)), closes [#70](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/70)
* name linked annotations and navigate between them ([23a4ddc](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/23a4ddc8574efd05bddcd57b02ceba7eb38b041e))
* **normalizer:** read Composite, List and Independents bodies ([c1116dc](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c1116dc98b4a63a78a82db8751a88400bd9669d5))
* number linked zones on the canvas ([8e9a24e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8e9a24e3ce9168b560b9c149f1c31f74964dcb9d))
* read the xyReading extension on Dataset bodies ([6259d55](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/6259d55016abcf36f0b9ac3118f5cd9f512c82ed)), closes [#11](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/11)
* render classifying annotations as summary cards ([93abdde](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/93abdde656c0765d331c4e2556f30e2c94c0c0d1))
* render HTML in metadata values ([8bbd5e8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8bbd5e8284be09e8189bb179e22bcb0cc7ebe937))
* render SpecificResource, Choice and linking annotation bodies ([ade3d9a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ade3d9a8cdee78ed524ae04ea29c487bc3ca728d)), closes [#73](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/73)
* show friendly load errors and log the details to the console ([65ece05](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/65ece050ec36ef0c338d84213c088af092a5d85e))
* show linked-zone numbers only while navigating evidence ([1dc0fc9](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/1dc0fc9eea19a536b5b1da7c47767be56b17fae7))
* show only the links written in the reader's language ([8b8fc1d](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8b8fc1dc71dcccb5bb2a849b29f26079aa66a0ff))
* support IIIF Content State 1.0 (parse, resolve and open in Mirador) ([5da66ee](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/5da66ee5aa793ee9d4196f110cc3be3f1b0837d4)), closes [#69](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/issues/69)

### BREAKING CHANGES

* filter group keys changed. Metadata groups are now
  keyed `meta:<label>` instead of `<label>`, and the "None" value key is
  no longer `__none__`. Hosts or code calling the filters store with the
  old keys must use the keys returned by getGroups(). Canvases with
  classifying, identifying, assessing or describing body terms now get
  filter groups, and hiding a characterization through them also hides
  the annotations it links to (see extendFiltersToLinked).
* hosts must use Mirador 4.2.2 or later and plotly.js 3 or
  4 (with react-plotly.js 2.6, 3 or 4). Install @mui/material and
  @mui/icons-material at the MUI major used by your Mirador build (7 or 9);
  Mirador 4.3+ requires MUI 9 and @mui/system 9. Mirador 4.2.6 should stay
  on MUI 7 because it pins @mui/icons-material 7. plotly.js 2 and Mirador
  below 4.2.2 are no longer supported.
* metadataFiltersPlugin is now an array of two Mirador
  plugins (the filter panel on OpenSeadragonViewer and the canvas filter
  on AnnotationsOverlay). Spread it in the plugin list
  (`[...metadataFiltersPlugin]`); passing it unspread only works through
  Mirador.viewer, and code reading `.target` or `.component` on it must
  use the array entries.
* react-rnd and openseadragon are required peer dependencies, and mirador-image-tools is no longer installed with this package. v2 motivations lose their oa: prefix, so annotations.filteredMotivations must list the bare names. All annotations are drawn at the start unless window.highlightAllAnnotations and window.forceDrawAnnotations are false. metadataFiltersPlugin is an array of three plugins.

# [1.1.0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/compare/v1.0.0...v1.1.0) (2026-09-10)


### Bug Fixes

* **annotations:** never rewrite IIIF Content Search responses ([2abd566](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/2abd56667b22ed78ccf58d6efab0e8f10a986075))
* **cache:** prevent unhandled rejection from pending-request cleanup ([141526e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/141526e28c20e84fa4dc4e507c93788a1d185d05))
* **ci:** align node and checkout versions across workflows ([7b657fa](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7b657fa85b2dece538f6290412479181c3f87129))
* **ci:** remove non-blocking security audit step from CI workflow ([a9a0c1d](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a9a0c1d16c64dac80280d7a6f4a5ff45b7e48522))
* **ci:** scope job permissions and add timeouts to all workflows ([cda2bfb](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/cda2bfbb0bf6fff45c99ce7f54cafd0af1380369))
* **ci:** update actions/checkout to v6 in CI workflows ([730b5b8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/730b5b8ffbec1bfebd36362bcfe556985c3c928d))
* **ci:** update CodeQL action to v4 and adjust job configuration ([21aa0e4](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/21aa0e47dbdd96251139bbe9f6ec6a2d98c72038))
* **dataset:** download a protected resource via <a download>, signing in inline ([e4f909a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/e4f909aec8368bc3f5f197791cace43b85b57a7b))
* **dataset:** link to the resource for formats that can't be plotted ([af72c7b](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/af72c7b09b53e3c85dee59a691d7c893eeb30c33))
* **mirador-auth:** match an access profile anywhere in a profile array ([e7f9af0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/e7f9af087ef8cc4bd7e40668fa795f0436ce605b))
* **mirador-auth:** open the login window synchronously from the click ([34341ca](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/34341cacafc30acf31e4a9ed7942986006b031f3))
* **mirador-auth:** re-acquire on 401 instead of trusting a stale stored token ([06fa31b](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/06fa31ba317d3ed5389e92aca3e3e9427df9dd07))
* **mirador-auth:** strip trailing dots in linear time (ReDoS) ([ea61cef](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ea61cef37d0deeed0c12e2a6d1926d124b43aa45))
* **plot:** clamp Dialog Paper minimum dimensions to viewport ([c102131](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c10213108f94785ad277982d7d3ba407b5f00b9e))
* **plot:** clone layout and traces for modal Plot to prevent Plotly mutation leak ([7106a1c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7106a1c65733828231ff1d5ef253156e050d4f61))
* **plot:** concat expand button with baseConfig modeBarButtonsToAdd ([ae6e84f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ae6e84fe7ba0abb14ba97cc84e7e2f6d8c372300))
* **plot:** concat expand button with baseConfig modeBarButtonsToAdd ([2e5136e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/2e5136e39ddd688d9495525872cef26630f02b3c))
* **plot:** constrain DialogTitle width so noWrap ellipsizes long labels ([f0a3ded](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/f0a3dedee0e2642ccb590e5849389ab062200cdd))
* **plot:** default enableExpand to false to preserve public API ([011b392](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/011b3923eafc3a8b2dd683a3baf271c15761c2c7))
* **plot:** guard legacy data.points fallback  against undefined ([8311215](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8311215c0f06f713387362b82fa351a5a6a24467))
* **plot:** keep Dialog mounted to preserve MUI exit transition and focus restore ([156ba0a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/156ba0a18c71a7cdf1bd0b52fbf244b500f09575))
* **plot:** move close button outside DialogTitle heading and label the dialog ([6eb737d](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/6eb737dbf823f5293594a7aadec752da62bc5742))
* **plot:** tighten typing of modeBarButtonsToAdd concat ([708ff1e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/708ff1ee39baf8790ca9e948fe994a756237725e))
* **plot:** treat empty xValues array as missing to fall back to legacy points ([00a3858](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/00a38583d90d64286ce70a5db09c49b5119f2882))
* **plot:** use useLayoutEffect to size modal Plot before paint ([c971523](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c971523a95b11c646ab18eaa2fc3ede493ad9152))
* **release:** consolidate semantic-release config in .releaserc.json ([7feac5a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7feac5aa1888be5dd3e412c6075c809e4753030f))
* **ui:** anchor the metadata filter tooltip to the floating button ([67ea747](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/67ea7478cc62a21afc87b131ab44681045947dc7))
* **ui:** wrap disabled filter buttons in a span for MUI Tooltip ([128c0ee](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/128c0ee529499a361cd260678f522ca3f0170000))
* update node engine requirement to >=22 ([104f457](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/104f457cab4771c83543d367b1ec45609e0e4a95))
* update v2 localized value handling to support mixed arrays per IIIF Presentation 2.1 ([c47d84e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c47d84e69dda9ef2264651e41572903c7dfd78fa))


### Features

* add opt-in searchResultFocusPlugin to reveal a searched annotation ([a827635](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a827635673dd7bf4d42cb6a828e5ba6a40cae93f))
* **annotations:** add IIIF v2→v3 annotation normalizer ([52907b8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/52907b8931dad92f2fe03a42e5bbda4a9c421804))
* **annotations:** preserve declared IIIF Auth service through normalization ([7fd4d6d](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7fd4d6db12df3e88f9714a7181da335d5cab31b6))
* **annotations:** render annotations on canvas for any IIIF version ([20723da](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/20723da82eba3e26e1c533a27e86b0eb17757fd8))
* **ci:** add Dependabot configuration and enhance CI workflows with CodeQL analysis and coverage reporting ([a6336c0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a6336c0e3c72e0550d71d4d9b6127c389b56c201))
* **ci:** add dependency review step to CI workflow for improved vulnerability tracking ([bdf57ce](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/bdf57ce6a41bc947c1803d331b7d753429f0eff1))
* **datasets:** download data file in the spectrum plot ([0fd5fb0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/0fd5fb02fb49e38b7845bbbf50bb18125743849a))
* **datasets:** download protected files with the token; recover silently on reload ([1a7a203](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/1a7a2030101a86cf2c6b2a7ebf0221a44421cf66))
* **datasets:** hide the dead Sign-in button and add a signing-in state ([8f30adb](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8f30adbd1fa8e45c1db2a2154f22f85bc2a12d0a))
* **datasets:** IIIF Auth support for access-controlled datasets ([7bdad2e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7bdad2eb59eeedca88704dad1d8462095636c87a))
* **datasets:** thread a per-request service context through dataset fetches ([38b82b9](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/38b82b9f11f6c2d08969b8cc2f21a2565edcf151))
* **iiif:** add IiifService interface for Auth service representation ([653498f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/653498ff7fff691cad983852f109216249374b23))
* **mirador-auth:** add an SSRF blocklist for credentialed dataset hosts ([3282b3c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/3282b3c6778c8fdb992c91ae5bd3e70c3d9ec71d))
* **mirador-auth:** add origin-checked IIIF Auth 1.0 login driver ([a1794c3](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a1794c3a42483a2996e0ea11a95b3906f7055465))
* **mirador-auth:** discover the declared IIIF Auth access service ([2fbaed2](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/2fbaed287deca1887c891bb2245f237c4fd4053f))
* **mirador-auth:** enforce the SSRF blocklist and scope host-driven login ([cc02bca](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/cc02bca76485f0d110b31f0aff4e90b7ffb2b8c6))
* **mirador-auth:** expose a canStartLogin predicate for the Sign-in affordance ([9384c76](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/9384c765d19e885177936ffc7b3c40a1f2953eb5))
* **mirador-auth:** forward declared service from Mirador wiring, document trust model ([e29bcad](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/e29bcad886ac5bff9962903448edc68e25b19790))
* **mirador-auth:** make trustedOrigins optional with a host-driven default ([8349a69](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8349a69e25488e614bbc0a161ec45699b8448208))
* **mirador-auth:** reload the image ([a4759ce](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a4759cec06f2bf4925d3f45cf38ce113c5de38d7))
* **mirador-auth:** resolve tokens by the resource's declared auth service ([612373c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/612373cb1f82a9fe35d719b3b4fbba80afd28dbb))
* **mirador-auth:** reuse Mirador IIIF Auth session for same-host datasets ([3b36a2a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/3b36a2ad167b2f35b45c2ab846e69d77e7245cd7))
* **mirador-auth:** reuse the IIIF session — one login, silent reload re-acquire, popup ([97623b6](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/97623b606bc0b800fc63f762d40c57addb0910d2))
* **mirador-auth:** trigger a trusted login on Sign-in for declared-service dataset ([b64fe83](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/b64fe83f0784d72295ca71c0ebe6b1d3dde80b40))
* **plot:** add expand-to-modal button in Plotly modebar ([10cdee1](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/10cdee1f1bbd05718aae752ebb577c0b0fdb618c))
* pulse selection highlight on IIIF Content Search hits ([ff63faa](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ff63faa19baef31aacb14a7382ffd1f4cf86f271))
* surface a metadata-filter-hidden annotation when it is selected ([8e48fd8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8e48fd8523c4c142d6199d4a0d6a347ceb36465b))


### Performance Improvements

* **annotations:** memoize normalized resources to stabilize mapStateToProps ([a0db545](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a0db545a4d968575277d085fadb26c2d02dd657b))

# [1.1.0-alpha.3](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/compare/v1.1.0-alpha.2...v1.1.0-alpha.3) (2026-06-25)


### Bug Fixes

* **annotations:** never rewrite IIIF Content Search responses ([2abd566](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/2abd56667b22ed78ccf58d6efab0e8f10a986075))
* **dataset:** download a protected resource via <a download>, signing in inline ([e4f909a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/e4f909aec8368bc3f5f197791cace43b85b57a7b))
* **mirador-auth:** match an access profile anywhere in a profile array ([e7f9af0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/e7f9af087ef8cc4bd7e40668fa795f0436ce605b))
* **mirador-auth:** open the login window synchronously from the click ([34341ca](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/34341cacafc30acf31e4a9ed7942986006b031f3))
* **mirador-auth:** re-acquire on 401 instead of trusting a stale stored token ([06fa31b](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/06fa31ba317d3ed5389e92aca3e3e9427df9dd07))
* **mirador-auth:** strip trailing dots in linear time (ReDoS) ([ea61cef](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ea61cef37d0deeed0c12e2a6d1926d124b43aa45))


### Features

* **annotations:** preserve declared IIIF Auth service through normalization ([7fd4d6d](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7fd4d6db12df3e88f9714a7181da335d5cab31b6))
* **datasets:** download data file in the spectrum plot ([0fd5fb0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/0fd5fb02fb49e38b7845bbbf50bb18125743849a))
* **datasets:** download protected files with the token; recover silently on reload ([1a7a203](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/1a7a2030101a86cf2c6b2a7ebf0221a44421cf66))
* **datasets:** hide the dead Sign-in button and add a signing-in state ([8f30adb](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8f30adbd1fa8e45c1db2a2154f22f85bc2a12d0a))
* **datasets:** IIIF Auth support for access-controlled datasets ([7bdad2e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7bdad2eb59eeedca88704dad1d8462095636c87a))
* **datasets:** thread a per-request service context through dataset fetches ([38b82b9](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/38b82b9f11f6c2d08969b8cc2f21a2565edcf151))
* **iiif:** add IiifService interface for Auth service representation ([653498f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/653498ff7fff691cad983852f109216249374b23))
* **mirador-auth:** add an SSRF blocklist for credentialed dataset hosts ([3282b3c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/3282b3c6778c8fdb992c91ae5bd3e70c3d9ec71d))
* **mirador-auth:** add origin-checked IIIF Auth 1.0 login driver ([a1794c3](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a1794c3a42483a2996e0ea11a95b3906f7055465))
* **mirador-auth:** discover the declared IIIF Auth access service ([2fbaed2](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/2fbaed287deca1887c891bb2245f237c4fd4053f))
* **mirador-auth:** enforce the SSRF blocklist and scope host-driven login ([cc02bca](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/cc02bca76485f0d110b31f0aff4e90b7ffb2b8c6))
* **mirador-auth:** expose a canStartLogin predicate for the Sign-in affordance ([9384c76](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/9384c765d19e885177936ffc7b3c40a1f2953eb5))
* **mirador-auth:** forward declared service from Mirador wiring, document trust model ([e29bcad](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/e29bcad886ac5bff9962903448edc68e25b19790))
* **mirador-auth:** make trustedOrigins optional with a host-driven default ([8349a69](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8349a69e25488e614bbc0a161ec45699b8448208))
* **mirador-auth:** reload the image ([a4759ce](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a4759cec06f2bf4925d3f45cf38ce113c5de38d7))
* **mirador-auth:** resolve tokens by the resource's declared auth service ([612373c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/612373cb1f82a9fe35d719b3b4fbba80afd28dbb))
* **mirador-auth:** reuse Mirador IIIF Auth session for same-host datasets ([3b36a2a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/3b36a2ad167b2f35b45c2ab846e69d77e7245cd7))
* **mirador-auth:** reuse the IIIF session — one login, silent reload re-acquire, popup ([97623b6](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/97623b606bc0b800fc63f762d40c57addb0910d2))
* **mirador-auth:** trigger a trusted login on Sign-in for declared-service dataset ([b64fe83](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/b64fe83f0784d72295ca71c0ebe6b1d3dde80b40))

# [1.1.0-alpha.2](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/compare/v1.1.0-alpha.1...v1.1.0-alpha.2) (2026-06-19)


### Bug Fixes

* **dataset:** link to the resource for formats that can't be plotted ([af72c7b](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/af72c7b09b53e3c85dee59a691d7c893eeb30c33))
* **ui:** anchor the metadata filter tooltip to the floating button ([67ea747](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/67ea7478cc62a21afc87b131ab44681045947dc7))
* **ui:** wrap disabled filter buttons in a span for MUI Tooltip ([128c0ee](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/128c0ee529499a361cd260678f522ca3f0170000))
* update v2 localized value handling to support mixed arrays per IIIF Presentation 2.1 ([c47d84e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c47d84e69dda9ef2264651e41572903c7dfd78fa))


### Features

* **annotations:** add IIIF v2→v3 annotation normalizer ([52907b8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/52907b8931dad92f2fe03a42e5bbda4a9c421804))
* **annotations:** render annotations on canvas for any IIIF version ([20723da](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/20723da82eba3e26e1c533a27e86b0eb17757fd8))


### Performance Improvements

* **annotations:** memoize normalized resources to stabilize mapStateToProps ([a0db545](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a0db545a4d968575277d085fadb26c2d02dd657b))

# [1.1.0-alpha.1](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/compare/v1.0.0...v1.1.0-alpha.1) (2026-06-09)


### Bug Fixes

* **cache:** prevent unhandled rejection from pending-request cleanup ([141526e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/141526e28c20e84fa4dc4e507c93788a1d185d05))
* **ci:** align node and checkout versions across workflows ([7b657fa](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7b657fa85b2dece538f6290412479181c3f87129))
* **ci:** remove non-blocking security audit step from CI workflow ([a9a0c1d](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a9a0c1d16c64dac80280d7a6f4a5ff45b7e48522))
* **ci:** scope job permissions and add timeouts to all workflows ([cda2bfb](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/cda2bfbb0bf6fff45c99ce7f54cafd0af1380369))
* **ci:** update actions/checkout to v6 in CI workflows ([730b5b8](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/730b5b8ffbec1bfebd36362bcfe556985c3c928d))
* **ci:** update CodeQL action to v4 and adjust job configuration ([21aa0e4](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/21aa0e47dbdd96251139bbe9f6ec6a2d98c72038))
* **plot:** clamp Dialog Paper minimum dimensions to viewport ([c102131](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c10213108f94785ad277982d7d3ba407b5f00b9e))
* **plot:** clone layout and traces for modal Plot to prevent Plotly mutation leak ([7106a1c](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7106a1c65733828231ff1d5ef253156e050d4f61))
* **plot:** concat expand button with baseConfig modeBarButtonsToAdd ([ae6e84f](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/ae6e84fe7ba0abb14ba97cc84e7e2f6d8c372300))
* **plot:** concat expand button with baseConfig modeBarButtonsToAdd ([2e5136e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/2e5136e39ddd688d9495525872cef26630f02b3c))
* **plot:** constrain DialogTitle width so noWrap ellipsizes long labels ([f0a3ded](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/f0a3dedee0e2642ccb590e5849389ab062200cdd))
* **plot:** default enableExpand to false to preserve public API ([011b392](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/011b3923eafc3a8b2dd683a3baf271c15761c2c7))
* **plot:** guard legacy data.points fallback  against undefined ([8311215](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/8311215c0f06f713387362b82fa351a5a6a24467))
* **plot:** keep Dialog mounted to preserve MUI exit transition and focus restore ([156ba0a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/156ba0a18c71a7cdf1bd0b52fbf244b500f09575))
* **plot:** move close button outside DialogTitle heading and label the dialog ([6eb737d](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/6eb737dbf823f5293594a7aadec752da62bc5742))
* **plot:** tighten typing of modeBarButtonsToAdd concat ([708ff1e](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/708ff1ee39baf8790ca9e948fe994a756237725e))
* **plot:** treat empty xValues array as missing to fall back to legacy points ([00a3858](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/00a38583d90d64286ce70a5db09c49b5119f2882))
* **plot:** use useLayoutEffect to size modal Plot before paint ([c971523](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/c971523a95b11c646ab18eaa2fc3ede493ad9152))
* **release:** consolidate semantic-release config in .releaserc.json ([7feac5a](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/7feac5aa1888be5dd3e412c6075c809e4753030f))
* update node engine requirement to >=22 ([104f457](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/104f457cab4771c83543d367b1ec45609e0e4a95))


### Features

* **ci:** add Dependabot configuration and enhance CI workflows with CodeQL analysis and coverage reporting ([a6336c0](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/a6336c0e3c72e0550d71d4d9b6127c389b56c201))
* **ci:** add dependency review step to CI workflow for improved vulnerability tracking ([bdf57ce](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/bdf57ce6a41bc947c1803d331b7d753429f0eff1))
* **plot:** add expand-to-modal button in Plotly modebar ([10cdee1](https://github.com/CRC-Centre-Recherche-Conservation/mirador-xyviewer/commit/10cdee1f1bbd05718aae752ebb577c0b0fdb618c))

# Changelog

## 1.0.0-alpha (2026-02-09)

### Features

* Initial alpha release of mirador-xyviewer — a Mirador plugin for XY spectrum visualization on IIIF images.
