import type { featuredThemes } from 'common/theme'
import type { Score } from '@shared/themeExperience'

type Effect = 'ink' | 'petal' | 'plane' | 'butterfly' | 'stars' | 'orbit' | 'galaxy' | 'moon' | 'gold' | 'leaf' |
  'feather' | 'seal' | 'ripple' | 'lights' | 'pixels' | 'wake'
type Ambience = 'brook' | 'leaves' | 'rain' | 'waves' | 'space' | 'falls'
type Sound = 'drop' | 'chime' | 'paper' | 'bell' | 'spark' | 'wing' | 'leaf' | 'skip' | 'rustle'

function scene(effect: Effect, music: Score, ambient: Ambience, effects: Sound, primary: string, secondary: string,
  zh: string, en: string, ja: string) {
  return { effect, music, ambient, effects, primary, secondary, lines: { zh, en, ja } }
}

export type Scene = ReturnType<typeof scene>
export const scenes = {
  'shonan-summer': scene('leaf', 'flight', 'waves', 'bell', '#719836', '#e1b634',
    '球你带着吧。明天，我还在老地方等你。', 'Keep the ball. I’ll meet you at the usual spot tomorrow.', 'ボールは持って帰って。明日も、いつもの場所で待ってるよ。'),
  'august-story': scene('pixels', 'spring', 'leaves', 'spark', '#218eee', '#f7bc30',
    '原来它早就会写了。那是我的名字。', 'It knew how to write it all along. That was my name.', 'もうずっと前から書けたんだ。あれは私の名前だった。'),
  'merry-voyage': scene('wake', 'reunion', 'waves', 'drop', '#37bcce', '#ffdc80',
    '我写了整片大海。', 'I wrote down the whole sea.', '海ぜんぶ、と書いた。'),
  'pine-ink': scene('ink', 'pines', 'brook', 'drop', '#378272', '#dfac49',
    '松关没有客栈。谁先到，谁就替后来人挑亮灯芯。', 'There is no inn at Pine Pass. Whoever arrives first lights the way for the next traveler.', '松の峠に宿はない。先に着いた人が、次の人のために灯をともす。'),
  'sakura-breeze': scene('petal', 'spring', 'leaves', 'chime', '#f598b9', '#d2608a',
    '在这条线上，花期比时刻表准。', 'On this line, the blossoms keep better time than the trains.', 'この線では、時刻表より桜のほうが正確だ。'),
  'moonlit-sakura': scene('petal', 'pines', 'rain', 'chime', '#ffae99', '#dfae37',
    '月亮落进杯子里，花瓣就有了小船。', 'When the moon lands in my cup, the petals have a boat.', '月が湯飲みに落ちると、花びらに小舟ができた。'),
  'airmail': scene('plane', 'flight', 'waves', 'paper', '#4484d0', '#77bfdc',
    '岛上的邮袋有两只扣子，一只扣信，另一只扣住风。', 'Our mailbag has two buckles. One holds the letters, the other holds the wind.', '島の郵便袋には留め金が二つ。手紙と、風のために。'),
  'begonia-letter': scene('butterfly', 'spring', 'leaves', 'rustle', '#de747e', '#ebad57',
    '海棠花开的时候，你就知道我收到了信。', 'When the begonia blooms, you will know your letter reached me.', '海棠が咲いたら、手紙が届いたしるしだよ。'),
  'zodiac-cosmos': scene('stars', 'theatre', 'space', 'bell', '#e6b653', '#56d3bc',
    '星星走过的每一步，都在钟表里留下了声音。', 'Every step the stars take leaves a sound inside the clock.', '星の一歩一歩が、時計の中に音を残す。'),
  'night-orbit': scene('orbit', 'orbit', 'space', 'spark', '#abf4ff', '#9a91ff',
    '下一班夜航，就交给你了。', 'The next night watch is yours.', '次の夜間飛行は、君に任せるよ。'),
  'spiral-galaxy': scene('galaxy', 'orbit', 'space', 'spark', '#e6a9ff', '#77e2ff',
    '这封信绕过了整条旋臂，才到你手里。', 'This letter crossed a whole spiral arm to reach you.', '銀河の腕を旅して、手紙は君に届いた。'),
  'spiral-night': scene('galaxy', 'midnight', 'space', 'spark', '#ffb2ce', '#9d95ff',
    '别急，最暗的星，最后才会显影。', 'Be patient. The faintest stars appear last.', '焦らないで。かすかな星ほど、最後に写る。'),
  'planetary-atlas': scene('orbit', 'flight', 'space', 'chime', '#368a88', '#da8b45',
    '这两颗星，始终为彼此留着位置。', 'These two stars always leave room for each other.', 'この二つの星は、互いの居場所を守っている。'),
  'celestial-planet': scene('orbit', 'theatre', 'space', 'bell', '#ff9849', '#ffdc85',
    '等第二次日落，我们就启程。', 'At the second sunset, we set out.', '二度目の日没に、旅立とう。'),
  'violet-diary': scene('moon', 'spring', 'rain', 'chime', '#e9b0ff', '#ffe1be',
    '这一页，留给明天的自己。', 'I saved this page for tomorrow.', 'この一ページは、明日の自分へ。'),
  'grand-theatre': scene('gold', 'theatre', 'space', 'bell', '#ffd076', '#fff4cb',
    '第七排的那盏灯，今晚为你亮着。', 'The light in row seven is shining for you tonight.', '七列目の灯りは、今夜あなたのために。'),
  'konoha-dawn': scene('leaf', 'flight', 'leaves', 'leaf', '#73aa43', '#f9b32b',
    '早啊，村口的树又长出新叶了。', 'Good morning. The tree at the gate has new leaves.', 'おはよう。村の入り口の木に、新しい葉が出たよ。'),
  'konoha-scroll': scene('leaf', 'pines', 'leaves', 'bell', '#98ae43', '#eb8127',
    '听见铃声了吗？这一次，一起上吧。', 'Hear those bells? This time, we go together.', '鈴が聞こえたかい。今度は一緒に行こう。'),
  'akatsuki-night': scene('feather', 'midnight', 'rain', 'wing', '#c54e59', '#675476',
    '雨下到第三夜，屋檐下多了一双沾着泥的草鞋。', 'On the third night of rain, muddy sandals appeared under the eaves.', '雨の三日目の夜、軒下に泥のついた草履があった。'),
  'akatsuki-moon': scene('seal', 'midnight', 'rain', 'bell', '#ff4145', '#ffa28c',
    '等红月沉下去，你就会醒来。', 'When the red moon sets, you will wake.', '赤い月が沈む頃、君は目を覚ます。'),
  'valley-rift': scene('ripple', 'rift', 'brook', 'skip', '#559ca8', '#df8039',
    '那时，他们都以为，最难的是把石子打到对岸。', 'Back then, they thought the hardest part was getting a stone across the river.', 'あの頃は、石を向こう岸まで飛ばすのが一番難しいと思っていた。'),
  'valley-reunion': scene('lights', 'reunion', 'falls', 'spark', '#ffae54', '#85b5ff',
    '这一次，谁也没有把谁留在河对岸。', 'This time, no one was left on the other bank.', '今度は、誰も向こう岸に置き去りにしなかった。')
} satisfies Record<typeof featuredThemes[number]['id'], Scene>

export function sceneFor(id: string): Scene | undefined {
  return Object.hasOwn(scenes, id) ? scenes[id as keyof typeof scenes] : undefined
}

export const cues = ['tap', 'scene', 'story', 'task', 'heading', 'save', 'milestone'] as const
export type Cue = typeof cues[number]
export function isCue(value: unknown): value is Cue {
  return cues.some(cue => cue === value)
}
