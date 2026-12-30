// 피드와 올리기 화면에 나오는 말. 기본은 영어다.
// 고르는 순서: 사용자가 고른 말 → 기기의 언어 → 영어. 빠진 말은 영어로 나온다.
export const LANGS = {
  en: 'English', ko: '한국어', ja: '日本語', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文',
  es: 'Español', pt: 'Português', fr: 'Français', de: 'Deutsch', it: 'Italiano',
  vi: 'Tiếng Việt', th: 'ไทย', id: 'Bahasa Indonesia', hi: 'हिन्दी', ar: 'العربية',
}

const TEXT = {
  en: {
    brand: 'Mini App Heaven', about: 'Swipe up to heaven. A feed of mini apps you play the moment they land.',
    floor: 'Floor {n}', post: 'Post', nudge: 'Swipe up', like: 'Like', share: 'Share', language: 'Language', close: 'Close',
    house: 'Made in Heaven', mine: 'My app', counts: 'Plays {play} · Clicks {link}',
    create: 'Post your mini app', pick: 'Choose an HTML file', pickHint: 'One file is all it takes. Up to 5 MB',
    name: 'Name', nameHint: 'Mini app name', button: 'Button', buttonHint: 'Get my app', opens: 'Opens', publish: 'Post to Heaven', open: 'Open',
    privacy: 'Privacy Policy',
    remove: 'Delete', here: 'Added to the feed on this device only.',
    badType: 'Only HTML files can be posted.', badSize: 'Choose a file under 5 MB.', badLink: 'Check that link.',
  },
  ko: {
    brand: '미니 앱 천국', about: '올리면, 천국. 위로 넘기면 바로 플레이되는 미니앱 피드.',
    floor: '{n}층', post: '올리기', nudge: '위로 넘겨보세요', like: '좋아요', share: '공유', language: '언어', close: '닫기',
    house: '천국 직영', mine: '내 앱', counts: '플레이 {play} · 클릭 {link}',
    create: '내 미니앱 올리기', pick: 'HTML 파일 고르기', pickHint: '파일 하나면 됩니다. 최대 5MB',
    name: '이름', nameHint: '미니앱 이름', button: '버튼', buttonHint: '내 앱 받기', opens: '누르면 열릴 곳', publish: '천국에 올리기', open: '열어보기',
    privacy: '개인정보처리방침',
    remove: '삭제', here: '이 기기의 피드에만 추가돼요.',
    badType: 'HTML 파일만 올릴 수 있어요.', badSize: '5MB보다 작은 파일로 올려 주세요.', badLink: '링크 주소를 확인해 주세요.',
  },
  ja: {
    brand: 'ミニアプリ天国', about: '上にスワイプ、そこは天国。めくった瞬間に遊べるミニアプリのフィード。',
    floor: '{n}階', post: '投稿', nudge: '上にスワイプ', like: 'いいね', share: '共有', language: '言語', close: '閉じる',
    house: '天国直営', mine: 'マイアプリ', counts: 'プレイ {play} · クリック {link}',
    create: 'ミニアプリを投稿', pick: 'HTMLファイルを選ぶ', pickHint: 'ファイル1つでOK。最大5MB',
    name: '名前', nameHint: 'ミニアプリの名前', button: 'ボタン', buttonHint: 'アプリを入手', opens: 'リンク先', publish: '天国に投稿する', open: '開く',
    privacy: 'プライバシーポリシー',
    remove: '削除', here: 'この端末のフィードにだけ追加されます。',
    badType: '投稿できるのはHTMLファイルだけです。', badSize: '5MBより小さいファイルを選んでください。', badLink: 'リンク先のURLを確認してください。',
  },
  'zh-Hans': {
    brand: '小程序天堂', about: '往上滑，就到天堂。滑到就能玩的小程序信息流。',
    floor: '{n}层', post: '发布', nudge: '往上滑', like: '点赞', share: '分享', language: '语言', close: '关闭',
    house: '天堂出品', mine: '我的小程序', counts: '游玩 {play} · 点击 {link}',
    create: '发布我的小程序', pick: '选择 HTML 文件', pickHint: '一个文件就够了，最大 5MB',
    name: '名称', nameHint: '小程序名称', button: '按钮', buttonHint: '下载我的应用', opens: '点击后打开', publish: '发布到天堂', open: '打开',
    privacy: '隐私政策',
    remove: '删除', here: '只会添加到这台设备的信息流。',
    badType: '只能发布 HTML 文件。', badSize: '请选择小于 5MB 的文件。', badLink: '请检查链接地址。',
  },
  'zh-Hant': {
    brand: '小程式天堂', about: '往上滑，就到天堂。滑到就能玩的小程式動態。',
    floor: '{n}樓', post: '發布', nudge: '往上滑', like: '喜歡', share: '分享', language: '語言', close: '關閉',
    house: '天堂直營', mine: '我的小程式', counts: '遊玩 {play} · 點擊 {link}',
    create: '發布我的小程式', pick: '選擇 HTML 檔案', pickHint: '一個檔案就夠了，最大 5MB',
    name: '名稱', nameHint: '小程式名稱', button: '按鈕', buttonHint: '下載我的 App', opens: '點擊後開啟', publish: '發布到天堂', open: '開啟',
    privacy: '隱私權政策',
    remove: '刪除', here: '只會加到這台裝置的動態。',
    badType: '只能發布 HTML 檔案。', badSize: '請選擇小於 5MB 的檔案。', badLink: '請檢查連結網址。',
  },
  es: {
    brand: 'Mini App Heaven', about: 'Desliza hacia arriba y llega al cielo. Un feed de miniapps que se juegan al instante.',
    floor: 'Piso {n}', post: 'Publicar', nudge: 'Desliza hacia arriba', like: 'Me gusta', share: 'Compartir', language: 'Idioma', close: 'Cerrar',
    house: 'Hecho en el cielo', mine: 'Mi app', counts: 'Partidas {play} · Clics {link}',
    create: 'Publica tu miniapp', pick: 'Elige un archivo HTML', pickHint: 'Basta con un archivo. Máximo 5 MB',
    name: 'Nombre', nameHint: 'Nombre de la miniapp', button: 'Botón', buttonHint: 'Ver mi app', opens: 'Enlace', publish: 'Publicar en el cielo', open: 'Abrir',
    privacy: 'Política de privacidad',
    remove: 'Eliminar', here: 'Se añade solo al feed de este dispositivo.',
    badType: 'Solo se pueden publicar archivos HTML.', badSize: 'Elige un archivo de menos de 5 MB.', badLink: 'Revisa el enlace.',
  },
  pt: {
    brand: 'Mini App Heaven', about: 'Deslize para cima e chegue ao céu. Um feed de miniapps que você joga na hora.',
    floor: 'Andar {n}', post: 'Postar', nudge: 'Deslize para cima', like: 'Curtir', share: 'Compartilhar', language: 'Idioma', close: 'Fechar',
    house: 'Feito no céu', mine: 'Meu app', counts: 'Jogadas {play} · Cliques {link}',
    create: 'Poste seu miniapp', pick: 'Escolher arquivo HTML', pickHint: 'Basta um arquivo. Até 5 MB',
    name: 'Nome', nameHint: 'Nome do miniapp', button: 'Botão', buttonHint: 'Baixar app', opens: 'Link', publish: 'Postar no céu', open: 'Abrir',
    privacy: 'Política de privacidade',
    remove: 'Excluir', here: 'Entra só no feed deste aparelho.',
    badType: 'Só dá para postar arquivos HTML.', badSize: 'Escolha um arquivo com menos de 5 MB.', badLink: 'Confira o link.',
  },
  fr: {
    brand: 'Mini App Heaven', about: 'Glisse vers le haut, te voilà au paradis. Un fil de mini-apps jouables dès qu’elles apparaissent.',
    floor: 'Étage {n}', post: 'Publier', nudge: 'Glisse vers le haut', like: 'J’aime', share: 'Partager', language: 'Langue', close: 'Fermer',
    house: 'Fait au paradis', mine: 'Mon appli', counts: 'Parties {play} · Clics {link}',
    create: 'Publie ta mini-app', pick: 'Choisir un fichier HTML', pickHint: 'Un seul fichier suffit. 5 Mo maximum',
    name: 'Nom', nameHint: 'Nom de la mini-app', button: 'Bouton', buttonHint: 'Mon appli', opens: 'Lien', publish: 'Publier au paradis', open: 'Ouvrir',
    privacy: 'Politique de confidentialité',
    remove: 'Supprimer', here: 'Ajoutée au fil de cet appareil uniquement.',
    badType: 'Seuls les fichiers HTML sont acceptés.', badSize: 'Choisis un fichier de moins de 5 Mo.', badLink: 'Vérifie le lien.',
  },
  de: {
    brand: 'Mini App Heaven', about: 'Nach oben wischen, ab in den Himmel. Ein Feed voller Mini-Apps, die du sofort spielst.',
    floor: 'Etage {n}', post: 'Posten', nudge: 'Nach oben wischen', like: 'Gefällt mir', share: 'Teilen', language: 'Sprache', close: 'Schließen',
    house: 'Aus dem Himmel', mine: 'Meine App', counts: 'Gespielt {play} · Klicks {link}',
    create: 'Deine Mini-App posten', pick: 'HTML-Datei auswählen', pickHint: 'Eine Datei reicht. Höchstens 5 MB',
    name: 'Name', nameHint: 'Name der Mini-App', button: 'Button', buttonHint: 'Zur App', opens: 'Link', publish: 'Ab in den Himmel', open: 'Öffnen',
    privacy: 'Datenschutzerklärung',
    remove: 'Löschen', here: 'Erscheint nur im Feed auf diesem Gerät.',
    badType: 'Nur HTML-Dateien sind möglich.', badSize: 'Wähle eine Datei unter 5 MB.', badLink: 'Prüfe den Link.',
  },
  it: {
    brand: 'Mini App Heaven', about: 'Scorri verso l’alto e sei in paradiso. Un feed di mini app da giocare all’istante.',
    floor: 'Piano {n}', post: 'Pubblica', nudge: 'Scorri verso l’alto', like: 'Mi piace', share: 'Condividi', language: 'Lingua', close: 'Chiudi',
    house: 'Fatto in paradiso', mine: 'La mia app', counts: 'Partite {play} · Clic {link}',
    create: 'Pubblica la tua mini app', pick: 'Scegli un file HTML', pickHint: 'Basta un solo file. Massimo 5 MB',
    name: 'Nome', nameHint: 'Nome della mini app', button: 'Pulsante', buttonHint: 'Vai all’app', opens: 'Link', publish: 'Pubblica in paradiso', open: 'Apri',
    privacy: 'Informativa sulla privacy',
    remove: 'Elimina', here: 'Viene aggiunta solo al feed di questo dispositivo.',
    badType: 'Puoi pubblicare solo file HTML.', badSize: 'Scegli un file sotto i 5 MB.', badLink: 'Controlla il link.',
  },
  vi: {
    brand: 'Mini App Heaven', about: 'Vuốt lên là tới thiên đường. Dòng mini app chơi được ngay khi vừa lướt tới.',
    floor: 'Tầng {n}', post: 'Đăng', nudge: 'Vuốt lên', like: 'Thích', share: 'Chia sẻ', language: 'Ngôn ngữ', close: 'Đóng',
    house: 'Nhà trời làm', mine: 'App của tôi', counts: 'Lượt chơi {play} · Lượt nhấn {link}',
    create: 'Đăng mini app của bạn', pick: 'Chọn tệp HTML', pickHint: 'Chỉ cần một tệp. Tối đa 5 MB',
    name: 'Tên', nameHint: 'Tên mini app', button: 'Nút', buttonHint: 'Tải app', opens: 'Liên kết', publish: 'Đăng lên thiên đường', open: 'Mở',
    privacy: 'Chính sách quyền riêng tư',
    remove: 'Xóa', here: 'Chỉ thêm vào bảng tin trên thiết bị này.',
    badType: 'Chỉ đăng được tệp HTML.', badSize: 'Hãy chọn tệp dưới 5 MB.', badLink: 'Hãy kiểm tra lại liên kết.',
  },
  th: {
    brand: 'Mini App Heaven', about: 'ปัดขึ้นไปสวรรค์ ฟีดมินิแอปที่เล่นได้ทันทีที่ปัดเจอ',
    floor: 'ชั้น {n}', post: 'โพสต์', nudge: 'ปัดขึ้นเลย', like: 'ถูกใจ', share: 'แชร์', language: 'ภาษา', close: 'ปิด',
    house: 'สวรรค์ทำเอง', mine: 'แอปของฉัน', counts: 'เล่น {play} · คลิก {link}',
    create: 'โพสต์มินิแอปของคุณ', pick: 'เลือกไฟล์ HTML', pickHint: 'แค่ไฟล์เดียวก็พอ ไม่เกิน 5 MB',
    name: 'ชื่อ', nameHint: 'ชื่อมินิแอป', button: 'ปุ่ม', buttonHint: 'โหลดแอป', opens: 'ลิงก์', publish: 'โพสต์บนสวรรค์', open: 'เปิด',
    privacy: 'นโยบายความเป็นส่วนตัว',
    remove: 'ลบ', here: 'เพิ่มในฟีดของเครื่องนี้เท่านั้น',
    badType: 'โพสต์ได้เฉพาะไฟล์ HTML', badSize: 'เลือกไฟล์ที่เล็กกว่า 5 MB', badLink: 'ตรวจสอบลิงก์อีกครั้ง',
  },
  id: {
    brand: 'Mini App Heaven', about: 'Geser ke atas, sampai ke surga. Feed mini app yang langsung bisa dimainkan.',
    floor: 'Lantai {n}', post: 'Unggah', nudge: 'Geser ke atas', like: 'Suka', share: 'Bagikan', language: 'Bahasa', close: 'Tutup',
    house: 'Buatan Surga', mine: 'App-ku', counts: 'Dimainkan {play} · Diklik {link}',
    create: 'Unggah mini app-mu', pick: 'Pilih file HTML', pickHint: 'Cukup satu file. Maksimal 5 MB',
    name: 'Nama', nameHint: 'Nama mini app', button: 'Tombol', buttonHint: 'Unduh app', opens: 'Tautan', publish: 'Unggah ke Surga', open: 'Buka',
    privacy: 'Kebijakan Privasi',
    remove: 'Hapus', here: 'Hanya masuk ke feed di perangkat ini.',
    badType: 'Hanya file HTML yang bisa diunggah.', badSize: 'Pilih file di bawah 5 MB.', badLink: 'Periksa lagi tautannya.',
  },
  hi: {
    brand: 'Mini App Heaven', about: 'ऊपर स्वाइप करें और स्वर्ग पहुँचें। ऐसे मिनी ऐप जिन्हें सामने आते ही खेल सकते हैं।',
    floor: 'मंज़िल {n}', post: 'पोस्ट', nudge: 'ऊपर स्वाइप करें', like: 'पसंद करें', share: 'शेयर करें', language: 'भाषा', close: 'बंद करें',
    house: 'स्वर्ग में बना', mine: 'मेरा ऐप', counts: 'खेला गया {play} · क्लिक {link}',
    create: 'अपना मिनी ऐप पोस्ट करें', pick: 'HTML फ़ाइल चुनें', pickHint: 'बस एक फ़ाइल काफ़ी है। अधिकतम 5 MB',
    name: 'नाम', nameHint: 'मिनी ऐप का नाम', button: 'बटन', buttonHint: 'मेरा ऐप पाएँ', opens: 'लिंक', publish: 'स्वर्ग में पोस्ट करें', open: 'खोलें',
    privacy: 'निजता नीति',
    remove: 'हटाएँ', here: 'सिर्फ़ इसी डिवाइस की फ़ीड में जुड़ेगा।',
    badType: 'सिर्फ़ HTML फ़ाइल पोस्ट हो सकती है।', badSize: '5 MB से छोटी फ़ाइल चुनें।', badLink: 'लिंक दोबारा जाँचें।',
  },
  ar: { // heaven 은 종교적인 낙원(الجنة) 대신 하늘(السماء)로 옮긴다
    brand: 'Mini App Heaven', about: 'مرّر لأعلى لتصل إلى السماء. تطبيقات مصغّرة تلعبها فور ظهورها.',
    floor: 'الطابق {n}', post: 'نشر', nudge: 'مرّر لأعلى', like: 'إعجاب', share: 'مشاركة', language: 'اللغة', close: 'إغلاق',
    house: 'صُنع في السماء', mine: 'تطبيقي', counts: 'مرات اللعب {play} · النقرات {link}',
    create: 'انشر تطبيقك المصغّر', pick: 'اختر ملف HTML', pickHint: 'ملف واحد يكفي. بحد أقصى 5 ميغابايت',
    name: 'الاسم', nameHint: 'اسم التطبيق المصغّر', button: 'الزر', buttonHint: 'حمّل تطبيقي', opens: 'الرابط', publish: 'أرسله إلى السماء', open: 'افتح',
    privacy: 'سياسة الخصوصية',
    remove: 'حذف', here: 'يُضاف إلى الخلاصة على هذا الجهاز فقط.',
    badType: 'يمكن نشر ملفات HTML فقط.', badSize: 'اختر ملفًا أصغر من 5 ميغابايت.', badLink: 'تحقّق من الرابط.',
  },
}

const tidy = (tag) => /^zh/i.test(tag) ? (/hant|tw|hk|mo/i.test(tag) ? 'zh-Hant' : 'zh-Hans') : tag.split('-')[0].toLowerCase()

export let lang = 'en'

export const setLang = (next) => {
  lang = next
  const root = document.documentElement
  root.lang = lang
  root.dir = lang === 'ar' ? 'rtl' : 'ltr'
  document.title = t('brand')
  document.querySelector('meta[name=description]').content = t('about')
  // 중국어 한자와 베트남어 글자는 따로 있는 글꼴로 덮는다
  document.getElementById('font')?.remove()
  if (/^(zh|vi)/.test(lang)) {
    document.head.append(Object.assign(document.createElement('link'), { id: 'font', rel: 'stylesheet', href: `vendor/fonts.${lang.slice(0, 2)}.css` }))
  }
}

export const t = (key, values = {}) => (TEXT[lang][key] ?? TEXT.en[key]).replace(/\{(\w+)\}/g, (_, k) => values[k])

/** 앱 정보에 적힌 말. 글자 그대로이거나, 언어별로 적은 묶음이다. */
export const local = (value) => typeof value === 'object' && value ? value[lang] ?? value.en : value

setLang([localStorage.getItem('lang'), ...navigator.languages.map(tidy)].find((l) => TEXT[l]) ?? 'en')
