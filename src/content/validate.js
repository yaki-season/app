// DAT-001 콘텐츠 전체 검증 (Ajv JSON Schema + 교차 규칙).
// SYS-004 §콘텐츠: 개발·빌드·테스트에서 전체 검증한다. Ajv는 브라우저 런타임에서 쓰지 않으므로
// 이 모듈은 Node(테스트·빌드) 전용이다. 런타임 로더는 rules.js의 가벼운 검사만 쓴다.

import Ajv from 'ajv';
import { checkContentRules } from './rules.js';
import { businessDayUnlocks } from './businessDay.js';

// bundle: { processes, recipes, customers, days }
// schemas: { process, recipe, customerType, day } — 파싱된 JSON Schema
export function validateContent(bundle, schemas) {
  const ajv = new Ajv({ allErrors: true, strict: false });
  const validators = {
    processes: ajv.compile(schemas.process),
    recipes: ajv.compile(schemas.recipe),
    menus: schemas.menu ? ajv.compile(schemas.menu) : null,
    customers: ajv.compile(schemas.customerType),
    campaignCharacters: schemas.campaignCharacter ? ajv.compile(schemas.campaignCharacter) : null,
    orders: schemas.order ? ajv.compile(schemas.order) : null,
    days: ajv.compile(schemas.day),
    upgrades: schemas.upgrade ? ajv.compile(schemas.upgrade) : null,
    staff: schemas.staff ? ajv.compile(schemas.staff) : null,
    scenarios: schemas.scenario ? ajv.compile(schemas.scenario) : null,
  };

  const errors = [];

  // 1. 레코드별 스키마 검증
  for (const [kind, records] of Object.entries(bundle)) {
    const validate = validators[kind];
    if (!validate) continue;
    for (const r of records || []) {
      if (!validate(r)) {
        errors.push(`[${kind}:${r?.id ?? '?'}] 스키마 위반: ${ajv.errorsText(validate.errors)}`);
      }
    }
  }

  // 2. 교차 규칙(참조·중복·구간 순서·상태)은 런타임과 공유한다
  const cross = checkContentRules(bundle);
  errors.push(...cross.errors);

  // 구 campaign 자료가 실제 영업일과 다른 메뉴를 가르치지 않도록 빌드에서 대조한다.
  for (const day of bundle.days ?? []) {
    if (!Array.isArray(day?.availableMenuIds)) continue;
    try {
      const { menuIds } = businessDayUnlocks(day.id);
      if (menuIds.length !== day.availableMenuIds.length || menuIds.some(id => !day.availableMenuIds.includes(id))) {
        errors.push(`[day:${day.id}] 영업일 해금 메뉴와 일치하지 않음`);
      }
    } catch (cause) {
      errors.push(cause.message);
    }
  }

  return { valid: errors.length === 0, errors };
}
