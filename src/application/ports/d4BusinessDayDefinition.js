import { businessDayDefinitionUrl, loadBusinessDay } from './businessDayDefinition.js';

export const D4_BUSINESS_DAY_DEFINITION_URL = businessDayDefinitionUrl('d4');

export function loadD4BusinessDayDefinition(options) {
  return loadBusinessDay({ ...options, dayId: 'd4' });
}
