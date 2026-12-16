import { grillCraftCopy } from './grillCraft.js';

// FLIP은 덜 익어도 가능한 입력이다. 현재 접촉면이 익었을 때만 탭에 뒤집기를 권한다.
export function grillNavStatus(slot, craft = grillCraftCopy(slot)) {
  if (slot.status === 'empty') return { tone: 'empty', text: '빈칸' };
  if (slot.flipping) return { tone: 'turning', text: '회전 중' };
  if (!slot.cooking) return { tone: 'idle', text: '대기' };

  const { tone, ready } = craft;
  if (slot.heat === 'warm') return { tone, text: ready ? '보온·회수' : '보온' };
  if (slot.nextAction === 'drain') return { tone, text: '기름 빼기', action: slot.nextAction };
  if (slot.crisping && !ready) return { tone, text: '마무리' };
  if (!ready && slot.doneness === 'under') {
    if (tone === 'burnt') return { tone, text: slot.frontDoneness === 'burnt' ? '앞면 탐' : '뒷면 탐' };
    return { tone, text: slot.contactFace === 'front' ? '앞면' : '뒷면' };
  }
  const warning = tone === 'burnt' ? '탐·' : tone === 'over' ? '위험·' : '';
  return { tone, text: warning + (ready ? '회수' : '뒤집기'), action: slot.nextAction };
}
