// 화면에 나오는 말. 보는 사람의 언어로 고르고, 빠진 말은 영어로 나온다.
export const text = heaven.text({
  en: { snap: (n) => `Snap! ×${n}`, fell: (n) => `Fell from floor ${n}`, goal: 'Welcome to Heaven!' },
  ko: { snap: (n) => `딱! ×${n}`, fell: (n) => `${n}층에서 추락`, goal: '천국 도착!' },
  ja: { snap: (n) => `ぴったり! ×${n}`, fell: (n) => `${n}階から落下`, goal: '天国に到着!' },
  'zh-Hans': { snap: (n) => `正好！×${n}`, fell: (n) => `从${n}层掉下来了`, goal: '到天堂啦！' },
  'zh-Hant': { snap: (n) => `剛剛好！×${n}`, fell: (n) => `從${n}樓掉下來了`, goal: '到天堂了！' },
  es: { snap: (n) => `¡Justo! ×${n}`, fell: (n) => `Caíste del piso ${n}`, goal: '¡Llegaste al cielo!' },
  pt: { snap: (n) => `Encaixou! ×${n}`, fell: (n) => `Caiu do ${n}º andar`, goal: 'Chegou ao céu!' },
  fr: { snap: (n) => `Pile ! ×${n}`, fell: (n) => `Chute de l’étage ${n}`, goal: 'Bienvenue au paradis !' },
  de: { snap: (n) => `Sitzt! ×${n}`, fell: (n) => `Sturz aus Etage ${n}`, goal: 'Im Himmel angekommen!' },
  it: { snap: (n) => `Preciso! ×${n}`, fell: (n) => `Caduta dal piano ${n}`, goal: 'Sei in paradiso!' },
  vi: { snap: (n) => `Khít! ×${n}`, fell: (n) => `Rơi từ tầng ${n}`, goal: 'Tới thiên đường rồi!' },
  th: { snap: (n) => `เป๊ะ! ×${n}`, fell: (n) => `ตกจากชั้น ${n}`, goal: 'ถึงสวรรค์แล้ว!' },
  id: { snap: (n) => `Pas! ×${n}`, fell: (n) => `Jatuh dari lantai ${n}`, goal: 'Sampai di surga!' },
  hi: { snap: (n) => `फ़िट! ×${n}`, fell: (n) => `मंज़िल ${n} से गिरे`, goal: 'स्वर्ग पहुँच गए!' },
  ar: { snap: (n) => `تمام! ×${n}`, fell: (n) => `سقطت من الطابق ${n}`, goal: 'وصلت إلى السماء!' },
})
