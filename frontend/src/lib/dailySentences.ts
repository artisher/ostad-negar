/**
 * The "sentence of the day" on the dashboard: proverbs and well-known old
 * sayings about learning, patience and effort, in each language a teacher can
 * teach. `fa` and `en` give the meaning; `by` is the author when there is one.
 * Add more lines to any list and the rotation picks them up by itself.
 */
export type DailySentence = { text: string; by?: string; fa?: string; en?: string };

export const DAILY_SENTENCES: Record<string, DailySentence[]> = {
    English: [
        { text: "Practice makes perfect.", fa: "کار نیکو کردن از پر کردن است." },
        { text: "Where there's a will, there's a way.", fa: "خواستن توانستن است." },
        { text: "Rome wasn't built in a day.", fa: "رم یک‌روزه ساخته نشد؛ کارهای بزرگ زمان می‌برند." },
        {
            text: "Live as if you were to die tomorrow. Learn as if you were to live forever.",
            by: "Mahatma Gandhi",
            fa: "طوری زندگی کن که گویی فردا می‌میری؛ طوری بیاموز که گویی تا ابد زنده‌ای.",
        },
        {
            text: "Education is not the filling of a pail, but the lighting of a fire.",
            by: "W. B. Yeats",
            fa: "آموزش پر کردن سطل نیست، روشن کردن آتش است.",
        },
        { text: "Little by little, one travels far.", fa: "اندک‌اندک می‌شود راهی دور رفت." },
        {
            text: "Tell me and I forget. Teach me and I remember. Involve me and I learn.",
            by: "Benjamin Franklin",
            fa: "بگو، فراموش می‌کنم؛ یادم بده، به خاطر می‌سپارم؛ درگیرم کن، یاد می‌گیرم.",
        },
        { text: "Knowledge is power.", by: "Francis Bacon", fa: "دانایی توانایی است." },
        { text: "The early bird catches the worm.", fa: "سحرخیز باش تا کامروا باشی." },
        { text: "Every expert was once a beginner.", fa: "هر استادی روزی تازه‌کار بوده است." },
        {
            text: "A journey of a thousand miles begins with a single step.",
            by: "Lao Tzu",
            fa: "سفر هزار فرسنگی با یک گام آغاز می‌شود.",
        },
        { text: "Actions speak louder than words.", fa: "دو صد گفته چون نیم کردار نیست." },
        { text: "Better late than never.", fa: "دیر رسیدن بهتر از هرگز نرسیدن است." },
        { text: "Fortune favours the bold.", fa: "بخت یارِ دلیران است." },
        { text: "Learning never exhausts the mind.", by: "Leonardo da Vinci", fa: "یادگیری هرگز ذهن را خسته نمی‌کند." },
        { text: "Slow and steady wins the race.", fa: "رهرو آن است که آهسته و پیوسته رود." },
    ],
    German: [
        { text: "Übung macht den Meister.", fa: "تمرین، استاد می‌سازد.", en: "Practice makes the master." },
        { text: "Aller Anfang ist schwer.", fa: "هر شروعی سخت است.", en: "Every beginning is hard." },
        { text: "Wer rastet, der rostet.", fa: "هر که از حرکت بایستد، زنگ می‌زند.", en: "Whoever rests, rusts." },
        { text: "Ende gut, alles gut.", fa: "پایانِ خوش، همه‌چیز خوش.", en: "All's well that ends well." },
        {
            text: "Morgenstund hat Gold im Mund.",
            fa: "سحرخیز باش تا کامروا باشی.",
            en: "The morning hour has gold in its mouth.",
        },
        {
            text: "Es ist noch kein Meister vom Himmel gefallen.",
            fa: "هیچ استادی از آسمان نیفتاده است.",
            en: "No master ever fell from the sky.",
        },
        {
            text: "Was du heute kannst besorgen, das verschiebe nicht auf morgen.",
            fa: "کار امروز را به فردا میفکن.",
            en: "Don't put off until tomorrow what you can do today.",
        },
        { text: "Wo ein Wille ist, ist auch ein Weg.", fa: "خواستن توانستن است.", en: "Where there's a will, there's a way." },
        {
            text: "Steter Tropfen höhlt den Stein.",
            fa: "قطرهٔ پیوسته سنگ را سوراخ می‌کند.",
            en: "Constant dripping wears away the stone.",
        },
        { text: "Man lernt nie aus.", fa: "آدم هیچ‌وقت از یادگرفتن فارغ نمی‌شود.", en: "You never stop learning." },
        {
            text: "Wer A sagt, muss auch B sagen.",
            fa: "کاری را که شروع کردی، تا آخر ببر.",
            en: "Whoever says A must also say B.",
        },
        { text: "Kleinvieh macht auch Mist.", fa: "اندک‌اندک، بسیار شود.", en: "Small things add up." },
        {
            text: "Es ist nicht genug, zu wissen, man muss auch anwenden.",
            by: "Johann Wolfgang von Goethe",
            fa: "دانستن کافی نیست، باید آن را به کار هم بست.",
            en: "Knowing is not enough; we must also apply.",
        },
        { text: "Geduld bringt Rosen.", fa: "صبر، گل به بار می‌آورد.", en: "Patience brings roses." },
        { text: "Wissen ist Macht.", fa: "دانایی توانایی است.", en: "Knowledge is power." },
    ],
    French: [
        {
            text: "Petit à petit, l'oiseau fait son nid.",
            fa: "پرنده کم‌کم لانه‌اش را می‌سازد.",
            en: "Little by little, the bird builds its nest.",
        },
        { text: "Vouloir, c'est pouvoir.", fa: "خواستن توانستن است.", en: "To want is to be able." },
        {
            text: "C'est en forgeant qu'on devient forgeron.",
            fa: "با آهنگری کردن است که آهنگر می‌شوی.",
            en: "It is by forging that one becomes a blacksmith.",
        },
        { text: "Qui ne risque rien n'a rien.", fa: "کسی که خطر نکند، چیزی به دست نمی‌آورد.", en: "Nothing ventured, nothing gained." },
        { text: "Rome ne s'est pas faite en un jour.", fa: "رم یک‌روزه ساخته نشد.", en: "Rome wasn't built in a day." },
        {
            text: "Il n'est jamais trop tard pour apprendre.",
            fa: "برای یادگرفتن هیچ‌وقت دیر نیست.",
            en: "It is never too late to learn.",
        },
        { text: "Qui va lentement va sûrement.", fa: "آهسته و پیوسته رفتن، رسیدن است.", en: "Slow and steady goes surely." },
        { text: "Après la pluie, le beau temps.", fa: "پس از باران، هوای خوش.", en: "After the rain, fine weather." },
        {
            text: "L'appétit vient en mangeant.",
            fa: "اشتها با خوردن می‌آید؛ شوق هم با شروع کردن.",
            en: "Appetite comes with eating.",
        },
        { text: "Mieux vaut tard que jamais.", fa: "دیر رسیدن بهتر از هرگز.", en: "Better late than never." },
        {
            text: "La patience est amère, mais son fruit est doux.",
            by: "Jean-Jacques Rousseau",
            fa: "صبر تلخ است، اما میوه‌اش شیرین.",
            en: "Patience is bitter, but its fruit is sweet.",
        },
        {
            text: "À cœur vaillant rien d'impossible.",
            by: "Jacques Cœur",
            fa: "برای دلِ دلیر هیچ‌چیز ناممکن نیست.",
            en: "To a valiant heart, nothing is impossible.",
        },
        {
            text: "Il faut cultiver notre jardin.",
            by: "Voltaire",
            fa: "باید باغچهٔ خودمان را آباد کنیم.",
            en: "We must cultivate our garden.",
        },
        { text: "Impossible n'est pas français.", by: "Napoléon", fa: "«ناممکن» فرانسوی نیست.", en: "Impossible is not French." },
        { text: "Paris ne s'est pas fait en un jour.", fa: "پاریس یک‌روزه ساخته نشد.", en: "Paris wasn't built in a day." },
    ],
    Spanish: [
        { text: "Querer es poder.", fa: "خواستن توانستن است.", en: "To want is to be able." },
        { text: "Poco a poco se va lejos.", fa: "کم‌کم می‌شود راهی دور رفت.", en: "Little by little, one goes far." },
        {
            text: "No hay mal que por bien no venga.",
            fa: "عدو شود سبب خیر اگر خدا خواهد.",
            en: "Every cloud has a silver lining.",
        },
        { text: "Más vale tarde que nunca.", fa: "دیر رسیدن بهتر از هرگز.", en: "Better late than never." },
        {
            text: "Caminante, no hay camino, se hace camino al andar.",
            by: "Antonio Machado",
            fa: "ای رهرو، راهی نیست؛ راه را با رفتن می‌سازی.",
            en: "Traveller, there is no road; the road is made by walking.",
        },
        { text: "A quien madruga, Dios le ayuda.", fa: "سحرخیز باش تا کامروا باشی.", en: "God helps those who rise early." },
        { text: "La práctica hace al maestro.", fa: "تمرین، استاد می‌سازد.", en: "Practice makes the master." },
        { text: "Sin prisa, pero sin pausa.", fa: "بی‌عجله، اما بی‌توقف.", en: "Without haste, but without pause." },
        { text: "El saber no ocupa lugar.", fa: "دانستن جا نمی‌گیرد.", en: "Knowledge takes up no space." },
        { text: "Haz el bien y no mires a quién.", fa: "تو نیکی می‌کن و در دجله انداز.", en: "Do good, no matter to whom." },
        {
            text: "Donde una puerta se cierra, otra se abre.",
            by: "Miguel de Cervantes",
            fa: "هر جا دری بسته شود، دری دیگر باز می‌شود.",
            en: "Where one door closes, another opens.",
        },
        {
            text: "El que lee mucho y anda mucho, ve mucho y sabe mucho.",
            by: "Miguel de Cervantes",
            fa: "کسی که زیاد بخواند و زیاد سفر کند، زیاد می‌بیند و زیاد می‌داند.",
            en: "Whoever reads much and walks much, sees much and knows much.",
        },
        { text: "Al mal tiempo, buena cara.", fa: "در روزهای سخت، روی خوش نشان بده.", en: "Put on a brave face in bad times." },
        { text: "Paso a paso se hace el camino.", fa: "قدم‌به‌قدم، راه ساخته می‌شود.", en: "Step by step, the road is made." },
    ],
    Italian: [
        {
            text: "Chi va piano va sano e va lontano.",
            fa: "آهسته برو تا سالم و دور بروی.",
            en: "Who goes slowly goes safely and far.",
        },
        { text: "Volere è potere.", fa: "خواستن توانستن است.", en: "To want is to be able." },
        { text: "Sbagliando s'impara.", fa: "با اشتباه کردن یاد می‌گیریم.", en: "We learn by making mistakes." },
        { text: "Roma non fu fatta in un giorno.", fa: "رم یک‌روزه ساخته نشد.", en: "Rome wasn't built in a day." },
        { text: "Meglio tardi che mai.", fa: "دیر رسیدن بهتر از هرگز.", en: "Better late than never." },
        { text: "Chi dorme non piglia pesci.", fa: "کسی که بخوابد، ماهی نمی‌گیرد.", en: "Who sleeps catches no fish." },
        {
            text: "Non è mai troppo tardi per imparare.",
            fa: "برای یادگرفتن هیچ‌وقت دیر نیست.",
            en: "It is never too late to learn.",
        },
        { text: "L'esercizio è il miglior maestro.", fa: "تمرین بهترین استاد است.", en: "Practice is the best teacher." },
        {
            text: "Chi ben comincia è a metà dell'opera.",
            fa: "شروعِ خوب، نیمی از کار است.",
            en: "Well begun is half done.",
        },
        { text: "Il mattino ha l'oro in bocca.", fa: "سحرخیز باش تا کامروا باشی.", en: "The morning has gold in its mouth." },
        {
            text: "Impara l'arte e mettila da parte.",
            fa: "هنر را بیاموز و کنار بگذار؛ روزی به کارت می‌آید.",
            en: "Learn a skill and set it aside; one day it will serve you.",
        },
        { text: "Tutto è bene quel che finisce bene.", fa: "پایانِ خوش، همه‌چیز خوش.", en: "All's well that ends well." },
    ],
    Turkish: [
        { text: "Damlaya damlaya göl olur.", fa: "قطره‌قطره جمع گردد، وانگهی دریا شود.", en: "Drop by drop, a lake forms." },
        { text: "Sabrın sonu selamettir.", fa: "پایانِ صبر، رستگاری است.", en: "Patience ends in safety." },
        { text: "İşleyen demir ışıldar.", fa: "آهنی که کار کند، برق می‌زند.", en: "Iron that is used shines." },
        { text: "Bilgi güçtür.", fa: "دانایی توانایی است.", en: "Knowledge is power." },
        { text: "Az olsun, öz olsun.", fa: "کم باشد، ولی خوب باشد.", en: "Little, but good." },
        { text: "Ağaç yaşken eğilir.", fa: "درخت را تا جوان است می‌شود خم کرد.", en: "A tree bends while it is young." },
        {
            text: "Bir lisan bir insan, iki lisan iki insan.",
            fa: "یک زبان، یک انسان؛ دو زبان، دو انسان.",
            en: "One language, one person; two languages, two people.",
        },
        {
            text: "Hayatta en hakiki mürşit ilimdir.",
            by: "Mustafa Kemal Atatürk",
            fa: "راستین‌ترین راهنما در زندگی، دانش است.",
            en: "The truest guide in life is knowledge.",
        },
        { text: "Emek olmadan yemek olmaz.", fa: "نابرده رنج، گنج میسر نمی‌شود.", en: "No work, no bread." },
        { text: "Bugünün işini yarına bırakma.", fa: "کار امروز را به فردا میفکن.", en: "Don't leave today's work for tomorrow." },
        {
            text: "İlim ilim bilmektir, ilim kendin bilmektir.",
            by: "Yunus Emre",
            fa: "دانش، شناختنِ دانش است؛ دانش، شناختنِ خویشتن است.",
            en: "Knowledge is knowing knowledge; knowledge is knowing yourself.",
        },
        { text: "Söz gümüşse, sükût altındır.", fa: "سخن اگر نقره است، سکوت طلاست.", en: "If speech is silver, silence is gold." },
    ],
    Arabic: [
        { text: "اطلبوا العلم من المهد إلى اللحد", fa: "ز گهواره تا گور دانش بجوی.", en: "Seek knowledge from the cradle to the grave." },
        { text: "من جدّ وجد", fa: "هر که کوشید، یافت.", en: "Whoever strives, finds." },
        { text: "العلم نور", fa: "دانش، نور است.", en: "Knowledge is light." },
        { text: "الصبر مفتاح الفرج", fa: "صبر، کلید گشایش است.", en: "Patience is the key to relief." },
        { text: "من سار على الدرب وصل", fa: "هر که در راه برود، می‌رسد.", en: "Whoever walks the path arrives." },
        { text: "خير الكلام ما قلّ ودلّ", fa: "بهترین سخن، کوتاه و رساست.", en: "The best words are few and clear." },
        { text: "التكرار يعلّم الشطّار", fa: "تکرار، زرنگ‌ها را می‌سازد.", en: "Repetition teaches the clever." },
        { text: "لكل مجتهد نصيب", fa: "هر کوشنده‌ای بهره‌ای دارد.", en: "Every hard worker gets a share." },
        {
            text: "الوقت كالسيف إن لم تقطعه قطعك",
            fa: "وقت مثل شمشیر است؛ اگر تو آن را نبُری، تو را می‌بُرد.",
            en: "Time is like a sword: if you don't cut it, it cuts you.",
        },
        {
            text: "تعلّم فليس المرء يولد عالماً",
            by: "الإمام الشافعي",
            fa: "بیاموز، که هیچ‌کس دانا زاده نمی‌شود.",
            en: "Learn, for no one is born a scholar.",
        },
        {
            text: "على قدر أهل العزم تأتي العزائم",
            by: "المتنبي",
            fa: "کارهای بزرگ به اندازهٔ همتِ بلندهمتان پیش می‌آید.",
            en: "Great deeds come to the measure of great resolve.",
        },
        { text: "العقل السليم في الجسم السليم", fa: "عقل سالم در بدن سالم است.", en: "A sound mind in a sound body." },
    ],
    Russian: [
        { text: "Повторение — мать учения.", fa: "تکرار، مادرِ یادگیری است.", en: "Repetition is the mother of learning." },
        { text: "Ученье — свет, а неученье — тьма.", fa: "دانش روشنایی است و نادانی تاریکی.", en: "Learning is light; ignorance is darkness." },
        { text: "Тише едешь — дальше будешь.", fa: "آهسته برو تا دورتر بروی.", en: "The slower you go, the further you get." },
        {
            text: "Без труда не выловишь и рыбку из пруда.",
            fa: "بی‌زحمت، ماهی را هم از حوض نمی‌شود گرفت.",
            en: "Without effort you can't even pull a fish from a pond.",
        },
        { text: "Век живи — век учись.", fa: "تا زنده‌ای، بیاموز.", en: "Live and learn, all your life." },
        { text: "Москва не сразу строилась.", fa: "مسکو یک‌روزه ساخته نشد.", en: "Moscow wasn't built at once." },
        { text: "Терпение и труд всё перетрут.", fa: "صبر و تلاش، همه‌چیز را هموار می‌کند.", en: "Patience and work overcome everything." },
        { text: "Лучше поздно, чем никогда.", fa: "دیر رسیدن بهتر از هرگز.", en: "Better late than never." },
        { text: "Глаза боятся, а руки делают.", fa: "چشم‌ها می‌ترسند، اما دست‌ها انجامش می‌دهند.", en: "The eyes fear, but the hands do." },
        { text: "Дорогу осилит идущий.", fa: "راه را کسی به پایان می‌برد که راه برود.", en: "The road is conquered by the one who walks it." },
        { text: "Не боги горшки обжигают.", fa: "کوزه‌ها را خدایان نمی‌پزند؛ از تو هم برمی‌آید.", en: "It's not gods who fire the pots." },
        { text: "Знание — сила.", fa: "دانایی توانایی است.", en: "Knowledge is power." },
    ],
    Chinese: [
        { text: "千里之行，始于足下。", by: "老子", fa: "سفر هزار فرسنگی با یک گام آغاز می‌شود.", en: "A journey of a thousand miles begins with one step." },
        {
            text: "学而时习之，不亦说乎？",
            by: "孔子",
            fa: "آموختن و پیوسته تمرین کردنش، آیا لذت‌بخش نیست؟",
            en: "To learn and practise it often: is that not a joy?",
        },
        { text: "活到老，学到老。", fa: "تا زنده‌ای، بیاموز.", en: "Keep learning as long as you live." },
        { text: "熟能生巧。", fa: "کار نیکو کردن از پر کردن است.", en: "Practice makes perfect." },
        { text: "有志者事竟成。", fa: "خواستن توانستن است.", en: "Where there's a will, there's a way." },
        {
            text: "三人行，必有我师焉。",
            by: "孔子",
            fa: "هرگاه سه نفر با هم راه بروند، یکی از آن‌ها آموزگار من است.",
            en: "Among any three people walking, one can be my teacher.",
        },
        { text: "滴水穿石。", fa: "قطرهٔ آب، سنگ را سوراخ می‌کند.", en: "Dripping water wears through stone." },
        { text: "不怕慢，就怕站。", fa: "از آهسته رفتن نترس، از ایستادن بترس.", en: "Don't fear going slowly; fear only standing still." },
        { text: "温故而知新。", by: "孔子", fa: "کهنه را مرور کن تا نو را بشناسی.", en: "Review the old to understand the new." },
        { text: "授人以鱼不如授人以渔。", fa: "به جای ماهی دادن، ماهیگیری یاد بده.", en: "Teaching to fish is better than giving a fish." },
        {
            text: "知之为知之，不知为不知，是知也。",
            by: "孔子",
            fa: "آنچه را می‌دانی بدانی که می‌دانی، و آنچه را نمی‌دانی بدانی که نمی‌دانی؛ این دانایی است.",
            en: "To know what you know and know what you don't know: that is knowledge.",
        },
        { text: "一寸光阴一寸金。", fa: "هر لحظه از وقت، به اندازهٔ طلا ارزش دارد.", en: "An inch of time is an inch of gold." },
    ],
    Persian: [
        { text: "توانا بود هر که دانا بود", by: "فردوسی", en: "Whoever is wise is strong." },
        { text: "ز گهواره تا گور دانش بجوی", en: "Seek knowledge from the cradle to the grave." },
        { text: "قطره‌قطره جمع گردد، وانگهی دریا شود", en: "Drop by drop, a sea is gathered." },
        { text: "رهرو آن است که آهسته و پیوسته رود", en: "The true traveller walks slowly and steadily." },
        { text: "خواستن توانستن است", en: "Where there's a will, there's a way." },
        { text: "نابرده رنج گنج میسر نمی‌شود", by: "سعدی", en: "No treasure comes without toil." },
        { text: "کار نیکو کردن از پر کردن است", en: "Practice makes perfect." },
        { text: "صبر و ظفر هر دو دوستان قدیم‌اند", by: "سعدی", en: "Patience and victory are old friends." },
        { text: "علم چندان که بیشتر خوانی، چون عمل در تو نیست نادانی", by: "سعدی", en: "However much you study, without practice you remain unknowing." },
        { text: "بنی‌آدم اعضای یک پیکرند", by: "سعدی", en: "Human beings are members of one body." },
        { text: "دو صد گفته چون نیم کردار نیست", by: "فردوسی", en: "Two hundred words are not worth half a deed." },
        { text: "اندک‌اندک خیلی شود، قطره‌قطره سیلی شود", en: "Little by little becomes a lot; drop by drop, a flood." },
    ],
};

const RTL_LANGUAGES = new Set(["Arabic", "Persian"]);

export function isRtlLanguage(language: string) {
    return RTL_LANGUAGES.has(language);
}

/**
 * Today's sentence. Each day moves to the next of the teacher's languages,
 * and each language walks through its own list, so nothing repeats until a
 * whole list has been shown.
 */
export function sentenceForDay(languages: string[], date: Date) {
    const usable = languages.filter((language) => DAILY_SENTENCES[language]?.length);
    if (usable.length === 0) return null;

    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
    const language = usable[day % usable.length];
    const list = DAILY_SENTENCES[language];
    const sentence = list[Math.floor(day / usable.length) % list.length];
    return { language, sentence };
}
