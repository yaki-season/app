import { businessDayDefinitionUrl, loadBusinessDay } from './businessDayDefinition.js';

export const D5_BUSINESS_DAY_DEFINITION_URL = businessDayDefinitionUrl('d5');

export function loadD5BusinessDayDefinition(options) {
  return loadBusinessDay({ ...options, dayId: 'd5' });
}
