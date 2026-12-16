import { businessDayDefinitionUrl, loadBusinessDay } from './businessDayDefinition.js';

export const D2_BUSINESS_DAY_DEFINITION_URL = businessDayDefinitionUrl('d2');

export function loadD2BusinessDayDefinition(options) {
  return loadBusinessDay({ ...options, dayId: 'd2' });
}
