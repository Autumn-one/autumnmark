export const pineInkTheme = { id: 'pine-ink', name: '松风明月', dark: false, background: '#faf7ef' } as const
export const violetDiaryTheme = { id: 'violet-diary', name: '暮紫日记', dark: true, background: '#221e2e' } as const

const xianni = { keywords: '仙逆 Xian Ni Renegade Immortal' }

export const featuredThemes = [
  pineInkTheme,
  { id: 'begonia-letter', name: '海棠花笺', dark: false, background: '#fffbf5' },
  { id: 'airmail', name: '晴空航邮', dark: false, background: '#fafcff' },
  { id: 'sakura-breeze', name: '落樱春信', dark: false, background: '#fff9fb' },
  { id: 'moonlit-sakura', name: '月下樱笺', dark: false, background: '#fffcf7' },
  { id: 'planetary-atlas', name: '行星图志', dark: false, background: '#fbfaf4' },
  { id: 'konoha-dawn', name: '木叶初晴', dark: false, background: '#fffcf4' },
  { id: 'konoha-scroll', name: '木叶忍卷', dark: false, background: '#fdf8ee' },
  violetDiaryTheme,
  { id: 'night-orbit', name: '星轨夜航', dark: true, background: '#0b1326' },
  { id: 'grand-theatre', name: '鎏金剧场', dark: true, background: '#1b1416' },
  { id: 'celestial-planet', name: '赤曜行星', dark: true, background: '#10151c' },
  { id: 'spiral-galaxy', name: '星河旋臂', dark: true, background: '#0b0a17' },
  { id: 'akatsuki-night', name: '晓夜鸦影', dark: true, background: '#15151e' },
  { id: 'spiral-night', name: '旋臂之夜', dark: true, background: '#111122' },
  { id: 'zodiac-cosmos', name: '星辰十二宫', dark: true, background: '#101218' },
  { id: 'akatsuki-moon', name: '晓月写轮', dark: true, background: '#0d0f16' },
  {
    id: 'itachi', name: '月下鸦影', dark: true, background: '#0d0c10',
    keywords: '火影忍者 宇智波鼬 月下鴉影 写轮眼 寫輪眼 万花筒 月读 月讀 天照 十拳剑 鸦分身 Naruto Itachi Uchiha Sharingan Tsukuyomi Amaterasu'
  },
  {
    id: 'madara', name: '血月降临', dark: true, background: '#151315',
    keywords: '血月降臨 火影忍者 宇智波斑 うちはマダラ 写轮眼 寫輪眼 轮回眼 輪迴眼 须佐能乎 須佐能乎 天碍震星 无限月读 無限月讀 Naruto Uchiha Madara Blood Moon'
  },
  {
    id: 'six-paths', name: '佩恩六道 · 雨隐天罚', dark: true, background: '#100e1c',
    keywords: '火影忍者 長門 长门 弥彦 晓 雨隱天罰 雨隐村 轮回眼 輪迴眼 神罗天征 神羅天征 地爆天星 万象天引 ペイン六道 Naruto Pain Nagato Yahiko Rinnegan Six Paths'
  },
  { id: 'valley-rift', name: '山河两断', dark: false, background: '#fcf4e2' },
  { id: 'valley-reunion', name: '和解之印', dark: true, background: '#071328' },
  {
    id: 'valley-scar',
    name: '终谷之痕',
    dark: true,
    background: '#0c1921',
    keywords: '终结谷 火影忍者 鸣人 佐助 一尾 Naruto Sasuke Valley of the End'
  },
  { id: 'shonan-summer', name: '湘南夏日', dark: false, background: '#fffdf8' },
  { id: 'august-story', name: '八月物语', dark: false, background: '#f8fcff' },
  { id: 'merry-voyage', name: '梅利远航', dark: false, background: '#fdf7e8' },
  {
    id: 'xianni-danxin', name: '雾海丹心', dark: true, background: '#071a24',
    keywords: xianni.keywords + ' 霧海丹心 修魔海 王林 马良 馬良 李慕婉 结丹 結丹 青龙玉简 Wang Lin Li Muwan Sea of Devils'
  },
  { id: 'xianni-teng', name: '藤家人头堡', dark: true, background: '#171416', ...xianni },
  { id: 'xianni-heaven', name: '一战天道', dark: false, background: '#fcfaf5', ...xianni },
  { id: 'xianni-moon', name: '二战天道', dark: true, background: '#101628', ...xianni },
  {
    id: 'jujutsu', name: '无量空处', dark: true, background: '#0b101c',
    keywords: '無量空處 咒术回战 咒術迴戰 呪術廻戦 五条悟 五條悟 虎杖悠仁 伏黑惠 伏黒恵 钉崎野蔷薇 釘崎野薔薇 两面宿傩 兩面宿儺 黑闪 領域展開 领域展开 Jujutsu Kaisen JJK Gojo Itadori Fushiguro Kugisaki Sukuna Unlimited Void'
  },
  {
    id: 'sand-bone', name: '砂海骨林', dark: false, background: '#fbf8ef',
    keywords: '火影忍者 砂隐 砂隱 我爱罗 我愛羅 君麻吕 君麻呂 尸骨脉 屍骨脈 砂瀑大葬 沙瀑大葬 守鹤之盾 守鶴之盾 早蕨之舞 Naruto Gaara Kimimaro Sand and Bone'
  },
  {
    id: 'kimimaro', name: '骨上生花', dark: false, background: '#fcfaf4',
    keywords: '火影忍者 君麻吕 君麻呂 辉夜一族 尸骨脉 屍骨脈 Naruto Kimimaro Kaguya Shikotsumyaku'
  },
  {
    id: 'hinata', name: '向阳而立', dark: false, background: '#fffdfa',
    keywords: '向陽而立 火影忍者 日向雏田 日向雛田 日向ヒナタ 鸣人 鳴人 佩恩 告白 Naruto Hinata Hyuga Pain Facing the Sun'
  },
  {
    id: 'marineford-embers', name: '顶上余烬', dark: false, background: '#fdfaf2',
    keywords: '海贼王 海賊王 航海王 顶上战争 马林梵多 路飞 艾斯 One Piece Marineford Luffy Ace'
  },
  {
    id: 'berserk', name: '剑风传奇', dark: true, background: '#151314',
    keywords: '剑锋传奇 劍風傳奇 剣風伝奇 ベルセルク 烙印勇士 格斯 格里菲斯 卡思嘉 卡斯嘉 捷度 屠龙剑 屠龍劍 黑色剑士 鹰之团 蚀 Berserk Guts Griffith Casca Judeau Dragonslayer Eclipse'
  },
  {
    id: 'twin-shi', name: '双石大战', dark: true, background: '#111822',
    keywords: '完美世界 雙石大戰 石昊 石毅 虚神界 虛神界 天空战场 鲲鹏 鯤鵬 重瞳 至尊骨 Perfect World Shi Hao Shi Yi Twin Shi'
  },
  {
    id: 'huang-tiandi', name: '荒天帝 · 独断万古', dark: true, background: '#0d151f',
    keywords: '完美世界 石昊 荒天帝 獨斷萬古 鲲鹏 鯤鵬 轮回 輪迴 上苍之手 上蒼之手 Perfect World Shi Hao Shihao Huang Tiandi Huangtiandi'
  },
  {
    id: 'willow-god', name: '柳神 · 一叶三千界', dark: true, background: '#0c1e1b',
    keywords: '完美世界 一葉三千界 祖祭灵 祖祭靈 石村 柳枝 Perfect World Liu Shen Liushen Willow God Willow Deity'
  },
  {
    id: 'shi-yi', name: '石毅 · 重瞳开天', dark: true, background: '#061419',
    keywords: '完美世界 重瞳開天 天生重瞳 虚神界 虛神界 上苍劫光 上蒼劫光 麒麟九踏 补天术 補天術 Perfect World Shi Yi Shiyi Double Pupils'
  },
  {
    id: 'double-pupils', name: '重瞳者', dark: true, background: '#09131e',
    keywords: '石毅 完美世界 虚神界 虛神界 麒麟步 上苍劫光 上蒼劫光 补天术 補天術 至尊骨 Perfect World Shi Yi Shiyi Double Pupils'
  },
  {
    id: 'huo-linger', name: '火桑花开', dark: true, background: '#19131b',
    keywords: '完美世界 火桑花開 火灵儿 火靈兒 火桑林 火国公主 朱雀 Perfect World Huo Ling’er Huo Linger Huolinger Fire Mulberry'
  },
  {
    id: 'seven-gods', name: '独战七神', dark: true, background: '#101d20',
    keywords: '完美世界 七神下界 石昊 荒天帝 黄羽 Perfect World Shi Hao'
  },
  {
    id: 'monv', name: '魔女', dark: true, background: '#101320',
    keywords: '完美世界 截天教 截天术 截天術 天狐仙子 镇神珠 神魔战域 黑衣 真身 Perfect World Mo Nü Mo Nu Witch'
  },
  {
    id: 'rain-bells', name: '雨中钟声', dark: true, background: '#171719',
    keywords: '死亡笔记 死亡筆記 夜神月 雷姆 沉默 Death Note Light Yagami L Silence'
  },
  {
    id: 'namek-awakening', name: '金色觉醒', dark: false, background: '#fbfdf3',
    keywords: '七龙珠 七龍珠 龙珠Z 那美克星 超级赛亚人 孙悟空 弗利萨 Dragon Ball Z Namek Goku Frieza'
  },
  {
    id: 'kikyo-starlight', name: '星落桔梗', dark: true, background: '#171a30',
    keywords: '犬夜叉 桔梗 戈薇 完结篇 Inuyasha Kikyo Kikyō Kagome'
  },
  {
    id: 'youji', name: '幽姬 · 朱雀印', dark: true, background: '#130f1d',
    keywords: '诛仙 誅仙 幽姨 鬼王宗 朱雀圣使 朱雀聖使 狐岐山 朱羽 You Ji Youji Zhu Xian Jade Dynasty Vermilion Bird'
  },
  {
    id: 'tianya-dance', name: '一舞惊鸿', dark: false, background: '#f5faff',
    keywords: '诛仙 誅仙 陆雪琪 陸雪琪 天水寨 天琊 鬼厉 Zhu Xian Jade Dynasty Lu Xueqi'
  },
  {
    id: 'fujihana', name: '藤花夜行', dark: true, background: '#0c161f',
    keywords: '鬼灭之刃 鬼滅之刃 鬼滅の刃 炭治郎 祢豆子 禰豆子 善逸 炼狱 煉獄 蝴蝶忍 紫藤 水之呼吸 无限列车 無限列車 Demon Slayer Kimetsu no Yaiba Wisteria'
  },
  {
    id: 'bleach', name: '月牙天冲', dark: true, background: '#17181b',
    keywords: '死神 境界 月牙天衝 斩月 斬月 黑崎一护 黑崎一護 卍解 Bleach Getsuga Tensho Ichigo'
  },
  {
    id: 'inuyasha', name: '穿越时空的思念', dark: false, background: '#fffaf1',
    keywords: '犬夜叉 穿越時空的思念 桔梗 铁碎牙 鐵碎牙 四魂之玉 Inuyasha Affections Touching Across Time'
  },
  {
    id: 'attack-on-titan', name: '自由之翼', dark: false, background: '#f8f5e8',
    keywords: '进击的巨人 進撃の巨人 進擊的巨人 调查兵团 調查兵團 Attack on Titan Wings of Freedom AOT'
  },
  {
    id: 'eren', name: '艾伦 · 向前', dark: true, background: '#11191c',
    keywords: '艾伦·耶格尔 艾伦耶格尔 艾連·葉卡 艾倫·耶格爾 エレン・イェーガー 进击的巨人 進撃の巨人 進擊的巨人 始祖 道路 Eren Yeager Eren Jaeger Attack on Titan AOT'
  },
  {
    id: 'mar-heaven', name: '魔兵传奇 · 童话之门', dark: false, background: '#fffcf3',
    keywords: '魔兵傳奇 魔法世界 魔兵天界 童話之門 虎水银太 銀太 百宝 百寶 巴波 多洛丝 魔石 棋兵 メルヘヴン MÄR Heaven MAR Heaven Märchen Awakens Romance Ginta Babbo ÄRM'
  },
  {
    id: 'dorothy', name: '桃乐丝 · 西风魔女', dark: true, background: '#101228',
    keywords: '魔兵传奇 魔兵傳奇 桃樂絲 多洛丝 多洛絲 西風魔女 西风魔帚 次元拉链 雨犬托托 ドロシー メルヘヴン Dorothy West Wind MÄR Heaven MAR Heaven ÄRM Toto'
  },
  {
    id: 'parasyte', name: '寄生兽 · 共生', dark: false, background: '#faf8f2',
    keywords: '寄生獣 寄生獸 生命的准则 セイの格率 岩明均 泉新一 小右 右手 ミギー Parasyte The Maxim Shinichi Izumi Migi Symbiosis'
  },
  {
    id: 'tempest', name: '绝园的暴风雨', dark: true, background: '#0d1e28',
    keywords: '絶園のテンペスト 絕園的暴風雨 不破爱花 不破愛花 泷川吉野 滝川吉野 不破真广 不破真広 锁部叶风 鎖部葉風 始源之树 绝园之树 Zetsuen no Tempest Blast of Tempest Aika Fuwa Hakaze Yoshino Mahiro'
  },
  {
    id: 'haku', name: '白 · 雾中初雪', dark: false, background: '#fbfcfc',
    keywords: '火影忍者 波之国 波之國 雾隐 霧隱 再不斩 再不斬 冰遁 白 ハク Haku Naruto Zabuza Land of Waves'
  },
  {
    id: 'code-geass', name: '零之镇魂曲', dark: true, background: '#15111e',
    keywords: '反叛的鲁路修 叛逆的鲁鲁修 魯路修 魯魯修 零之鎮魂曲 反逆のルルーシュ コードギアス 黑色骑士团 朱雀 C.C. Code Geass Lelouch of the Rebellion Zero Requiem'
  },
  {
    id: 'bijuu', name: '尾兽列传', dark: true, background: '#161514',
    keywords: '火影忍者 尾獸列傳 守鹤 守鶴 又旅 矶抚 磯撫 孙悟空 孫悟空 穆王 犀犬 重明 牛鬼 九喇嘛 九尾 尾兽玉 Naruto Shippuden Bijū Tailed Beasts Shukaku Matatabi Isobu Son Goku Kokuo Saiken Chomei Gyuki Kurama'
  },
  {
    id: 'gear-fourth', name: '四档 · 路飞', dark: true, background: '#151214',
    keywords: '海贼王 航海王 海賊王 路飞 魯夫 路飛 四檔 弹跳人 坦克人 蛇人 武装色 猿王枪 大蛇炮 黑曼巴 ルフィ ギア4 One Piece Monkey D. Luffy Gear 4 Fourth Boundman Tankman Snakeman'
  },
  {
    id: 'eight-gates', name: '八门遁甲 · 夜凯', dark: true, background: '#100e10',
    keywords: '火影忍者 八门凯 八門遁甲 迈特凯 邁特凱 迈特·凯 夜凱 死门 夕象 昼虎 朝孔雀 マイト・ガイ Naruto Might Guy Maito Gai Eight Gates Night Guy'
  },
  {
    id: 'moon-lions', name: '月下双狮', dark: true, background: '#101225',
    keywords: '月下雙獅 火影忍者 日向雏田 日向雛田 日向ヒナタ 白眼 柔步双狮拳 柔拳 八卦空掌 Naruto Hinata Hyuga Byakugan Twin Lion Fists'
  },
  {
    id: 'shisui', name: '瞬身止水', dark: true, background: '#071417',
    keywords: '火影忍者 宇智波止水 宇智波シスイ うちはシスイ 瞬身之术 万花筒写轮眼 萬花筒寫輪眼 别天神 別天神 南贺川 须佐能乎 Naruto Shisui Uchiha Kotoamatsukami Sharingan'
  },
  {
    id: 'shanks', name: '红发香克斯', dark: true, background: '#121011',
    keywords: '海贼王 航海王 海賊王 红发海贼团 紅髮傑克 紅髮香克斯 四皇 神避 霸王色霸气 格里芬 赤髪のシャンクス One Piece Red-Haired Shanks Kamusari Divine Departure Gryphon'
  }
] as const

export const builtinThemeName = (id: string): string | undefined => featuredThemes.find(theme => theme.id === id)?.name

export type ThemeFilter = 'all' | 'light' | 'dark'

export const themeLabel = (name: string): string => {
  if (name === 'light') return 'GitBook Teal'
  return builtinThemeName(name) ?? name.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}

export const isFeaturedTheme = (id: string | undefined): boolean => featuredThemes.some(theme => theme.id === id)

export const themeOptionLabel = (id: string | undefined, name: string, featuredLabel: string): string =>
  isFeaturedTheme(id) ? `${name} · ${featuredLabel}` : name

export const localThemeDisplayName = (name: string, sourceLabel: string): string => {
  const trimmed = name.trim()
  return featuredThemes.some(theme => theme.name === trimmed) ? `${trimmed} · ${sourceLabel}` : name
}

export const railscastsThemes: readonly string[] = Object.freeze([
  'dark',
  'material-dark',
  'dracula',
  'nord',
  'catppuccin-mocha',
  'gruvbox-dark',
  'tokyo-night',
  'tokyo-night-storm',
  'solarized-dark',
  'ayu-dark',
  'ayu-mirage',
  'everforest-dark',
  'rose-pine',
  'rose-pine-moon',
  'monokai-pro',
  'synthwave-84',
  'horizon-dark',
  'palenight',
  'oxocarbon-dark',
  'kanagawa',
  'nightfox',
  'cyberdream',
  ...featuredThemes.filter(theme => theme.dark).map(theme => theme.id)
])

export const oneDarkThemes: readonly string[] = Object.freeze(['one-dark'])

export const themeBaseId = (id: string): string => id.startsWith('local:') ? id.split(':')[1] || 'light' : id

export const isDarkThemeId = (theme: unknown): theme is string => {
  return (
    typeof theme === 'string' && (railscastsThemes.includes(themeBaseId(theme)) || oneDarkThemes.includes(themeBaseId(theme)))
  )
}

export const resolveMermaidTheme = (
  theme: unknown,
  lightTheme: string,
  darkTheme: string
): string => (isDarkThemeId(theme) ? darkTheme : lightTheme)

// Keep window backgrounds aligned with renderer theme variables to avoid startup flashes.
const themeBackgroundColors: ReadonlyMap<string, string> = new Map([
  ['ayu-dark', '#0a0e14'],
  ['ayu-light', '#fafafa'],
  ['ayu-mirage', '#1f2430'],
  ['catppuccin-latte', '#eff1f5'],
  ['catppuccin-mocha', '#1e1e2e'],
  ['cyberdream', '#16181a'],
  ['dark', '#282828'],
  ['dracula', '#282a36'],
  ['everforest-dark', '#2d353b'],
  ['everforest-light', '#fdf6e3'],
  ['graphite', '#f7f7f7'],
  ['gruvbox-dark', '#282828'],
  ['gruvbox-light', '#fbf1c7'],
  ['horizon-dark', '#1c1e26'],
  ['kanagawa', '#1f1f28'],
  ['material-dark', '#34393f'],
  ['monokai-pro', '#2d2a2e'],
  ['nightfox', '#192330'],
  ['nord', '#2e3440'],
  ['one-dark', '#282c34'],
  ['oxocarbon-dark', '#161616'],
  ['palenight', '#292d3e'],
  ['rose-pine', '#191724'],
  ['rose-pine-dawn', '#faf4ed'],
  ['rose-pine-moon', '#232136'],
  ['solarized-dark', '#002b36'],
  ['solarized-light', '#fdf6e3'],
  ['synthwave-84', '#262335'],
  ['tokyo-night', '#1a1b26'],
  ['tokyo-night-light', '#d5d6db'],
  ['tokyo-night-storm', '#24283b'],
  ['ulysses', '#f3f3f3'],
  ...featuredThemes.map(theme => [theme.id, theme.background] as const)
])

const DARK_FALLBACK_BACKGROUND = '#282828'
const LIGHT_FALLBACK_BACKGROUND = '#ffffff'

/**
 * Background colour to paint a freshly-created window before the renderer
 * loads, so the window matches the active theme instead of flashing white
 * (#3957). Falls back by dark/light classification for any theme without an
 * explicit colour (e.g. the default light theme or a future/custom theme).
 */
export const getThemeBackgroundColor = (theme: string | undefined): string => {
  const exact = typeof theme === 'string' ? themeBackgroundColors.get(themeBaseId(theme)) : undefined
  if (exact) return exact
  return isDarkThemeId(theme) ? DARK_FALLBACK_BACKGROUND : LIGHT_FALLBACK_BACKGROUND
}
