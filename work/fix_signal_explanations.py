"""Rewrites four explanations that described other turn signals than the pictures show (answers unchanged). Safe to run again."""
import json
P = 'outputs/driving-theory/learning-explanations-complete.js'
L = lambda en, ru, uz: dict(en=en, ru=ru, uz=uz)
NEW = {
"7-shablon:0": (L("At this equal-priority junction, yield to vehicles on your right and, when turning left, to oncoming traffic going straight. Green has nobody on its right and turns right first. The truck has green on its right, so it goes second. Red turns left across the truck’s path and goes last.",
  "На равнозначном перекрёстке уступают транспорту справа, а при повороте налево — ещё и встречному, который едет прямо. У зелёного нет помехи справа, он поворачивает направо первым. У грузовика зелёный справа, поэтому он едет вторым. Красный поворачивает налево, уступает встречному грузовику и проезжает последним.",
  "Teng ahamiyatli chorrahada o‘ngdagi transportga, chapga burilishda esa qarshidan to‘g‘ri kelayotganga ham yo‘l beriladi. Yashilning o‘ng tomonida hech kim yo‘q, u birinchi bo‘lib o‘ngga buriladi. Yuk mashinasining o‘ng tomonida yashil bor, shuning uchun u ikkinchi o‘tadi. Qizil chapga burilib, qarshidagi yuk mashinasiga yo‘l beradi va oxirida o‘tadi."),
 [L("Red turns left and must let the oncoming truck pass, so it goes last.", "Красный поворачивает налево и уступает встречному грузовику, поэтому едет последним.", "Qizil chapga buriladi va qarshidagi yuk mashinasiga yo‘l beradi, shuning uchun oxirida o‘tadi."),
  L("The truck yields to green on its right, then goes before the left-turning red car.", "Грузовик уступает зелёному справа и проезжает раньше красного, который поворачивает налево.", "Yuk mashinasi o‘ngdagi yashilga yo‘l beradi, so‘ng chapga burilayotgan qizildan oldin o‘tadi."),
  L("Green has nobody on its right and turns right, so it goes first.", "У зелёного нет помехи справа, он поворачивает направо и едет первым.", "Yashilning o‘ng tomonida hech kim yo‘q, u o‘ngga burilib birinchi o‘tadi.")]),
"10-shablon:14": (L("Red and blue come from opposite directions and both turn left, so their paths pass each other without crossing. Green turns right and stays in its own corner of the junction. No paths cross, so all three can go at the same time, keeping a safe distance and watching for other road users.",
  "Красный и синий едут навстречу друг другу и оба поворачивают налево, поэтому их траектории не пересекаются. Зелёный поворачивает направо и остаётся у своего угла перекрёстка. Пути не пересекаются, поэтому все трое могут ехать одновременно, соблюдая безопасный интервал и следя за другими участниками движения.",
  "Qizil va ko‘k bir-biriga qarshi kelib, ikkalasi ham chapga buriladi, shuning uchun ularning yo‘llari kesishmaydi. Yashil o‘ngga burilib, chorrahaning o‘z burchagida qoladi. Yo‘llar kesishmagani uchun uchalasi xavfsiz oraliqni saqlab va boshqa qatnashchilarni kuzatib, bir vaqtda o‘tishi mumkin."),
 [L("No waiting order is needed because the three paths do not cross.", "Очередь не нужна: три траектории не пересекаются.", "Uchala yo‘l kesishmagani uchun navbat kerak emas."),
  L("Blue does not have to go first: its left turn crosses neither red’s nor green’s path.", "Синему не нужно ехать первым: его левый поворот не пересекает пути красного и зелёного.", "Ko‘kning birinchi o‘tishi shart emas: uning chapga burilishi qizil va yashilning yo‘lini kesmaydi."),
  L("Two opposing left turns and one right turn do not cross, so all three go together.", "Два встречных левых поворота и один правый не пересекаются, поэтому все едут одновременно.", "Qarama-qarshi ikki chap burilish va bitta o‘ng burilish kesishmaydi, shuning uchun uchalasi birga o‘tadi.")]),
"14-shablon:13": (L("Yellow goes straight and has blue on its right, so it must wait. Blue goes straight and has nobody on its right. Green turns right, and its path crosses neither of the others, so it can go together with blue. Yellow crosses last.",
  "Жёлтый едет прямо, справа от него синий, поэтому он ждёт. Синий едет прямо, помехи справа у него нет. Зелёный поворачивает направо и не пересекает путь остальных, поэтому может ехать одновременно с синим. Жёлтый проезжает последним.",
  "Sariq to‘g‘ri yuradi va uning o‘ng tomonida ko‘k bor, shuning uchun u kutadi. Ko‘k to‘g‘ri yuradi, uning o‘ng tomonida hech kim yo‘q. Yashil o‘ngga buriladi va boshqalarning yo‘lini kesmaydi, shuning uchun ko‘k bilan birga o‘tishi mumkin. Sariq oxirida o‘tadi."),
 [L("Yellow yields to blue on its right and passes last.", "Жёлтый уступает синему справа и проезжает последним.", "Sariq o‘ngdagi ko‘kka yo‘l berib, oxirida o‘tadi."),
  L("Blue has nobody on its right, so it goes before yellow.", "У синего нет помехи справа, поэтому он едет раньше жёлтого.", "Ko‘kning o‘ng tomonida hech kim yo‘q, shuning uchun u sariqdan oldin o‘tadi."),
  L("Green turns right without crossing the others and does not have to wait until the end.", "Зелёный поворачивает направо, никому не мешает и не должен ждать до конца.", "Yashil o‘ngga burilib, hech kimga xalaqit bermaydi va oxirigacha kutishi shart emas.")]),
"25-shablon:13": (L("Green and blue turn right, each staying in its own corner of the junction. Red turns left, and its path crosses neither of them. Nobody is in anyone’s way, so all three can go at the same time while checking for pedestrians.",
  "Зелёный и синий поворачивают направо, каждый у своего угла перекрёстка. Красный поворачивает налево, и его путь не пересекает их траектории. Никто никому не мешает, поэтому все трое могут ехать одновременно, следя за пешеходами.",
  "Yashil va ko‘k o‘ngga buriladi, har biri chorrahaning o‘z burchagida qoladi. Qizil chapga buriladi va uning yo‘li ular bilan kesishmaydi. Hech kim hech kimga xalaqit bermaydi, shuning uchun uchalasi piyodalarni kuzatib, bir vaqtda o‘tishi mumkin."),
 [L("The three paths do not cross, so all can go at the same time.", "Три траектории не пересекаются, поэтому все могут ехать одновременно.", "Uchala yo‘l kesishmaydi, shuning uchun hammasi bir vaqtda o‘tishi mumkin."),
  L("This order is not needed because nobody is in anyone’s way.", "Такая очередь не нужна: никто никому не мешает.", "Bunday navbat kerak emas, chunki hech kim hech kimga xalaqit bermaydi."),
  L("Red does not have to wait: its left turn crosses neither right turn.", "Красному не нужно ждать: его левый поворот не пересекает правые повороты.", "Qizilning kutishi shart emas: uning chapga burilishi o‘ngga burilishlar bilan kesishmaydi."),
  L("Blue does not have to wait: its right turn is clear of the other two.", "Синему не нужно ждать: его правый поворот не пересекает пути двух других.", "Ko‘kning kutishi shart emas: uning o‘ngga burilishi qolgan ikkalasining yo‘lini kesmaydi.")]),
}
s = open(P, encoding='utf8', newline='').read()
for k, (why, opts) in NEW.items():
    key = json.dumps(k) + ':{"id":'; assert s.count(key) == 1, k; i = s.index(key) + len(json.dumps(k)) + 1
    old, n = json.JSONDecoder().raw_decode(s[i:]); assert len(old['options']) == len(opts); old['why'] = why; old['options'] = opts
    s = s[:i] + json.dumps(old, ensure_ascii=False, separators=(',', ':')) + s[i + n:]
open(P, 'w', encoding='utf8', newline='').write(s)
