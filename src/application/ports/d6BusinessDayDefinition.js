import { businessDayDefinitionUrl, loadBusinessDay } from './businessDayDefinition.js';

export const D6_BUSINESS_DAY_DEFINITION_URL = businessDayDefinitionUrl('d6');

export function loadD6BusinessDayDefinition(options) {
  return loadBusinessDay({ ...options, dayId: 'd6' });
}

export { consumeD6BusinessDayDefinition } from './businessDayDefinition.js';
