/* Additional text-only lessons checked against the current Uzbekistan rules.
   Load after learning-content.js. The scanned book is a separate source edition. */
(function(g){
'use strict';
const C=g.DriveContent;
if(!C)throw new Error('Load learning-content.js before its extension.');
const extension='reviewed-core-2026-09-24';
if((C.extensions||[]).includes(extension))return;
const L=(en,ru,uz)=>({en,ru,uz});
const source={url:'https://lex.uz/ru/docs/5953887',title:'Uzbekistan Traffic Rules · Resolution 172',checkedAt:'2026-09-24',revisionDate:'2026-04-01'};
const lessons=[],explanations={};
function lesson(id,title,rule,example,reference,questionIds){lessons.push({id,topicId:id,contentVersion:'1',reviewed:true,title,rule,example,source:{...source,reference},questionIds,requiredStepIds:['rule','example',...questionIds.map(id=>'check:'+id)]});}
function explain(id,topicId,verifiedCorrectIndex,why,options,reference){explanations[id]={id,topicId,reviewed:true,verifiedCorrectIndex,why,options,source:{...source,reference}};}

lesson('overtaking',L('Plan the whole overtake','Продумайте обгон целиком','Quvib o‘tishni to‘liq rejalang'),
L('Before overtaking, check the available distance, traffic behind, the vehicle ahead and a safe place to return. All these checks matter together. Overtaking is prohibited at controlled intersections, on a minor road at an uncontrolled intersection, and at hill crests or other places with limited visibility. If you are being overtaken, do not obstruct the maneuver by accelerating or by other actions.',
'Перед обгоном проверьте свободное расстояние, обстановку сзади, намерения водителя впереди и возможность безопасно вернуться. Все проверки нужны вместе. Обгон запрещён на регулируемых перекрёстках, на второстепенной дороге у нерегулируемого перекрёстка, в конце подъёма и при ограниченной видимости. Когда обгоняют вас, не мешайте ускорением или другими действиями.',
'Quvib o‘tishdan oldin bo‘sh masofani, orqadagi transportni, oldindagi haydovchining niyatini va xavfsiz qaytish imkonini tekshiring. Bu shartlarning barchasi birgalikda bajarilishi kerak. Tartibga solingan chorrahalarda, tartibga solinmagan chorrahaga ikkinchi darajali yo‘ldan kirishda, ko‘tarilish oxirida va ko‘rinish cheklanganda quvib o‘tish taqiqlanadi. Sizni quvib o‘tishayotganda tezlashib yoki boshqa harakat bilan xalaqit bermang.'),
L('The oncoming lane looks clear, but the car ahead has signaled left. Do not begin overtaking: an apparently clear lane does not cancel the check of the vehicle ahead. Wait until all conditions for a safe overtake are met.',
'Встречная полоса свободна, но автомобиль впереди включил левый указатель. Не начинайте обгон: свободная полоса не отменяет проверку намерений водителя впереди. Дождитесь выполнения всех условий безопасного обгона.',
'Qarama-qarshi tasma bo‘sh, ammo oldindagi avtomobil chapga ishora berdi. Quvib o‘tishni boshlamang: bo‘sh tasma oldindagi haydovchining niyatini tekshirishni bekor qilmaydi. Xavfsiz quvib o‘tishning barcha shartlari bajarilishini kuting.'),
'Rules 82, 84 and 86',['13-shablon:16','4-shablon:16','21-shablon:11']);

explain('13-shablon:16','overtaking',3,
L('Rule 82 requires all three listed checks, as well as enough clear road for the maneuver. Checking only behind, only ahead or only the return gap leaves a different conflict unchecked. The combined answer is therefore complete.',
'Пункт 82 требует всех трёх перечисленных проверок, а также достаточного свободного расстояния. Проверка только сзади, только впереди или только места возврата оставляет другую опасность непроверенной. Поэтому полон ответ со всеми условиями.',
'82-band sanalgan uchala tekshiruvni hamda yetarli bo‘sh masofani talab qiladi. Faqat orqani, oldinni yoki qaytish joyini tekshirish boshqa xavfni tekshirmay qoldiradi. Shuning uchun barcha shartlarni birlashtirgan javob to‘liq.'),[
L('This check is required, but you must also check the vehicle ahead and the space to return.','Эта проверка нужна, но также надо проверить автомобиль впереди и место возврата.','Bu tekshiruv kerak, ammo oldindagi transport va qaytish joyi ham tekshiriladi.'),
L('This check is required, but it does not replace checking behind or planning a safe return.','Эта проверка нужна, но не заменяет проверку сзади и безопасного возврата.','Bu tekshiruv kerak, ammo orqani va xavfsiz qaytishni tekshirish o‘rnini bosmaydi.'),
L('A return gap is necessary, but the vehicles ahead and behind must also be checked.','Место возврата необходимо, но требуется проверить и автомобили впереди и сзади.','Qaytish oralig‘i zarur, ammo oldindagi va orqadagi transport ham tekshiriladi.'),
L('Correct: every listed condition must hold before you start.','Верно: перед началом должны выполняться все перечисленные условия.','To‘g‘ri: boshlashdan oldin sanalgan barcha shartlar bajarilishi kerak.')],'Rule 82');

explain('4-shablon:16','overtaking',3,
L('Rule 86 lists each of these as a prohibited overtaking situation. A single location is a true example but does not cover the other listed prohibitions; choose the answer that includes all three.',
'Пункт 86 запрещает обгон в каждой из этих ситуаций. Один вариант называет верный пример, но не охватывает остальные запреты из списка; правильный ответ включает все три.',
'86-band ushbu holatlarning har birida quvib o‘tishni taqiqlaydi. Bitta holat to‘g‘ri misol bo‘lsa-da, qolgan taqiqlarni qamramaydi; to‘g‘ri javob uchalasini o‘z ichiga oladi.'),[
L('Overtaking is prohibited here, but this is not the only prohibited place in the answers.','Здесь обгон запрещён, но это не единственное запрещённое место среди ответов.','Bu yerda quvib o‘tish taqiqlangan, ammo javoblardagi yagona taqiqlangan joy emas.'),
L('Limited visibility is a prohibition, but the two intersection cases are prohibited too.','Ограниченная видимость означает запрет, но оба случая на перекрёстках также запрещены.','Cheklangan ko‘rinishda taqiq bor, ammo ikki chorraha holati ham taqiqlangan.'),
L('The minor-road case is prohibited, as are controlled intersections and limited-visibility locations.','Со второстепенной дороги обгон запрещён, как и на регулируемом перекрёстке и при ограниченной видимости.','Ikkinchi darajali yo‘l holati taqiqlangan; tartibga solingan chorraha va cheklangan ko‘rinish holatlari ham shunday.'),
L('Correct: all three situations are expressly covered by the prohibition.','Верно: запрет прямо охватывает все три ситуации.','To‘g‘ri: taqiq uchala holatni ham aniq qamrab oladi.')],'Rule 86');

explain('21-shablon:11','overtaking',0,
L('Rule 84 prohibits the driver being overtaken from increasing speed or otherwise obstructing the overtake. It does not require an unrelated right-turn signal or routine use of the horn.',
'Пункт 84 запрещает обгоняемому повышать скорость или иначе мешать обгону. Он не требует подавать не связанный с манёвром правый указатель или обязательно сигналить.',
'84-band quvib o‘tilayotgan haydovchiga tezlikni oshirish yoki boshqacha xalaqit berishni taqiqlaydi. U manyovrga aloqasiz o‘ngga ishora yoki odatiy tovush signalini talab qilmaydi.'),[
L('Correct: do not accelerate or take other actions that obstruct the passing vehicle.','Верно: не ускоряйтесь и не мешайте обгоняющему другими действиями.','To‘g‘ri: tezlashmang va quvib o‘tayotgan transportga boshqa harakat bilan ham xalaqit bermang.'),
L('Remaining in the lane may be appropriate, but a right-turn signal is not the required response and can mislead others.','Сохранить полосу может быть правильно, но правый указатель не является требуемым ответом и может ввести в заблуждение.','O‘z tasmasida qolish o‘rinli bo‘lishi mumkin, ammo o‘ngga ishora majburiy javob emas va boshqalarni chalg‘itishi mumkin.'),
L('Slowing can help when needed, but sounding the horn is not a general obligation whenever you are overtaken.','При необходимости замедление может помочь, но звуковой сигнал не обязателен при каждом обгоне вас.','Zarur bo‘lsa sekinlashish yordam beradi, ammo har safar sizni quvib o‘tishganda tovush signali berish shart emas.')],'Rule 84');

lesson('stopping-parking',L('Leave essential spaces clear','Оставляйте нужное пространство','Zarur joylarni bo‘sh qoldiring'),
L('Keep route-vehicle stops clear. Where there is no stopping area or marking, the protected distance is 15 m on each side of the stop sign in the direction of travel; boarding or alighting is an exception only when route vehicles are not obstructed. Parking is prohibited within 50 m of a railway crossing on either side. For a long rest outside a populated area, use a designated parking area or a place off the road.',
'Оставляйте свободными остановки маршрутного транспорта. Если нет остановочной площадки или разметки, запрет действует ближе 15 м от указателя в обе стороны по ходу движения; посадка и высадка допускаются только без помех маршрутному транспорту. Стоянка запрещена ближе 50 м от переезда с обеих сторон. Для длительного отдыха вне населённого пункта выбирайте специальную площадку или место за пределами дороги.',
'Yo‘nalishli transport bekatlarini bo‘sh qoldiring. Bekat maydonchasi yoki chizig‘i bo‘lmasa, bekat belgisidan harakat bo‘ylab ikki tomonga 15 m dan yaqin joyda to‘xtash taqiqlanadi; yo‘lovchini chiqarish yoki tushirish faqat yo‘nalishli transportga xalaqit bermasa mumkin. Temiryo‘l kesishmasining ikki tomonida ham 50 m dan yaqin joyda to‘xtab turish taqiqlanadi. Aholi punktidan tashqarida uzoq dam olish uchun maxsus maydoncha yoki yo‘ldan tashqaridagi joyni tanlang.'),
L('You want to leave the car for a break 30 m beyond a railway crossing. Being past the tracks does not remove the parking restriction: 30 m is still inside the 50 m zone on that side.',
'Вы хотите оставить машину для отдыха в 30 м после переезда. То, что рельсы уже позади, не отменяет запрет стоянки: 30 м всё ещё входят в 50-метровую зону с этой стороны.',
'Kesishmadan 30 m o‘tgach mashinani dam olish uchun qoldirmoqchisiz. Relslar ortda qolgani to‘xtab turish taqiqini bekor qilmaydi: 30 m bu tomondagi 50 m hudud ichida qoladi.'),
'Rules 90–92',['12-shablon:17','25-shablon:17','28-shablon:17']);

explain('12-shablon:17','stopping-parking',1,
L('Rule 91 specifies 15 m on both sides of the stop sign when there is no stopping area or marking. The stopping area itself must also be kept clear. The rule has a narrow exception for boarding or alighting without obstructing route vehicles; that exception does not change the distance asked here.',
'Пункт 91 устанавливает 15 м с обеих сторон указателя при отсутствии площадки или разметки. Сама остановочная площадка также должна быть свободна. Есть узкое исключение для посадки и высадки без помех маршрутному транспорту; оно не меняет расстояние в вопросе.',
'91-band maydoncha yoki chiziq bo‘lmasa belgi ikki tomonida 15 m masofani belgilaydi. Bekat maydonchasining o‘zi ham bo‘sh qolishi kerak. Yo‘nalishli transportga xalaqitsiz yo‘lovchi chiqarish yoki tushirish istisnosi bor, ammo u savoldagi masofani o‘zgartirmaydi.'),[
L('10 m leaves part of the required 15 m zone unprotected.','10 м не охватывают всю установленную 15-метровую зону.','10 m talab qilingan 15 m hududni to‘liq qamramaydi.'),
L('Correct: the specified distance is 15 m on each side.','Верно: установленное расстояние — по 15 м с каждой стороны.','To‘g‘ri: belgilangan masofa har ikki tomonga 15 m.'),
L('5 m is shorter than the 15 m distance in this stop rule.','5 м меньше 15 м, установленных для этого случая.','5 m bu bekat qoidasidagi 15 m dan kam.'),
L('25 m may leave more space, but it is not the legal threshold asked for.','25 м оставляют больше места, но это не запрошенный порог запрета.','25 m ko‘proq joy qoldiradi, ammo so‘ralgan taqiq chegarasi emas.'),
L('20 m is more than the specified 15 m threshold; the question asks for the exact distance.','20 м больше установленного порога 15 м; вопрос требует точного расстояния.','20 m belgilangan 15 m chegaradan ko‘p; savol aniq masofani so‘raydi.')],'Rule 91: route-vehicle stops');

explain('25-shablon:17','stopping-parking',2,
L('Rule 92 prohibits parking closer than 50 m to a railway crossing on either side. This is the parking distance. The 100 m distance in the overtaking rules concerns a different maneuver and must not be substituted here.',
'Пункт 92 запрещает стоянку ближе 50 м от железнодорожного переезда с обеих сторон. Это расстояние для стоянки. Дистанция 100 м в правилах обгона относится к другому манёвру и здесь не применяется.',
'92-band temiryo‘l kesishmasining har ikki tomonidan 50 m dan yaqin joyda to‘xtab turishni taqiqlaydi. Bu to‘xtab turish masofasi. Quvib o‘tish qoidasidagi 100 m boshqa manyovrga tegishli va bu yerda qo‘llanmaydi.'),[
L('25 m is still inside the prohibited 50 m parking zone.','25 м всё ещё находятся внутри запрещённой 50-метровой зоны.','25 m hali ham taqiqlangan 50 m hudud ichida.'),
L('100 m before a crossing is the overtaking restriction, not this parking threshold.','100 м перед переездом — ограничение обгона, а не этот порог стоянки.','Kesishmadan oldingi 100 m quvib o‘tish cheklovi; bu to‘xtab turish chegarasi emas.'),
L('Correct: the parking restriction extends 50 m in both directions from the crossing.','Верно: запрет стоянки действует ближе 50 м с обеих сторон переезда.','To‘g‘ri: kesishmaning ikki tomonidan 50 m dan yaqin joyda to‘xtab turish taqiqlangan.'),
L('300 m is not the distance specified for parking in Rule 92.','300 м не являются расстоянием для стоянки из пункта 92.','300 m 92-bandda to‘xtab turish uchun belgilangan masofa emas.'),
L('150 m is not the specified parking threshold; the required answer is 50 m.','150 м не являются установленным порогом; в вопросе требуется 50 м.','150 m belgilangan chegara emas; talab etilgan javob 50 m.')],'Rule 92; distinction from Rule 86');

explain('28-shablon:17','stopping-parking',2,
L('Rule 90 gives a specific location rule for long rests outside populated areas: designated areas or off the road. Choosing a side of the road and avoiding obstruction is not enough to satisfy that rule.',
'Пункт 90 отдельно определяет места длительного отдыха вне населённых пунктов: предусмотренные площадки или за пределами дороги. Выбрать сторону дороги и не мешать движению недостаточно.',
'90-band aholi punktidan tashqarida uzoq dam olish joylarini alohida belgilaydi: maxsus maydonchalar yoki yo‘ldan tashqari. Yo‘l tomonini tanlash va harakatga xalaqit bermaslikning o‘zi yetarli emas.'),[
L('A shoulder is part of the road; it is not automatically a designated place for a long rest.','Обочина — часть дороги; она не становится специальным местом длительного отдыха.','Yo‘l yoqasi yo‘lning qismi; u o‘z-o‘zidan uzoq dam olish uchun maxsus joy bo‘lmaydi.'),
L('Taking safety precautions does not make the left side a permitted long-stay location.','Меры осторожности не делают левую сторону разрешённым местом длительной стоянки.','Ehtiyot choralari chap tomonni uzoq to‘xtab turish uchun ruxsat etilgan joyga aylantirmaydi.'),
L('Correct: use a designated parking area or a place beyond the road.','Верно: нужна предусмотренная площадка или место за пределами дороги.','To‘g‘ri: maxsus to‘xtash maydonchasi yoki yo‘ldan tashqaridagi joy kerak.'),
L('An unobstructed right-hand traffic lane is still on the road and fails the specific long-stay rule.','Свободная правая сторона проезжей части остаётся дорогой и не соответствует правилу длительной стоянки.','Bo‘sh o‘ng harakat qismi ham yo‘l ichida bo‘lib, uzoq to‘xtab turish qoidasiga mos kelmaydi.')],'Rule 90');

lesson('vehicle-condition',L('Check the vehicle category','Проверяйте категорию автомобиля','Transport toifasini tekshiring'),
L('Tire tread limits depend on the vehicle category: M2/M3 require at least 2.0 mm, while motorcycles require at least 0.8 mm. A tire deeper than the limit is not wrong; the test asks for the minimum. A separate defect rule applies to failed steering: a rope or rigid tow-link is not an allowed workaround; Rule 145 permits the partial-loading towing method.',
'Минимум протектора зависит от категории: для M2/M3 — 2,0 мм, для мотоциклов — 0,8 мм. Более глубокий протектор не является нарушением; в тесте спрашивают минимум. При отказе рулевого управления действует другое правило: трос или жёсткая сцепка не заменяют исправный руль; пункт 145 допускает буксировку методом частичной погрузки.',
'Protektorning eng kam chuqurligi toifaga bog‘liq: M2/M3 uchun 2,0 mm, mototsikl uchun 0,8 mm. Chuqurroq protektor xato emas; test eng kam miqdorni so‘raydi. Rul ishlamasa alohida qoida amal qiladi: arqon yoki qattiq ulagich soz rul o‘rnini bosa olmaydi; 145-band qisman yuklash usulida shatakka olishga ruxsat beradi.'),
L('An M3 bus tire measures 1.6 mm. That number matches the minimum for some other categories, but it is below the bus requirement of 2.0 mm. Always identify the category before choosing a numerical limit.',
'У шины автобуса M3 осталось 1,6 мм. Это минимум для некоторых других категорий, но меньше автобусного требования 2,0 мм. Прежде чем выбирать число, определите категорию.',
'M3 avtobus shinasida 1,6 mm qoldi. Bu ayrim boshqa toifalarning eng kam miqdoriga mos, ammo avtobus uchun talab qilingan 2,0 mm dan kam. Sonni tanlashdan oldin transport toifasini aniqlang.'),
'Annex 3, item 5.1; Rule 145',['3-shablon:19','10-shablon:9','22-shablon:9']);

explain('3-shablon:19','vehicle-condition',3,
L('Annex 3, item 5.1 prohibits using M2/M3 vehicles with tread below 2.0 mm. Therefore 2.0 mm is the minimum. A larger depth such as 2.5 mm can satisfy the tread requirement, but is not its minimum threshold.',
'Подпункт 5.1 приложения 3 запрещает эксплуатацию M2/M3 при протекторе менее 2,0 мм. Значит, минимум — 2,0 мм. Глубина 2,5 мм может соответствовать требованию, но не является минимальным порогом.',
'3-ilova 5.1-band M2/M3 transportida protektor 2,0 mm dan kam bo‘lsa foydalanishni taqiqlaydi. Demak, eng kam miqdor 2,0 mm. 2,5 mm talabga mos kelishi mumkin, ammo eng kam chegara emas.'),[
L('1.6 mm is a threshold for other categories such as M1, not M2/M3.','1,6 мм — порог других категорий, например M1, но не M2/M3.','1,6 mm M1 kabi boshqa toifalar chegarasi; M2/M3 uchun emas.'),
L('1.2 mm is below the required 2.0 mm for M2/M3.','1,2 мм меньше требуемых для M2/M3 2,0 мм.','1,2 mm M2/M3 uchun talab qilingan 2,0 mm dan kam.'),
L('2.5 mm is above the minimum, so it is not the exact minimum requested.','2,5 мм выше минимума и не отвечает вопросу о минимальном значении.','2,5 mm eng kam miqdordan yuqori; savoldagi aniq eng kam qiymat emas.'),
L('Correct: M2/M3 tires must have at least 2.0 mm remaining tread.','Верно: остаток протектора M2/M3 должен быть не менее 2,0 мм.','To‘g‘ri: M2/M3 protektori qoldig‘i kamida 2,0 mm bo‘lishi kerak.'),
L('0.8 mm is the motorcycle threshold, not the M2/M3 threshold.','0,8 мм — порог для мотоцикла, а не M2/M3.','0,8 mm mototsikl chegarasi; M2/M3 chegarasi emas.')],'Annex 3, item 5.1');

explain('10-shablon:9','vehicle-condition',1,
L('The motorcycle limit in Annex 3, item 5.1 is 0.8 mm. The question asks for the lowest permitted remaining tread depth, so larger values are not the exact answer even though they can meet this particular requirement.',
'Для мотоцикла подпункт 5.1 приложения 3 устанавливает 0,8 мм. Вопрос просит наименьшую допустимую остаточную глубину: большие значения могут соответствовать этому требованию, но не являются точным ответом.',
'3-ilova 5.1-band mototsikl uchun 0,8 mm belgilaydi. Savol ruxsat etilgan eng kam qoldiq chuqurlikni so‘raydi: kattaroq qiymatlar shu talabga mos kelishi mumkin, lekin aniq javob emas.'),[
L('0.5 mm is below the motorcycle minimum of 0.8 mm.','0,5 мм меньше мотоциклетного минимума 0,8 мм.','0,5 mm mototsikl uchun eng kam 0,8 mm dan past.'),
L('Correct: 0.8 mm is the minimum remaining tread for motorcycles.','Верно: для мотоциклов минимум остаточного протектора — 0,8 мм.','To‘g‘ri: mototsikl protektorining eng kam qoldig‘i 0,8 mm.'),
L('1.0 mm is above the motorcycle minimum; it is the listed threshold for categories such as N2/N3.','1,0 мм выше минимума мотоцикла; это порог, указанный для категорий вроде N2/N3.','1,0 mm mototsikl minimumidan yuqori; N2/N3 kabi toifalar uchun ko‘rsatilgan chegara.'),
L('1.6 mm is the threshold for categories such as M1; it is not the motorcycle minimum.','1,6 мм — порог категорий вроде M1, а не минимум мотоцикла.','1,6 mm M1 kabi toifalar chegarasi; mototsikl minimumi emas.'),
L('2.0 mm is the M2/M3 threshold, not the minimum for motorcycles.','2,0 мм — порог M2/M3, а не минимум для мотоциклов.','2,0 mm M2/M3 chegarasi; mototsikl uchun eng kam qiymat emas.')],'Annex 3, item 5.1');

explain('22-shablon:9','vehicle-condition',1,
L('Rule 145 prohibits towing a vehicle with inoperative steering except by partial loading. A connection to another vehicle does not by itself restore steering control; neither a flexible nor a rigid link is the stated exception.',
'Пункт 145 запрещает буксировку с недействующим рулевым управлением, кроме метода частичной погрузки. Соединение с другим автомобилем само по себе не восстанавливает управление: ни гибкая, ни жёсткая сцепка не являются указанным исключением.',
'145-band rul boshqaruvi ishlamaydigan transportni qisman yuklash usulidan boshqa yo‘l bilan shatakka olishni taqiqlaydi. Boshqa transportga ulanishning o‘zi rul boshqaruvini tiklamaydi; egiluvchan ham, qattiq ulagich ham ko‘rsatilgan istisno emas.'),[
L('A low speed and flexible link do not remove the prohibition when the steering is inoperative.','Малая скорость и гибкая сцепка не отменяют запрет при неисправном рулевом управлении.','Past tezlik va egiluvchan ulagich rul ishlamagandagi taqiqni bekor qilmaydi.'),
L('Correct: partial loading is the exception expressly allowed for this defect.','Верно: частичная погрузка — прямо разрешённое исключение для этой неисправности.','To‘g‘ri: qisman yuklash ushbu nosozlik uchun aniq ruxsat etilgan istisno.'),
L('A rigid tow-link is not the exception specified for inoperative steering.','Жёсткая сцепка не является исключением для недействующего рулевого управления.','Qattiq ulagich ishlamaydigan rul uchun belgilangan istisno emas.')],'Rule 145');

lesson('passengers-cargo',L('Measure and secure the load','Измерьте и закрепите груз','Yukni o‘lchang va mahkamlang'),
L('For an ordinary load on a passenger-car roof rack, the load height may not exceed 1 m and its length may project no more than 0.5 m beyond the car. Rule 162 has a height exception for bicycles and personal mobility devices secured with special fittings. Keep the load secure and do not impair visibility, control or stability. In a truck equipped to carry people, seats must be fixed 0.3–0.5 m above the bed floor and the sides must be at least 1.3 m high.',
'Для обычного груза на крыше легкового автомобиля высота груза — не более 1 м, выступание по длине за габариты — не более 0,5 м. Пункт 162 предусматривает исключение по высоте для велосипедов и средств индивидуальной мобильности на специальных креплениях. Закрепляйте груз, не ограничивайте обзор, управление и устойчивость. В грузовом автомобиле для перевозки людей сиденья закрепляют на высоте 0,3–0,5 м от днища, а борта должны быть не ниже 1,3 м.',
'Yengil avtomobil tomidagi oddiy yuk balandligi 1 m dan, uzunligi bo‘yicha avtomobil gabaritidan chiqishi 0,5 m dan oshmasligi kerak. 162-band maxsus moslamada mahkamlangan velosiped va individual harakatlanish vositalari uchun balandlik istisnosini belgilaydi. Yukni mahkamlang, ko‘rish, boshqarish va barqarorlikka xalaqit bermang. Odam tashishga jihozlangan yuk avtomobilida o‘rindiqlar kuzov tubidan 0,3–0,5 m balandlikda mahkamlanadi, bortlar esa kamida 1,3 m bo‘lishi kerak.'),
L('A roof box load is 0.8 m high but projects 0.7 m beyond the car in length. Passing the height check is not enough: the length projection exceeds 0.5 m, so reposition the load before driving.',
'Груз на крыше высотой 0,8 м выступает за автомобиль по длине на 0,7 м. Проверки высоты недостаточно: выступание превышает 0,5 м, поэтому до поездки измените размещение груза.',
'Tomdagi yuk balandligi 0,8 m, lekin uzunligi bo‘yicha avtomobildan 0,7 m chiqib turibdi. Balandlik shartini bajarish yetarli emas: chiqish 0,5 m dan ortiq, shuning uchun yurishdan oldin yukni qayta joylashtiring.'),
'Rules 153, 161 and 162',['3-shablon:3','51-shablon:14','3-shablon:17']);

explain('3-shablon:3','passengers-cargo',3,
L('Rule 162 limits the ordinary roof-rack load height to 1 m. This is the height of the load, not the complete car measured from the ground. The special-fitting exception for bicycles and personal mobility devices is separate; it does not change the ordinary load limit.',
'Пункт 162 ограничивает высоту обычного груза на крыше одним метром. Это высота груза, а не всего автомобиля от земли. Исключение для велосипедов и средств индивидуальной мобильности на специальных креплениях отдельно и не меняет обычный предел.',
'162-band tomdagi oddiy yuk balandligini 1 m bilan cheklaydi. Bu yerdan hisoblangan butun avtomobil balandligi emas, yukning balandligi. Maxsus moslamadagi velosiped va individual harakatlanish vositalari istisnosi alohida; oddiy yuk chegarasini o‘zgartirmaydi.'),[
L('1.5 m exceeds the ordinary load-height limit by 0.5 m.','1,5 м превышают обычный предел высоты груза на 0,5 м.','1,5 m oddiy yuk balandligi chegarasidan 0,5 m ortiq.'),
L('0.5 m is the length-projection limit, not the maximum roof-load height.','0,5 м — предел выступания по длине, а не максимальная высота груза.','0,5 m uzunlik bo‘yicha chiqish chegarasi; yukning eng katta balandligi emas.'),
L('1.2 m exceeds the ordinary 1 m height limit.','1,2 м превышают обычный предел высоты 1 м.','1,2 m oddiy 1 m balandlik chegarasidan ortiq.'),
L('Correct: an ordinary roof-rack load may be at most 1 m high.','Верно: обычный груз на багажнике крыши может быть высотой до 1 м.','To‘g‘ri: tom bagajnikidagi oddiy yuk balandligi ko‘pi bilan 1 m bo‘lishi mumkin.')],'Rule 162: passenger-car roof loads');

explain('51-shablon:14','passengers-cargo',0,
L('For passenger-car roof loads, Rule 162 permits a length projection of no more than 0.5 m beyond the car. The 1 m roof-load figure concerns height, so it must not be used as the length projection limit.',
'Для груза на крыше легкового автомобиля пункт 162 разрешает выступание по длине не более 0,5 м за габариты. Значение 1 м относится к высоте, поэтому его нельзя подставлять вместо предела выступания.',
'Yengil avtomobil tomidagi yuk uchun 162-band uzunlik bo‘yicha gabaritdan ko‘pi bilan 0,5 m chiqishga ruxsat beradi. 1 m qiymat balandlikka tegishli; uni uzunlik bo‘yicha chiqish chegarasi deb olish mumkin emas.'),[
L('Correct: the length projection beyond the car is limited to 0.5 m.','Верно: выступание по длине за автомобиль ограничено 0,5 м.','To‘g‘ri: uzunlik bo‘yicha avtomobildan chiqish 0,5 m bilan cheklangan.'),
L('1.2 m exceeds the 0.5 m projection limit.','1,2 м превышают предел выступания 0,5 м.','1,2 m chiqishning 0,5 m chegarasidan ortiq.'),
L('2.0 m is four times the permitted 0.5 m projection.','2,0 м в четыре раза больше разрешённого выступания 0,5 м.','2,0 m ruxsat etilgan 0,5 m chiqishdan to‘rt marta katta.'),
L('1 m is the ordinary roof-load height limit, not the projection limit.','1 м — предел высоты обычного груза на крыше, а не выступания.','1 m tomdagi oddiy yuk balandligi chegarasi; chiqish chegarasi emas.')],'Rule 162: passenger-car roof loads');

explain('3-shablon:17','passengers-cargo',1,
L('Rule 153 requires passenger seats in an appropriately equipped truck bed to be fixed 0.3–0.5 m above its floor. Both the measuring point (the bed floor) and the range matter. The truck-side height of at least 1.3 m is a separate requirement.',
'Пункт 153 требует закреплять сиденья для людей в оборудованном кузове на высоте 0,3–0,5 м от днища. Важны и точка отсчёта, и диапазон. Высота борта не менее 1,3 м — отдельное требование.',
'153-band jihozlangan kuzovdagi odam o‘rindiqlarini tubdan 0,3–0,5 m balandlikda mahkamlashni talab qiladi. Hisoblash joyi ham, oraliq ham muhim. Bort balandligi kamida 1,3 m bo‘lishi alohida talab.'),[
L('0.8–0.9 m is above the permitted seat-height range.','0,8–0,9 м находятся выше разрешённого диапазона установки сидений.','0,8–0,9 m ruxsat etilgan o‘rindiq balandligi oralig‘idan yuqori.'),
L('Correct: seats are fixed 0.3–0.5 m above the bed floor.','Верно: сиденья закрепляют в 0,3–0,5 м от днища кузова.','To‘g‘ri: o‘rindiqlar kuzov tubidan 0,3–0,5 m balandlikda mahkamlanadi.'),
L('0.6–0.7 m also exceeds the upper limit of 0.5 m.','0,6–0,7 м также превышают верхнюю границу 0,5 м.','0,6–0,7 m ham yuqori 0,5 m chegaradan oshadi.')],'Rule 153');

for(const item of lessons){
  if(C.lessons.some(existing=>existing.id===item.id))throw new Error('Duplicate lesson: '+item.id);
  C.lessons.push(item);C.topics.push({id:item.id,title:item.title});
}
for(const [id,item] of Object.entries(explanations)){
  if(C.explanations[id])throw new Error('Duplicate explanation: '+id);
  C.explanations[id]=item;C.questionTopics[id]={topicId:item.topicId,reviewed:true};
}
// Exact Russian text and answer-set duplicates, checked against the bank.
// The index maps preserve each test's option order; they do not change scoring keys.
for(const [id,sourceId,order,correct] of [
  ['51-shablon:3','3-shablon:17',[1,0,2],0],
  ['52-shablon:3','4-shablon:16',[0,1,2,3],3],
  ['51-shablon:16','12-shablon:17',[0,2,4,3,1],4],
  ['21-shablon:16','21-shablon:11',[0,1,2],0]
]){
  const original=C.explanations[sourceId];
  C.explanations[id]={...original,id,verifiedCorrectIndex:correct,options:order.map(index=>original.options[index])};
  C.questionTopics[id]={topicId:original.topicId,reviewed:true};
  C.canonicalMap[id]=sourceId;
}
C.extensions=[...(C.extensions||[]),extension];
})(typeof window!=='undefined'?window:globalThis);
