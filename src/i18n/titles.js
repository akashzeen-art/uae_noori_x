// Arabic show titles, keyed by the English title in upper case without the episode suffix.
const AR_TITLES = {
  'ADVENTURE BEYOND BORDERS': 'مغامرة عبر الحدود',
  'ADVENTURE KE RAAZ': 'أسرار المغامرة',
  'BLACK DIARY SECRETS': 'أسرار المفكرة السوداء',
  'BLACK HORIZON': 'الأفق الأسود',
  'BLACK SIGNAL': 'الإشارة السوداء',
  'BLACKMAIL JUNCTION': 'مفترق الابتزاز',
  'CHASE TO DANGER': 'مطاردة الخطر',
  'CODE RED': 'الرمز الأحمر',
  'CODE RED MAFIA': 'مافيا الرمز الأحمر',
  'CRIME SYNDICATE': 'عصابة الجريمة',
  'DANGEROUS ALLIANCE': 'تحالف خطير',
  'DANGEROUS DESTINATION': 'وجهة خطرة',
  'DANGEROUS MINDS': 'عقول خطرة',
  'DANGEROUS TERRITORY': 'منطقة خطرة',
  'DARK CITY FILES': 'ملفات المدينة المظلمة',
  'DARK EMPIRE': 'الإمبراطورية المظلمة',
  'DARK EVEDENCE': 'دليل مظلم',
  'DEAD END MISSON': 'مهمة طريق مسدود',
  'ESCAPE BEYOND FEAR': 'هروب أبعد من الخوف',
  'ESCAPE FROM NOWHERE': 'هروب من اللامكان',
  'ESCAPE PLAN 302': 'خطة الهروب 302',
  'ESCAPE ROUT 21': 'مسار الهروب 21',
  'FATAL CONNECTIONS': 'روابط قاتلة',
  'FINAL COUNTDOWN': 'العد التنازلي الأخير',
  'FINAL STRIKE': 'الضربة الأخيرة',
  'FINAL WITNESS': 'الشاهد الأخير',
  'HER STORY': 'قصتها',
  'HIDDEN FEAR': 'خوف خفي',
  'KILL-HER-GOATS': 'اقتلها – الماعز',
  'KILLER INSTINCT': 'غريزة القاتل',
  'KILLER WALI RAAT': 'ليلة القاتل',
  'LAST MISSION ALIVE': 'المهمة الأخيرة على قيد الحياة',
  'MIDNIGHT CASE': 'قضية منتصف الليل',
  'MIDNIGHT ESCAPE': 'هروب منتصف الليل',
  'MISSSION DARKNIGHT': 'مهمة الليلة المظلمة',
  'MUCK ENGLISH WITH SU': 'إنجليزية مشوشة مع سو',
  'MYSTERY JUNCTION': 'مفترق الغموض',
  'OPERATION NIGHTFALL': 'عملية سقوط الليل',
  'RAAZ BEYOND FEAR': 'سر أبعد من الخوف',
  'RAAZ, REVENGE & MAFIA': 'سر، انتقام ومافيا',
  'ROGUE NATION': 'أمة مارقة',
  'SCILENT CHASE': 'مطاردة صامتة',
  'SILENT CHASE': 'مطاردة صامتة',
  'SCILENT TRIGGER': 'زناد صامت',
  'SILENT TRIGGER': 'زناد صامت',
  'SECRET NIGHTS': 'ليالٍ سرية',
  'SECRET ROUTE': 'المسار السري',
  'THE SECRET ROUT': 'المسار السري',
  'THE SECRET ROUTE': 'المسار السري',
  'SHADOW FORCE': 'قوة الظل',
  'SHADOW HUNT': 'صيد الظل',
  'SHADOW PROTOCOL': 'بروتوكول الظل',
  'SILENT WITNESS': 'شاهد صامت',
  'STREAM WITHOUT LIMITS': 'شاهد بلا حدود',
  'THE CRIME CIRCLE': 'دائرة الجريمة',
  'THE DARK NETWORK': 'الشبكة المظلمة',
  'THE DIARY SECRETS': 'أسرار المفكرة',
  'THE FINAL DHOKHA': 'الخداع الأخير',
  'THE FINAL SECRET': 'السر الأخير',
  'THE FITNESS TRAP': 'فخ اللياقة',
  'THE FORBIDDEN FILES': 'الملفات المحظورة',
  'THE HIDDEN ENEMY': 'العدو الخفي',
  'THE HIDDEN TRUTH': 'الحقيقة الخفية',
  'THE LAST CHANCE': 'الفرصة الأخيرة',
  'THE LAST TRUTH': 'الحقيقة الأخيرة',
  'THE MISSING LINK': 'الحلقة المفقودة',
  'THE MISSING WITNESS': 'الشاهد المفقود',
  'THE SECRET MISSION': 'المهمة السرية',
  'THE SECRET ORDER': 'الأمر السري',
  'THE SECRET SYNDICATE': 'النقابة السرية',
  'THE SHADOW GAME': 'لعبة الظل',
  'THE SILENT HUNT': 'الصيد الصامت',
  'THE UNKNOWN TARGET': 'الهدف المجهول',
  'THE UNOFFICIAL NETWORK': 'الشبكة غير الرسمية',
  'THE WANTED TARGET': 'الهدف المطلوب',
  'UNDERGROUND WARRIORS': 'محاربو تحت الأرض',
  'UNKNOWN ENEMY': 'عدو مجهول',
  'WANTED & UNDERGROUND': 'مطلوبون وتحت الأرض',
  'WANTED BY DARKNESS': 'مطلوب من الظلام',
  'WANTED FOR REVENGE': 'مطلوب للانتقام',
};

const EPISODE_RE = /\s*\bE(?:P|p)\.?\s*(\d+)\s*$/i;

const EPISODE_WORD = { ar: 'الحلقة', tw: 'Ɔfa' };

/** Returns the show title in the given language, keeping the episode number. */
export function localizeTitle(title, lang) {
  const source = String(title || '');
  if ((lang !== 'ar' && lang !== 'tw') || !source) return source;

  const ep = source.match(EPISODE_RE);
  const base = source.replace(EPISODE_RE, '').replace(/\s+/g, ' ').trim();
  const key = base.toUpperCase();

  let localized;
  if (lang === 'ar') localized = AR_TITLES[key];
  else localized = null; // Twi map removed from UAE build; fall through

  if (!localized) return source;

  const epWord = EPISODE_WORD[lang] || 'EP';
  const full = ep ? `${localized} – ${epWord} ${ep[1]}` : localized;
  const allCaps = base === base.toUpperCase();
  return allCaps && lang !== 'ar' ? full.toUpperCase() : full;
}
