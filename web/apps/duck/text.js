// 화면에 나오는 말. 보는 사람의 언어로 고르고, 빠진 말은 영어로 나온다.
// ducks: 숫자 옆에 붙는 말. 한 마리일 때와 여러 마리일 때가 다른 언어가 있다.
export const text = heaven.text({
  en: { ducks: (n) => (n === 1 ? 'duck' : 'ducks'), boost: 'Whoosh!', hit: 'Ouch!', family: (n) => `Duck family of ${n}` },
  ko: { ducks: () => '마리', boost: '슝!', hit: '아야!', family: (n) => `오리 가족 ${n}마리` },
  ja: { ducks: () => '羽', boost: 'ビューン!', hit: 'いたっ!', family: (n) => `アヒル一家 ${n}羽` },
  'zh-Hans': { ducks: () => '只', boost: '嗖！', hit: '哎哟！', family: (n) => `鸭子一家 ${n} 只` },
  'zh-Hant': { ducks: () => '隻', boost: '咻！', hit: '哎唷！', family: (n) => `鴨子一家 ${n} 隻` },
  es: { ducks: (n) => (n === 1 ? 'pato' : 'patos'), boost: '¡Fiuuu!', hit: '¡Ay!', family: (n) => `Familia pato: ${n}` },
  pt: { ducks: (n) => (n === 1 ? 'pato' : 'patos'), boost: 'Vuush!', hit: 'Ai!', family: (n) => `Família pato: ${n}` },
  fr: { ducks: (n) => (n < 2 ? 'canard' : 'canards'), boost: 'Zouuu !', hit: 'Aïe !', family: (n) => `Famille canard : ${n}` },
  de: { ducks: (n) => (n === 1 ? 'Ente' : 'Enten'), boost: 'Wusch!', hit: 'Autsch!', family: (n) => `Entenfamilie: ${n}` },
  it: { ducks: (n) => (n === 1 ? 'papera' : 'papere'), boost: 'Fiuuu!', hit: 'Ahi!', family: (n) => `Famiglia papera: ${n}` },
  vi: { ducks: () => 'con', boost: 'Vèo!', hit: 'Ui da!', family: (n) => `Gia đình vịt ${n} con` },
  th: { ducks: () => 'ตัว', boost: 'ฟิ้ว!', hit: 'โอ๊ย!', family: (n) => `ครอบครัวเป็ด ${n} ตัว` },
  id: { ducks: () => 'ekor', boost: 'Wuss!', hit: 'Aduh!', family: (n) => `Keluarga bebek: ${n} ekor` },
  hi: { ducks: (n) => (n === 1 ? 'बत्तख' : 'बत्तखें'), boost: 'वूश!', hit: 'उई!', family: (n) => `बत्तख परिवार: ${n}` },
  ar: { ducks: (n) => (n > 2 && n < 11 ? 'بطات' : 'بطة'), boost: 'وووش!', hit: 'آخ!', family: (n) => `عائلة البط: ${n}` },
})
