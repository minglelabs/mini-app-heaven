const svg = (body, box = 24) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${body}</svg>`
const line = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"'

export const icon = {
  heart: svg(`<path ${line} d="M12 20.2S3.6 15.4 3.6 9.3A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.4 2.9c0 6.1-8.4 10.9-8.4 10.9Z"/>`),
  share: svg(`<path ${line} d="M12 15V3.8M7.6 8 12 3.6 16.4 8M5 13.5v4.7A2.3 2.3 0 0 0 7.3 20.500h9.4a2.300 2.300 0 0 0 2.300-2.300v-4.700"/>`),
  trash: svg(`<path ${line} d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10.300 11v4.800M13.700 11v4.800"/>`),
  arrow: svg(`<path ${line} d="M7 17 17 7M8.500 7H17v8.500"/>`),
  plus: svg(`<path ${line} stroke-width="3" d="M12 5v14M5 12h14"/>`),
  globe: svg(`<path ${line} stroke-width="2.2" d="M12 3.400a8.600 8.600 0 1 0 0 17.200 8.600 8.600 0 0 0 0-17.200ZM3.800 12h16.400M12 3.400c-5 5-5 12.200 0 17.200 5-5 5-12.200 0-17.200Z"/>`),
  close: svg(`<path ${line} d="M6 6l12 12M18 6 6 18"/>`),
  file: svg(`<path ${line} d="M13.500 3.500H7A2 2 0 0 0 5 5.500v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9zM13.500 3.500V9H19M9.500 13.200 8 14.900l1.500 1.700M14.500 13.200l1.500 1.700-1.500 1.700"/>`),
  // 재생 버튼을 위로 세운 모양 + 천사 고리. 올리면 플레이, 올리면 천국.
  logo: svg(`<ellipse cx="24" cy="9" rx="11" ry="3.700" fill="none" stroke="#ffc928" stroke-width="3.200"/>
    <path fill="currentColor" d="M20.300 18.700a4.400 4.400 0 0 1 7.400 0l11.500 18.200A4.400 4.400 0 0 1 35.500 43.600h-23a4.400 4.400 0 0 1-3.700-6.700z"/>`, 48),
}
