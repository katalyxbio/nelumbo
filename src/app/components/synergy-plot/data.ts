/**
 * Real: the ispinesib by ibrutinib screen of Mathews Griner et al. (PNAS
 * 2014), TMD8 lymphoma cells, as shipped with the synergyfinder package
 * (`mathews_screening_data`, block 1): a 6 by 6 dose matrix, two wells per
 * cell. ROWS are ispinesib doses and COLUMNS ibrutinib doses, both in nM,
 * with zero first; RESPONSES[row][column] holds the two wells' raw readings
 * (the untreated corner is about 123, so a reading is divided by it to give
 * viability).
 */
export const ROWS = [0.0, 9.7656, 39.0626, 156.25, 625.0, 2500.0]
export const COLUMNS = [0.0, 0.1954, 0.7812, 3.125, 12.5, 50.0]
export const RESPONSES: number[][][] = [[[122.96], [103.76], [118.14], [58.83], [46.67], [28.7]], [[40.78], [36.37], [28.04], [11.76], [15.0], [8.95]], [[39.75], [36.87], [29.1], [13.51], [7.06], [6.28]], [[39.24], [33.52], [25.93], [12.43], [7.61], [5.72]], [[39.37], [38.05], [23.26], [14.1], [6.55], [5.93]], [[45.79], [38.04], [24.5], [15.09], [6.83], [7.8]]]
