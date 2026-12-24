// 화면에 나오는 말. 보는 사람의 언어로 고르고, 빠진 말은 영어로 나온다.
// words: 차례로 나오는 부술 거리. '|' 와 빈칸은 벽돌로 쌓을 때 줄을 바꾸는 자리다.
export const text = heaven.text({
  en: { words: ['MON|DAY', 'HOME|WORK', 'ALA|RM', 'TAX|ES'], other: 'Smash something else', label: 'A word to smash', done: (w, n) => `${w}: gone in ${n}` },
  ko: { words: ['월요일', '야근', '알람', '숙제'], other: '다른 거 부수기', label: '부수고 싶은 말', done: (w, n) => `${w}, ${n}방 컷` },
  ja: { words: ['月曜日', '残業', '宿題', '締切'], other: 'ほかのものを壊す', label: '壊したい言葉', done: (w, n) => `${w}、${n}発で撃破` },
  'zh-Hans': { words: ['星期一', '加班', '作业', '开会'], other: '砸点别的', label: '想砸的词', done: (w, n) => `${w}，${n}下搞定` },
  'zh-Hant': { words: ['星期一', '加班', '作業', '開會'], other: '砸點別的', label: '想砸的字', done: (w, n) => `${w}，${n}下解決` },
  // 토요일까지 쉬는 아랍권은 한 주가 일요일에 시작하는 곳이 많다. 그래서 월요일 대신 일요일을 부순다.
  ar: { words: ['يوم الأحد', 'ضغط العمل', 'زحمة السير'], other: 'حطّم شيئًا آخر', label: 'كلمة تريد تحطيمها', done: (w, n) => `${w}: عدد الضربات ${n}` },
  es: { words: ['LU|NES', 'EXA|MEN', 'TRÁ|FICO', 'ALAR|MA'], other: 'Rompe otra cosa', label: 'Palabra para romper', done: (w, n) => `${w}: fuera en ${n}` },
  pt: { words: ['SE|GUN|DA', 'PRO|VA', 'BOL|ETO', 'ALAR|ME'], other: 'Detone outra coisa', label: 'Palavra para detonar', done: (w, n) => `${w}: já era em ${n}` },
  fr: { words: ['LUN|DI', 'RÉ|VEIL', 'IMP|ÔTS', 'RÉU|NION'], other: 'Casse autre chose', label: 'Mot à casser', done: (w, n) => `${w} : plié en ${n}` },
  de: { words: ['MON|TAG', 'ST|AU', 'STEU|ERN', 'WEC|KER'], other: 'Was anderes zerlegen', label: 'Wort zum Zerlegen', done: (w, n) => `${w}: platt nach ${n}` },
  it: { words: ['LUN|EDÌ', 'SVE|GLIA', 'TAS|SE', 'ESA|MI'], other: 'Spacca altro', label: 'Parola da spaccare', done: (w, n) => `${w}: fuori in ${n}` },
  vi: { words: ['THỨ HAI', 'KẸT XE', 'BÁO THỨC', 'BÀI TẬP'], other: 'Đập thứ khác', label: 'Từ muốn đập', done: (w, n) => `${w}: ${n} phát là xong` },
  th: { words: ['วัน|จันทร์', 'โอ|ที', 'การ|บ้าน', 'ประ|ชุม'], other: 'ทุบอย่างอื่น', label: 'คำที่อยากทุบ', done: (w, n) => `${w} ${n} ทีจบ` },
  id: { words: ['SE|NIN', 'LEM|BUR', 'MA|CET', 'UJI|AN'], other: 'Hancurkan yang lain', label: 'Kata yang mau dihancurkan', done: (w, n) => `${w}: beres dalam ${n}` },
  hi: { words: ['सोम|वार', 'होम|वर्क', 'मी|टिंग', 'अला|र्म'], other: 'कुछ और तोड़ो', label: 'तोड़ने वाला शब्द', done: (w, n) => `${w}: ${n} वार में ढेर` },
})
