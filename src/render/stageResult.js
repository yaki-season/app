// 구형 저장에는 총액·명성만 남는다. 기록이 없는 매출·팁을 0으로 채우지 않는다.
export function stageResult(summary, savedSettlement = null) {
  const result = summary ?? savedSettlement?.summary;
  const economy = result?.economy;
  const reputation = economy?.reputation ?? savedSettlement?.reward?.reputation ?? 0;
  const orders = result?.orders;
  return {
    revenue: economy?.revenue ?? null,
    tip: economy?.tip ?? null,
    earnings: economy?.total ?? savedSettlement?.reward?.balance ?? 0,
    reputation,
    signedReputation: reputation < 0 ? String(reputation) : '+' + reputation,
    orders: orders?.completed == null ? '—' : orders.accepted == null
      ? String(orders.completed) : `${orders.completed} / ${orders.accepted}`,
    eveningNote: summary?.eveningNote ?? savedSettlement?.summary?.eveningNote ?? '',
  };
}
