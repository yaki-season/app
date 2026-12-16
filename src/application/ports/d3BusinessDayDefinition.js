import { businessDayDefinitionUrl, loadBusinessDay } from './businessDayDefinition.js';

export const D3_BUSINESS_DAY_DEFINITION_URL = businessDayDefinitionUrl('d3');

export function loadD3BusinessDayDefinition(options) {
  return loadBusinessDay({ ...options, dayId: 'd3' });
}
