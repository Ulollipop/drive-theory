"""Add a new practice test (58-shablon) authored from the official Uzbekistan
Traffic Rules (Resolution 172, lex.uz/ru/docs/5953887). Appends the test to
data.js, the explanations to learning-explanations-complete.js, bumps the bank
count in build.cjs and verify-learning-content.cjs, and writes a scoring-key
migration for the backend. Idempotent: re-running replaces the previous add.

Run from the package root:  python work/curriculum/add_test58.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "outputs" / "driving-theory"
BACKEND = ROOT / "outputs" / "driving-theory-backend"
TEST_ID = "58-shablon"
SRC = {"url": "https://lex.uz/ru/docs/5953887", "title": "Uzbekistan Traffic Rules · Resolution 172"}

def L(en, ru, uz):
    return {"en": en, "ru": ru, "uz": uz}

# Each item: topicId, reference, correct index, question (3 langs), options (list of 3-lang),
# why (3 langs), and a rationale per option (3 langs, same order as options).
Q = [
 {"topic":"overtaking","ref":"Rule 6","correct":1,
  "q":L("What is overtaking?",
        "Что такое обгон?",
        "Quvib o‘tish nima?"),
  "opts":[
    L("Passing a vehicle without leaving your own lane.",
      "Опережение без выезда из своей полосы.",
      "O‘z tasmangizdan chiqmay o‘zib ketish."),
    L("Passing one or more vehicles by entering the oncoming lane and then returning to your lane.",
      "Опережение одного или нескольких ТС с выездом на встречную полосу и возвращением.",
      "Qarama-qarshi tasmaga chiqib, bir yoki bir nechta transportdan o‘zib, o‘z tasmasiga qaytish."),
    L("Driving faster than the vehicle in front in the next lane.",
      "Движение быстрее попутного ТС по соседней полосе.",
      "Qo‘shni tasmada yo‘ldosh transportdan tezroq yurish.")],
  "why":L("Overtaking is defined in the Rules as passing a vehicle by moving into the lane for oncoming traffic and then returning to the lane you occupied. Moving faster in an adjacent lane is “passing”, not overtaking.",
          "По Правилам обгон — это опережение с выездом на встречную полосу и последующим возвращением. Движение быстрее по соседней полосе — это опережение, а не обгон.",
          "Qoidalarga ko‘ra quvib o‘tish — qarama-qarshi tasmaga chiqib, keyin o‘z tasmasiga qaytish bilan o‘zib ketish. Qo‘shni tasmada tezroq yurish esa — o‘zib ketish, quvib o‘tish emas."),
  "optwhy":[
    L("This describes passing within your lane, which is not overtaking under the Rules.",
      "Это опережение в пределах своей полосы, что не является обгоном.",
      "Bu o‘z tasmasi ichida o‘zib ketish, u Qoidalarga ko‘ra quvib o‘tish emas."),
    L("Correct: overtaking always uses the oncoming lane and a return to your own lane.",
      "Верно: обгон всегда связан с выездом на встречную и возвратом.",
      "To‘g‘ri: quvib o‘tish doimo qarama-qarshi tasmaga chiqish va qaytish bilan bog‘liq."),
    L("This is “passing” in an adjacent lane, a separate term from overtaking.",
      "Это «опережение» по соседней полосе — отдельный термин.",
      "Bu qo‘shni tasmada «o‘zib ketish» — alohida atama.")]},

 {"topic":"stopping-parking","ref":"Rule 6","correct":0,
  "q":L("A vehicle is kept stationary for 8 minutes to let a passenger out. This is:",
        "Транспорт стоит 8 минут для высадки пассажира. Это:",
        "Transport yo‘lovchini tushirish uchun 8 daqiqa turibdi. Bu:"),
  "opts":[
    L("Stopping.","Остановка.","To‘xtash."),
    L("Parking.","Стоянка.","To‘xtab turish.")],
  "why":L("Stopping means bringing a vehicle to a standstill for up to 10 minutes, or longer to let passengers board or alight or to load. Parking is a deliberate halt of more than 10 minutes for other reasons.",
          "Остановка — прекращение движения до 10 минут либо дольше для посадки, высадки или погрузки. Стоянка — намеренная остановка более 10 минут по другим причинам.",
          "To‘xtash — harakatni 10 daqiqagacha yoki yo‘lovchi chiqarish, tushirish yoki yuk ortish uchun undan ko‘proq to‘xtatish. To‘xtab turish — boshqa sabab bilan 10 daqiqadan ortiq ataylab to‘xtatish."),
  "optwhy":[
    L("Correct: halting to let a passenger out, even up to several minutes, is stopping.",
      "Верно: остановка для высадки пассажира — это остановка.",
      "To‘g‘ri: yo‘lovchini tushirish uchun to‘xtash — bu to‘xtash."),
    L("Parking requires more than 10 minutes for a reason other than boarding or loading.",
      "Стоянка — это более 10 минут не для посадки или погрузки.",
      "To‘xtab turish — yo‘lovchi yoki yuk bilan bog‘liq bo‘lmagan holda 10 daqiqadan ortiq.")]},

 {"topic":"speed-distance","ref":"Rule 78","correct":1,
  "q":L("What is the maximum speed for a car in Tashkent and other cities?",
        "Какова максимальная скорость легкового автомобиля в Ташкенте и других городах?",
        "Toshkent va boshqa shaharlarda yengil avtomobil uchun eng yuqori tezlik qancha?"),
  "opts":[
    L("70 km/h.","70 км/ч.","70 km/soat."),
    L("60 km/h.","60 км/ч.","60 km/soat."),
    L("90 km/h.","90 км/ч.","90 km/soat.")],
  "why":L("The general built-up-area limit is 70 km/h, but in Tashkent, Nukus, regional and district centres and other urban settlements it is 60 km/h. Residential zones are limited to 20 km/h.",
          "Общий лимит в населённых пунктах — 70 км/ч, но в Ташкенте, Нукусе, областных и районных центрах и других городах — 60 км/ч. В жилых зонах — 20 км/ч.",
          "Aholi punktlarida umumiy cheklov 70 km/soat, lekin Toshkent, Nukus, viloyat va tuman markazlari hamda boshqa shaharlarda — 60 km/soat. Turar-joy hududlarida 20 km/soat."),
  "optwhy":[
    L("70 km/h is the general built-up-area limit, but cities have a lower one.",
      "70 км/ч — общий городской лимит, но в городах он ниже.",
      "70 km/soat — umumiy shahar cheklovi, lekin shaharlarda u pastroq."),
    L("Correct: cities and administrative centres are limited to 60 km/h.",
      "Верно: в городах и административных центрах — 60 км/ч.",
      "To‘g‘ri: shaharlar va ma’muriy markazlarda — 60 km/soat."),
    L("90 km/h is an out-of-town speed, not a city limit.",
      "90 км/ч — загородная скорость, не городской лимит.",
      "90 km/soat — shahar tashqarisidagi tezlik, shahar cheklovi emas.")]},

 {"topic":"road-contexts","ref":"Rule 78","correct":2,
  "q":L("What is the maximum speed in a residential zone?",
        "Какова максимальная скорость в жилой зоне?",
        "Turar-joy hududida eng yuqori tezlik qancha?"),
  "opts":[
    L("40 km/h.","40 км/ч.","40 km/soat."),
    L("30 km/h.","30 км/ч.","30 km/soat."),
    L("20 km/h.","20 км/ч.","20 km/soat.")],
  "why":L("In residential zones and adjoining areas, including the land between residential buildings, the speed limit is 20 km/h, and pedestrians have priority over vehicles there.",
          "В жилых зонах и на прилегающих территориях, включая дворы, ограничение скорости — 20 км/ч, и пешеходы имеют там преимущество.",
          "Turar-joy hududlari va tutash hududlarda, jumladan hovlilarda, tezlik cheklovi 20 km/soat, piyodalar esa u yerda ustun."),
  "optwhy":[
    L("40 km/h is not the residential-zone limit.",
      "40 км/ч — не лимит жилой зоны.",
      "40 km/soat — turar-joy hududi cheklovi emas."),
    L("30 km/h applies near schools, not across a residential zone.",
      "30 км/ч — у школ, а не в жилой зоне.",
      "30 km/soat — maktablar yonida, turar-joy hududida emas."),
    L("Correct: residential zones and courtyards are limited to 20 km/h.",
      "Верно: в жилых зонах и дворах — 20 км/ч.",
      "To‘g‘ri: turar-joy hududlari va hovlilarda — 20 km/soat.")]},

 {"topic":"towing","ref":"Rule 80","correct":0,
  "q":L("What is the maximum speed when towing a motor vehicle?",
        "Какова максимальная скорость при буксировке механического ТС?",
        "Mexanik transportni shatakka olishda eng yuqori tezlik qancha?"),
  "opts":[
    L("50 km/h on all roads.","50 км/ч на всех дорогах.","Barcha yo‘llarda 50 km/soat."),
    L("70 km/h on all roads.","70 км/ч на всех дорогах.","Barcha yo‘llarda 70 km/soat."),
    L("The normal limit for the road.","Обычный лимит для дороги.","Yo‘l uchun odatiy cheklov.")],
  "why":L("When one motor vehicle tows another, the speed must not exceed 50 km/h on any road. A towed vehicle is harder to steer and brake, so the lower limit keeps the combination controllable.",
          "При буксировке механического ТС скорость на любой дороге не должна превышать 50 км/ч. Буксируемым ТС труднее управлять и тормозить.",
          "Mexanik transportni shatakka olishda tezlik istalgan yo‘lda 50 km/soatdan oshmasligi kerak. Shatakdagi transportni boshqarish va tormozlash qiyinroq."),
  "optwhy":[
    L("Correct: towing is limited to 50 km/h on every road.",
      "Верно: буксировка — до 50 км/ч на любой дороге.",
      "To‘g‘ri: shatakda istalgan yo‘lda 50 km/soatgacha."),
    L("70 km/h is too high; the towing limit is 50 km/h.",
      "70 км/ч — слишком много; лимит буксировки — 50 км/ч.",
      "70 km/soat — ko‘p; shatak cheklovi 50 km/soat."),
    L("A fixed 50 km/h limit applies, not the road's usual limit.",
      "Действует фиксированный лимит 50 км/ч, а не обычный.",
      "Odatiy emas, qat’iy 50 km/soat cheklovi amal qiladi.")]},

 {"topic":"traffic-signals","ref":"Rule 31","correct":0,
  "q":L("What does a flashing green traffic signal mean?",
        "Что означает мигающий зелёный сигнал светофора?",
        "Svetoforning miltillovchi yashil signali nimani bildiradi?"),
  "opts":[
    L("Movement is still permitted, but the green phase is ending.",
      "Движение ещё разрешено, но зелёная фаза заканчивается.",
      "Harakatga hali ruxsat, lekin yashil faza tugayapti."),
    L("Movement is prohibited.","Движение запрещено.","Harakat taqiqlanadi."),
    L("The junction is uncontrolled.","Перекрёсток нерегулируемый.","Chorraha tartibga solinmagan.")],
  "why":L("A flashing green signal still permits movement and warns that it is about to change to a prohibiting signal. A flashing yellow, not green, is what indicates an uncontrolled junction.",
          "Мигающий зелёный разрешает движение и предупреждает о скорой смене на запрещающий. На нерегулируемый перекрёсток указывает мигающий жёлтый.",
          "Miltillovchi yashil harakatga ruxsat beradi va tez orada taqiqlovchi signalga almashishini ogohlantiradi. Tartibga solinmagan chorrahani esa miltillovchi sariq bildiradi."),
  "optwhy":[
    L("Correct: it permits movement and signals the green phase is ending.",
      "Верно: разрешает движение и предупреждает об окончании фазы.",
      "To‘g‘ri: harakatga ruxsat beradi va faza tugayotganini bildiradi."),
    L("Flashing green permits movement; it does not prohibit it.",
      "Мигающий зелёный разрешает, а не запрещает.",
      "Miltillovchi yashil ruxsat beradi, taqiqlamaydi."),
    L("An uncontrolled junction is shown by a flashing yellow signal.",
      "Нерегулируемый перекрёсток — это мигающий жёлтый.",
      "Tartibga solinmagan chorraha — miltillovchi sariq.")]},

 {"topic":"traffic-signals","ref":"Rule 31","correct":2,
  "q":L("What does a flashing yellow traffic signal mean?",
        "Что означает мигающий жёлтый сигнал светофора?",
        "Svetoforning miltillovchi sariq signali nimani bildiradi?"),
  "opts":[
    L("Movement is prohibited.","Движение запрещено.","Harakat taqiqlanadi."),
    L("You have priority over all other traffic.","У вас преимущество перед всеми.","Siz hammadan ustunsiz."),
    L("The junction is uncontrolled; apply priority signs and give-way rules.",
      "Перекрёсток нерегулируемый; действуют знаки приоритета и правила проезда.",
      "Chorraha tartibga solinmagan; ustunlik belgilari va yo‘l berish qoidalari amal qiladi.")],
  "why":L("A flashing yellow signal permits movement but means the junction or crossing is uncontrolled. You must then follow the priority signs and the give-way rules, not assume you have priority.",
          "Мигающий жёлтый разрешает движение, но означает нерегулируемый перекрёсток. Нужно руководствоваться знаками приоритета и правилами проезда.",
          "Miltillovchi sariq harakatga ruxsat beradi, lekin chorraha tartibga solinmaganini bildiradi. Ustunlik belgilari va yo‘l berish qoidalariga amal qilish kerak."),
  "optwhy":[
    L("A flashing yellow permits movement; it does not prohibit it.",
      "Мигающий жёлтый разрешает, а не запрещает.",
      "Miltillovchi sariq ruxsat beradi, taqiqlamaydi."),
    L("It gives no priority; priority comes from the signs and rules.",
      "Он не даёт преимущества; приоритет — по знакам и правилам.",
      "U ustunlik bermaydi; ustunlik belgilar va qoidalar bo‘yicha."),
    L("Correct: it marks an uncontrolled junction governed by signs and give-way rules.",
      "Верно: это нерегулируемый перекрёсток по знакам и правилам.",
      "To‘g‘ri: bu belgilar va yo‘l berish qoidalari amal qiladigan tartibga solinmagan chorraha.")]},

 {"topic":"intersections","ref":"Rule 105","correct":1,
  "q":L("At an uncontrolled junction of roads of equal priority, to whom do you give way?",
        "На нерегулируемом перекрёстке равнозначных дорог кому уступают дорогу?",
        "Teng ahamiyatli yo‘llarning tartibga solinmagan chorrahasida kimga yo‘l beriladi?"),
  "opts":[
    L("The vehicle approaching from the left.","ТС, приближающемуся слева.","Chapdan yaqinlashayotgan transportga."),
    L("The vehicle approaching from the right.","ТС, приближающемуся справа.","O‘ngdan yaqinlashayotgan transportga."),
    L("Nobody; you always go first.","Никому; вы всегда первый.","Hech kimga; siz doimo birinchisiz.")],
  "why":L("At a junction of equal roads, a driver of a non-rail vehicle gives way to vehicles approaching from the right. Trams have priority over non-rail vehicles whatever their direction.",
          "На перекрёстке равнозначных дорог водитель безрельсового ТС уступает тем, кто приближается справа. Трамвай имеет приоритет независимо от направления.",
          "Teng ahamiyatli yo‘llar chorrahasida relssiz transport haydovchisi o‘ngdan yaqinlashayotganlarga yo‘l beradi. Tramvay yo‘nalishidan qat’i nazar ustun."),
  "optwhy":[
    L("You give way to the right, not the left, at equal junctions.",
      "На равнозначных уступают правому, а не левому.",
      "Teng chorrahalarda chapga emas, o‘ngdagiga yo‘l beriladi."),
    L("Correct: the right-hand rule — give way to the vehicle on your right.",
      "Верно: правило «помехи справа».",
      "To‘g‘ri: «o‘ngdagi to‘siq» qoidasi."),
    L("At equal junctions you must yield to the right, not proceed freely.",
      "На равнозначных нужно уступить правому.",
      "Teng chorrahalarda o‘ngdagiga yo‘l berish kerak.")]},

 {"topic":"signals","ref":"Rule 51","correct":2,
  "q":L("Outside a built-up area, how far behind the vehicle must the warning triangle be placed?",
        "Вне населённого пункта на каком расстоянии ставится знак аварийной остановки?",
        "Aholi punktidan tashqarida avariya to‘xtash belgisi transportdan qancha orqaga qo‘yiladi?"),
  "opts":[
    L("At least 5 m.","Не менее 5 м.","Kamida 5 m."),
    L("At least 15 m.","Не менее 15 м.","Kamida 15 m."),
    L("At least 30 m.","Не менее 30 м.","Kamida 30 m.")],
  "why":L("The warning triangle must give other drivers timely warning: at least 15 m from the vehicle in built-up areas and at least 30 m outside them, where speeds are higher.",
          "Знак должен своевременно предупреждать: не менее 15 м в населённом пункте и не менее 30 м вне его, где скорости выше.",
          "Belgi boshqa haydovchilarni o‘z vaqtida ogohlantirishi kerak: aholi punktida kamida 15 m, tashqarida esa kamida 30 m, chunki tezlik yuqoriroq."),
  "optwhy":[
    L("5 m is too close to warn fast traffic in time.",
      "5 м — слишком близко для своевременного предупреждения.",
      "5 m — tez oqimni o‘z vaqtida ogohlantirish uchun juda yaqin."),
    L("15 m is the minimum inside built-up areas, not outside.",
      "15 м — минимум в населённом пункте, а не вне его.",
      "15 m — aholi punkti ichidagi minimum, tashqarida emas."),
    L("Correct: at least 30 m outside built-up areas.",
      "Верно: не менее 30 м вне населённого пункта.",
      "To‘g‘ri: aholi punktidan tashqarida kamida 30 m.")]},

 {"topic":"vehicle-condition","ref":"Annex 3, 5.1","correct":1,
  "q":L("What is the minimum remaining tyre tread depth for a category M1 car?",
        "Какова минимальная остаточная глубина протектора для легкового автомобиля категории M1?",
        "M1 toifali yengil avtomobil uchun shina protektorining eng kam qoldiq chuqurligi qancha?"),
  "opts":[
    L("1.0 mm.","1,0 мм.","1,0 mm."),
    L("1.6 mm.","1,6 мм.","1,6 mm."),
    L("2.0 mm.","2,0 мм.","2,0 mm.")],
  "why":L("For category M1 passenger cars the minimum remaining tread depth is 1.6 mm. Buses (M2, M3) need 2.0 mm and heavy lorries (N2, N3) 1.0 mm; below the limit the tyre must be replaced.",
          "Для легковых категории M1 минимальная глубина протектора — 1,6 мм. Автобусы (M2, M3) — 2,0 мм, тяжёлые грузовики (N2, N3) — 1,0 мм.",
          "M1 toifali yengil avtomobillar uchun protektorning eng kam chuqurligi 1,6 mm. Avtobuslar (M2, M3) — 2,0 mm, og‘ir yuk mashinalari (N2, N3) — 1,0 mm."),
  "optwhy":[
    L("1.0 mm is the limit for heavy lorries, not M1 cars.",
      "1,0 мм — для тяжёлых грузовиков, а не легковых M1.",
      "1,0 mm — og‘ir yuk mashinalari uchun, M1 emas."),
    L("Correct: M1 passenger cars require at least 1.6 mm.",
      "Верно: для M1 — не менее 1,6 мм.",
      "To‘g‘ri: M1 uchun kamida 1,6 mm."),
    L("2.0 mm is the limit for buses, not M1 cars.",
      "2,0 мм — для автобусов, а не легковых M1.",
      "2,0 mm — avtobuslar uchun, M1 emas.")]},

 {"topic":"driver-duties","ref":"Rule 9","correct":0,
  "q":L("Who must wear a seat belt in a vehicle fitted with belts?",
        "Кто обязан быть пристёгнут в ТС, оборудованном ремнями?",
        "Kamar bilan jihozlangan transportda kim kamar taqishi shart?"),
  "opts":[
    L("The driver and the front-seat passengers.",
      "Водитель и пассажиры переднего сиденья.",
      "Haydovchi va oldingi o‘rindiq yo‘lovchilari."),
    L("Only the driver.","Только водитель.","Faqat haydovchi."),
    L("Nobody, if the trip is short.","Никто, если поездка короткая.","Safar qisqa bo‘lsa, hech kim.")],
  "why":L("Before a vehicle with seat belts moves off, the driver and the front-seat passengers must fasten them. The exemptions are narrow and specific; a short trip is not one of them.",
          "Перед началом движения водитель и пассажиры переднего сиденья обязаны пристегнуться. Исключения узкие; короткая поездка к ним не относится.",
          "Transport harakatni boshlashdan oldin haydovchi va oldingi o‘rindiq yo‘lovchilari kamar taqishi shart. Istisnolar tor; qisqa safar ularga kirmaydi."),
  "optwhy":[
    L("Correct: both the driver and front-seat passengers must be belted.",
      "Верно: и водитель, и передние пассажиры.",
      "To‘g‘ri: haydovchi ham, oldingi yo‘lovchilar ham."),
    L("Front-seat passengers must also be belted, not only the driver.",
      "Пассажиры спереди тоже обязаны, не только водитель.",
      "Oldingi yo‘lovchilar ham shart, faqat haydovchi emas."),
    L("Trip length does not remove the seat-belt duty.",
      "Длина поездки не отменяет обязанность.",
      "Safar uzunligi kamar taqish majburiyatini bekor qilmaydi.")]},

 {"topic":"maneuvers-lanes","ref":"Rule 62","correct":2,
  "q":L("Where are U-turns prohibited?",
        "Где запрещён разворот?",
        "Qayerda qayrilib olish taqiqlanadi?"),
  "opts":[
    L("Only in tunnels.","Только в тоннелях.","Faqat tunnellarda."),
    L("Only on bridges.","Только на мостах.","Faqat ko‘priklarda."),
    L("At pedestrian crossings, on bridges, in tunnels, at level crossings and where visibility is under 100 m.",
      "На пешеходных переходах, мостах, в тоннелях, на переездах и при видимости менее 100 м.",
      "Piyodalar o‘tish joylarida, ko‘priklarda, tunnellarda, kesishmalarda va ko‘rinish 100 m dan kam joylarda.")],
  "why":L("U-turns are prohibited at pedestrian crossings, in tunnels, on bridges and overpasses and under them, at railway crossings, and anywhere visibility of the road in at least one direction is under 100 m.",
          "Разворот запрещён на пешеходных переходах, в тоннелях, на мостах и под ними, на переездах и там, где видимость менее 100 м.",
          "Qayrilib olish piyodalar o‘tish joylarida, tunnellarda, ko‘prik va ularning ostida, kesishmalarda va ko‘rinish 100 m dan kam joylarda taqiqlanadi."),
  "optwhy":[
    L("Tunnels are one case, but the ban covers several places.",
      "Тоннели — лишь один случай из нескольких.",
      "Tunnellar — bir holat, taqiq esa bir nechta joyni qamraydi."),
    L("Bridges are one case, but the ban covers several places.",
      "Мосты — лишь один случай из нескольких.",
      "Ko‘priklar — bir holat, taqiq esa bir nechta joyni qamraydi."),
    L("Correct: all these places prohibit a U-turn.",
      "Верно: во всех этих местах разворот запрещён.",
      "To‘g‘ri: bu joylarning barchasida qayrilish taqiqlanadi.")]},
]

def build():
    questions, expl, keys = [], {}, []
    for i, item in enumerate(Q):
        qid = f"{TEST_ID}:{i}"
        opts_en = [o["en"] for o in item["opts"]]
        questions.append({
            "n": i + 1, "img": None, "correct": item["correct"],
            "ru": {"q": item["q"]["ru"], "opts": [o["ru"] for o in item["opts"]]},
            "en": {"q": item["q"]["en"], "opts": opts_en},
            "uz": {"q": item["q"]["uz"], "opts": [o["uz"] for o in item["opts"]]},
            "id": qid,
        })
        expl[qid] = {
            "id": qid, "topicId": item["topic"], "reviewed": True,
            "why": item["why"], "options": item["optwhy"],
            "source": {**SRC, "reference": item["ref"]},
        }
        keys.append((qid, len(opts_en), item["correct"]))
    return questions, expl, keys

def replace_block(text, begin, end, body):
    """Replace a generated block delimited by begin/end markers, or append it."""
    pat = re.compile(re.escape(begin) + r".*?" + re.escape(end), re.S)
    block = begin + body + end
    return (pat.sub(lambda m: block, text, count=1), True) if pat.search(text) else (text + block, False)

def main():
    questions, expl, keys = build()
    assert len({q["id"] for q in questions}) == len(questions)

    # 1) data.js: append the new test into the TESTS array (before the final '];').
    data_path = APP / "data.js"
    data = data_path.read_text(encoding="utf8")
    data = re.sub(r",\{\"id\":\"" + TEST_ID + r"\".*?\"questions\":\[.*?\]\}(?=\];\s*$)", "", data, flags=re.S)
    test_obj = {"id": TEST_ID, "title": "58 - Shablon", "category": "templates", "questions": questions}
    assert data.rstrip().endswith("];")
    head = data.rstrip()[:-2]  # drop trailing '];'
    data_path.write_text(head + "," + json.dumps(test_obj, ensure_ascii=False) + "];\n", encoding="utf8")

    # 2) explanations: append a self-contained IIFE (replacing any prior one).
    expl_path = APP / "learning-explanations-complete.js"
    body = ("\n/* Added test 58 (authored from lex.uz Resolution 172). */\n"
            "(function(g){Object.assign(g.DriveContent.explanations," + json.dumps(expl, ensure_ascii=False) + ");"
            "for(const [id,x] of Object.entries(g.DriveContent.explanations))g.DriveContent.questionTopics[id]={topicId:x.topicId,reviewed:true};})(window);\n")
    etext = expl_path.read_text(encoding="utf8")
    etext = re.sub(r"\n/\* Added test 58 .*?\}\)\(window\);\n", "\n", etext, flags=re.S)  # strip prior add
    expl_path.write_text(etext.rstrip() + "\n" + body, encoding="utf8")

    # 3) bump the hard-coded bank size in build.cjs and the verifier.
    new_total = 1127 + len(questions)
    for path in (APP / "build.cjs", APP / "verify-learning-content.cjs"):
        t = path.read_text(encoding="utf8")
        t2 = t.replace("1127", str(new_total))
        path.write_text(t2, encoding="utf8")

    # 4) scoring-key migration for the backend (append keys to the current bank version only).
    rows = ",\n".join(f"('2026.10.21','{qid}','{TEST_ID}',{oc},{co})" for qid, oc, co in keys)
    (BACKEND / "question-key-add-test58.sql").write_text(
        "-- Scoring keys for the authored test 58 (lex.uz Resolution 172).\n"
        "-- Appends to the existing 2026.10.21 bank version; does not touch the hash-verified\n"
        "-- 1127-key set. Apply to the Supabase project before deploying a frontend that\n"
        "-- includes test 58, or cloud accounts cannot save attempts for it.\n"
        "begin;\ninsert into drive_private.question_keys(bank_version,question_id,test_id,option_count,correct_option) values\n"
        f"{rows}\non conflict(bank_version,question_id) do nothing;\n"
        "do $$ begin\n"
        f" if (select count(*) from drive_private.question_keys where bank_version='2026.10.21' and test_id='{TEST_ID}') <> {len(keys)} then raise exception 'Test 58 key count mismatch'; end if;\n"
        "end $$;\ncommit;\n", encoding="utf8")

    print(f"Added {len(questions)} questions as {TEST_ID}; bank total now {new_total}.")

if __name__ == "__main__":
    main()
