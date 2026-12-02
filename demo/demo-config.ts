/**
 * Demo data (all real and public) and the simulated sign-in scenario.
 * NOT part of the published plugin.
 */

/** ManuSpectrum: annotations, spectra and maXRF images. */
export const DATA_ORIGIN = 'https://manuspectrum.huma-num.fr';

/** Avranches, BM, ms. 59: the published IIIF v2 manifest (it carries no annotations). */
export const AVRANCHES_MANIFEST = 'https://emmsm.unicaen.fr/manifests/Avranches_BM_59.json';
const AVRANCHES_DOCUMENT = 'b168ffbb-2783-41d8-8eed-14bc6be0679e';
/** IIIF v2 layer listing its annotation pages, one per analysed canvas. */
export const AVRANCHES_LAYER = `${DATA_ORIGIN}/iiif/v2/annotation-collection/${AVRANCHES_DOCUMENT}`;
export const AVRANCHES_CANVAS = 'https://iiif.unicaen.fr/mrsh/bvmsm/AVRANCHES_MS059/';
/** The same manuscript as IIIF v3, with its annotations. */
export const AVRANCHES_V3_MANIFEST = `${DATA_ORIGIN}/iiif/v3/explorer-manifest?document=${AVRANCHES_DOCUMENT}`;

/**
 * Simulated sign-in: annotation UUID -> service. Several services in one manifest, as when
 * a page gathers resources of several databases; one service can guard several resource types.
 */
export const SIMULATION = {
  dataOrigin: DATA_ORIGIN,
  layer: AVRANCHES_LAYER,
  /** Page holding the protected annotations (f. 1v). */
  page: `${AVRANCHES_LAYER}/page-10`,
  services: {
    'crc-lab': 'CRC Lab: maXRF map 2 and spectra FORS_007, FORS_009',
    'partner-lab': 'Partner Lab: spectra Prot_041',
    'imaging-lab': 'Imaging Lab: maXRF map 3',
  } as Record<string, string>,
  annotations: {
    'ec7d6140-60a1-49ee-9933-752b8685c356': 'crc-lab', // maXRF_map2 (images)
    '0cb63a98-7435-4319-9b56-ce6c2640fc16': 'crc-lab', // FORS_007 (spectrum)
    '7df0e285-c772-486a-b918-060741eb535a': 'crc-lab', // FORS_009 (spectrum)
    '621bdff8-3d60-415f-8033-c50c1d31f8d9': 'partner-lab', // Prot_041 (spectra)
    'ff7dcee2-cdce-4a44-b163-90a7fa17ad4f': 'imaging-lab', // maXRF_map3 (images)
  } as Record<string, string>,
};
