import { MENU_LABEL } from '../config/skewerCatalog.js';
import { mealFlavor } from './mealFlavor.js';
const aki = text => ({ speakerName: '아사노 아키', text });
const guest = text => ({ text });
const episode = (title, note, arrival, departure) => ({ title, note, arrival, departure });

export const DEVELOPER_EPISODES = Object.freeze({
  ren: {
    d1: episode('가방 속 게임', '렌이 퇴근하고 집에서 만드는 게임 얘기를 꺼냈다. 골목을 걷다가 불 켜진 창문 앞에 멈추는 게임이다.',
      [guest('아, 죄송해요. 제 가방에 걸리셨죠? 이걸 안고 있어야 하나…'), aki('여기 걸어 두세요. 혹시 렌 씨죠? 낮에 창문 사진 찍어도 되냐고 물어보셨던…'), guest('밖에서 보면 여기 불빛이 참 좋아서요. 그걸 좀 그려 보려고… 아, 가방부터 뺄게요.')],
      [guest('여기 보실래요? 퇴근하고 만드는 게임인데요. 이쪽을 누르면 걸어요.'), aki('어, 잠깐만요. 방금 그 창문 앞에 좀 서 봐요.'), guest('거기요? 그게 이 집이에요. 아직은 지나치는 것밖에 안 돼요.')]),
    d2: episode('걷기만 하는 게임', '렌이 게임 속 걸음을 조금 늦췄다. 덕분에 창문에 비친 불빛을 볼 시간이 생겼다.',
      [guest('저기, 빵집에서 이 집까지 한번 걸어 봤거든요. 시계까지 보면서.'), aki('그래서 아까 두 번이나 지나가신 거예요?'), guest('네. 제가 만드는 게임에선 눈 깜짝할 새에 이 집을 지나쳐 버려서요.')],
      [guest('걷는 속도는 좀 늦췄는데요. 이거 남한테 해 보라고 하기가 좀 그래요.'), aki('제가 해 볼게요. 창문에 불 들어오는 것까지만이라도.'), guest('그럼… 창문만 마저 그리고요. 지금은 불만 허공에 떠 있어요.')]),
    d3: episode('한 골목만', '렌이 게임에 넣고 싶은 걸 두 장이나 적어 왔다. 우선 이 골목부터 끝까지 그리기로 했다.',
      [guest('제 게임에 강을 하나 그려 넣고 다리도 놓으려고요. 여기, 뒤에도 더 있어요.'), aki('종이가 두 장이네요. 이걸 혼자서 다 그리시게요?'), guest('그렇죠? 저도 두 장 넘기다 그 생각이 나서… 이 골목만 동그라미 쳐 놨어요.')],
      [guest('오늘 집에 가면 맨 끝집 창문까지 그릴 수 있겠어요.'), aki('그다음엔 저 다리도 놓으시고요?'), guest('아뇨, 잘 거예요. 어제는 졸면서 그렸더니 창문이 옆집까지 넘어가 있더라고요.')]),
    d4: episode('보내기 버튼', '렌이 처음으로 친구에게 게임을 보냈다. 답장이 올까 봐 휴대폰을 엎었다 뒤집었다 했다.',
      [guest('아, 보냈다. 아이고.'), aki('왜요, 잘못 보내셨어요?'), guest('아뇨. 친구가 제 게임 해 보고 싶대서요. 근데 발소리가 너무 큰 것 같은데…')],
      [guest('이상하네. 게임 속 골목은 금방 다 걷는데 아직도 답이 없어요.'), aki('한창 밥 먹을 시간인데요, 뭐. 저도 지금 온 문자는 문 닫고 나서나 볼걸요.'), guest('아. 그 친구도 밥 먹을 시간이구나.')]),
    d5: episode('창문 앞에서', '친구가 게임 속 창문 앞에서 한참을 보냈단다. 렌이 그 대목을 몇 번이나 다시 읽었다.',
      [guest('제 게임 해 본 친구가요, 한참 여기 서 있었대요. 이 가게 앞에.'), aki('어쩐지 아까부터 그 문자만 보시더라.'), guest('안에 누가 있나 궁금했대요. 저도 처음에 그랬거든요.')],
      [guest('저, 지금 창문 조금만 열어도 돼요?'), aki('손이 닿으려나. 이만큼이면 돼요?'), guest('네, 딱 저만큼. 게임에서도 커튼 자락이 저렇게 살짝 들리면 좋겠어요.')]),
    d6: episode('다음 창문', '렌이 커튼까지 그려 넣은 게임을 친구 둘에게 더 보냈다. 오늘은 노트북을 집에 두고 나왔다.',
      [guest('친구 둘한테도 제 게임을 보내 줬어요. 창문에 커튼도 달았거든요.'), aki('그거 보고 여기 찾아오면 어떡하죠. 오늘 커튼 빨았는데.'), guest('아, 진짜 없네. 어쩐지 밖에서 안이 훤히 보이더라.')],
      [guest('저기 가방 좀… 아, 오늘은 안 가져왔지.'), aki('제가 한참 찾았잖아요. 늘 여기 의자에 걸어 두시는데.'), guest('노트북 두고 왔어요. 오늘은 저도 이 골목을 그냥 좀 걸어 보려고요.')]),
  },
  mio: {
    d1: episode('알림은 가방 안에', '미오가 휴대폰을 가방 깊숙이 넣었다. 회사 신입들 질문에 답하다 보면 퇴근하고도 밥을 못 먹는단다.',
      [guest('잠깐만요. “미오 씨, 하나만 더요.” 아휴, 또 왔네.'), aki('전화 받으실 동안 물 좀 따라 놓을게요.'), guest('아뇨, 가방에 넣을래요. 신입들 질문 받아 주다 회사에서도 저녁을 못 먹고 나왔어요.')],
      [guest('어머, 또 울리네. 아까부터 왼손으로 이 가방 끈을 꼭 붙들고 있었어요.'), aki('다음에 오시면 아예 저쪽에 걸어 드릴게요. 저한테 맡기세요.'), guest('꼭 저기 맨 끝에요. 제가 중간에 달라고 해도 주시면 안 돼요.')]),
    d2: episode('질문 세 개', '신입이 부를 때마다 미오가 일어나서 점심을 세 번이나 데웠다. 내일은 그 친구가 해 본 것부터 듣기로 했다.',
      [guest('오늘 점심을 세 번 데웠어요. 전자레인지가 땡 하면 신입이 옆에서 “선배님!”'), aki('그럼 이번엔 다 드실 때까지 저도 안 부를게요.'), guest('아키 씨는 부르셔야죠. 점심도 반밖에 못 먹었단 말이에요.')],
      [guest('근데요, 걔가 질문을 다 하기도 전에 제가 키보드부터 잡았나 봐요.'), aki('아까 제가 물병 찾기도 전에 저한테 건네주신 것처럼요?'), guest('아, 저 또 그랬어요? 내일은 걔가 어디까지 해 봤는지 좀 들어 봐야겠네.')]),
    d3: episode('마우스를 놓고', '신입이 화면을 짚어 가며 설명하다가 직접 문제를 찾아냈다. 미오는 옆에서 손을 꼭 쥐고 있었단다.',
      [guest('신입이 프로그램이 안 된다고 절 불러 놓고는 갑자기 가래요.'), aki('불러 놓고요?'), guest('저한테 설명하다가 뭐가 틀렸는지 알아낸 거예요. “아, 됐다! 이제 가셔도 돼요!”')],
      [guest('그거 알아요? 마우스 한 번 안 잡고 옆에서 보기만 하는 게 더 힘들어요.'), aki('손바닥에 손톱자국 났어요. 얼마나 꾹 쥐고 계셨으면.'), guest('어머. 저쪽 손은 입 막느라 바빴는데.')]),
    d4: episode('두 번째 줄', '미오가 신입과 안내 메모를 고쳤다. 계정 만드는 법이 로그인하는 법보다 한참 뒤에 있었다.',
      [guest('제가 신입들 보라고 쓴 메모인데요. 두 번째 줄부터 모르겠대요.'), aki('“로그인하세요.” 저도 여기서 막히겠는데요. 아이디가 없잖아요.'), guest('맞아요. 아이디 만드는 법은 제가 맨 끝에 써 놨더라고요.')],
      [guest('둘이 붙들고 고쳤는데 글자 수가 하나도 안 늘었어요.'), aki('맨 끝을 맨 앞으로 가져오면 되니까요?'), guest('네. 맨 끝을 보라고 몇 번을 얘기했는지… 애꿎은 신입들한테요.')]),
    d5: episode('먼저 나와도', '미오가 동료에게 남은 일을 맡기고 먼저 퇴근했다. 잘되고 있느냐고 쓴 문자는 보내지 않았다.',
      [guest('여기 앉으면 저쪽 사무실이 다 보이네요. 아직도 불이 켜져 있어.'), aki('이쪽으로 한 칸 옮기시면 기둥에 가려요.'), guest('그래요? 그럼 옮길래요. 일 맡기고 먼저 나왔는데 자꾸 저쪽만 보게 돼서.')],
      [guest('“별일 없지?”까지 썼다가 지웠어요. 이거 보내면 또 답 올 때까지 못 가잖아요.'), aki('지금 한번 보세요. 저기 불 꺼졌어요.'), guest('어, 진짜네. 그럼 저도 이만 일어날게요.')]),
    d6: episode('야근 없는 저녁', '미오가 동료들과 저녁 약속을 잡았다. 다음 주 그날은 달력에 퇴근 시간부터 적어 뒀다.',
      [guest('여럿이 오려면 며칠 전에 말씀드려야 해요? 팀 애들이랑 저녁 먹으려고요.'), aki('몇 분인지 먼저 알려 주세요. 다들 퇴근 시간 맞추기 힘드실 텐데.'), guest('그래서 다른 약속 잡기 전에 다 같이 달력에 써 놨어요. 이날은 야근 금지!')],
      [guest('아키 씨, 저 혹시 휴대폰 두고… 아, 여기 있네.'), aki('저기 가방 안에서 몇 번이나 울리던데, 못 들으셨어요?'), guest('어머, 전혀요. 어쩐지 오늘은 한 번도 안 일어나고 다 먹었네.')]),
  },
});

const MENU = { ...MENU_LABEL, beer: '맥주', 'cabbage-salad': '사라다' };
export function response(visit) {
  if (visit.order?.status === 'abandoned') return '죄송하지만 오늘은 먼저 가야겠어요. 다음에 다시 올게요.';
  const fail = visit.servings.find(s => s.quality === 'Fail');
  if (fail || visit.order?.status === 'failed') return fail && ['beer', 'highball'].includes(fail.menuId)
    ? '이 잔은 마시기 어렵네요. 오늘은 여기까지 할게요.' : '이건 먹기 어렵네요. 오늘은 여기까지 할게요.';
  return mealFlavor(visit) || (visit.servings.length ? '잘 먹었어요.' : '오늘은 이만 가 볼게요.');
}

export function developerGuestScene({ profile, dayId, beat, visit, memory, orderText, episode: ep = DEVELOPER_EPISODES[profile.key]?.[dayId] }) {
  if (!ep) return null;
  const say = text => ({ speakerName: profile.name, text });
  const failed = ['failed', 'abandoned'].includes(visit.order?.status);
  const remembered = !memory.dayId ? [] : memory.has('failed') ? [say('지난번엔 좀 남겼죠. 오늘은 다시 부탁드려요.')]
    : memory.has('left-waiting') ? [say('지난번엔 기다리다 먼저 일어났는데, 오늘은 시간 좀 있어요.')]
      : memory.first ? [say(memory.has('shared')
        ? `지난번엔 일행이랑 같이 ${MENU[memory.first]}부터 맛봤죠.`
        : `여기 앉으니까 생각나네요. 지난번엔 ${MENU[memory.first]}부터 내주셨죠.`)] : [];
  const story = (beat === 'arrival' ? ep.arrival : ep.departure).map(line => line.speakerName ? line : say(line.text));
  // 날짜가 아닌 실제 이전 만남을 기준으로 자기소개한다. 첫 방문이 D4여도 이름을 알 수 있다.
  const introduction = beat === 'arrival' && !memory.has('ordered') && !memory.has('scene:arrival')
    && !ep.arrival.some(line => line.text.includes(profile.name.split(' ').at(-1)))
    ? [say(`아, 인사가 늦었네요. ${profile.name}입니다.`)] : [];
  return { title: ep.title,
    lines: beat === 'arrival' ? [...introduction, ...remembered, ...story, say(profile.orderLine.replace('{주문}', orderText))]
      : failed ? [say(response(visit)), aki('죄송해요. 다음에는 더 잘 살필게요.')]
        : [say(response(visit)), ...story],
    summary: failed ? '오늘은 식사를 마치지 못하고 일어나셨다. 다음에 오시면 더 잘 챙겨 드려야겠다.' : ep.note,
  };
}
