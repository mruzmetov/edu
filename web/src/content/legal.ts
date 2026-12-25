import { SUPPORT_PHONE_DISPLAY } from '../../../shared/contact'

/**
 * Foydalanish shartlari va maxfiylik siyosati matnlari (o'zbek va rus tillarida).
 * Matn sayt haqiqatan nima qilishini tasvirlaydi: yangi turdagi ma'lumot saqlana boshlasa yoki
 * to'lov tartibi o'zgarsa, shu faylni ham yangilang va UPDATED sanasini o'zgartiring.
 */
export type LegalDoc = 'terms' | 'privacy'
export type LegalLang = 'uz' | 'ru'

export interface LegalSection {
  title: string
  /** Oddiy xatboshilar */
  text?: string[]
  /** Ro'yxat bandlari */
  items?: string[]
}
export interface LegalText {
  title: string
  lead: string
  sections: LegalSection[]
}

/** Oxirgi yangilangan sana (YYYY-MM-DD) */
export const LEGAL_UPDATED = '2026-12-24'

const BOT = '@zinnuraxon_edubot'

export const LEGAL: Record<LegalDoc, Record<LegalLang, LegalText>> = {
  terms: {
    uz: {
      title: 'Foydalanish shartlari',
      lead: "Zinnuraxon Education platformasidan foydalanish qoidalari. Saytga kirish orqali siz shu shartlarga rozilik bildirasiz.",
      sections: [
        {
          title: '1. Platforma haqida',
          text: [
            "Zinnuraxon Education (keyingi o'rinlarda: Platforma) onlayn ta'lim xizmati: video darslar, prezentatsiyalar, testlar, simulyatsiyalar va kurs yakunidagi sertifikat.",
            "Platforma hozir sinov rejimida ishlamoqda: ayrim bo'limlar o'zgarishi, vaqtincha ishlamasligi mumkin.",
          ],
        },
        {
          title: '2. Hisob va kirish',
          items: [
            "Kirish faqat Telegram orqali amalga oshiriladi, parol ishlatilmaydi. Hisobingiz Telegram akkauntingizga bog'lanadi.",
            "Bitta hisobdan bitta odam foydalanadi. Hisobni boshqa shaxsga berish yoki sotish mumkin emas.",
            "Telegram akkauntingiz xavfsizligi uchun o'zingiz javobgarsiz.",
          ],
        },
        {
          title: '3. Bepul va pullik kurslar',
          items: [
            "Bepul kurslarga yozilish uchun to'lov talab qilinmaydi.",
            "Pullik kursning narxi kurs sahifasida ko'rsatiladi. Har bir pullik kursda bitta tanishuv darsi bepul ochiq.",
            "To'lov operator orqali kelishiladi: saytdagi chat yoki telefon orqali. Sayt bank kartasi ma'lumotlarini so'ramaydi va saqlamaydi.",
            "To'lov tasdiqlangach, operator kursga kirishni ochadi. Kirish shu kursga, shu hisob uchun beriladi.",
            "Pulni qaytarish masalasi O'zbekiston Respublikasi qonunchiligiga muvofiq, operatorga murojaat asosida ko'rib chiqiladi.",
          ],
        },
        {
          title: '4. Testlar va sertifikat',
          items: [
            "Sertifikat kursdagi barcha testlar o'tish balidan yuqori topshirilgandan keyin beriladi.",
            "Sertifikatdagi QR kod va raqam orqali uning haqiqiyligini istalgan kishi saytda tekshira oladi.",
            "Sertifikat Platformaning kursni tugatganlik haqidagi hujjati bo'lib, davlat namunasidagi hujjat hisoblanmaydi.",
            "Test javoblarini boshqalarga tarqatish, boshqa shaxs o'rniga test topshirish yoki natijani aldov yo'li bilan olish taqiqlanadi. Bunday holda natija va sertifikat bekor qilinishi mumkin.",
          ],
        },
        {
          title: '5. Materiallardan foydalanish',
          text: [
            "Darslar, videolar, prezentatsiyalar va test savollari Platforma hamda kurs mualliflariga tegishli. Ulardan shaxsiy o'qish uchun foydalanasiz; ruxsatsiz nusxalash, tarqatish yoki sotish mumkin emas.",
          ],
        },
        {
          title: '6. Chat va AI yordamchi',
          items: [
            "Saytdagi chatda AI yordamchi va operator javob beradi. AI yordamchi xato qilishi mumkin: narx, to'lov va kirish bo'yicha yakuniy ma'lumotni operator beradi.",
            "Chatda haqoratli, noqonuniy yoki reklama xabarlarini yuborish mumkin emas.",
          ],
        },
        {
          title: '7. Hisobni cheklash',
          text: ["Shartlar buzilganda ma'muriyat hisobni bloklashi yoki kursga kirishni yopishi mumkin."],
        },
        {
          title: '8. Javobgarlik',
          text: [
            "Platforma xizmatni uzluksiz va xatosiz ishlashiga harakat qiladi, lekin texnik uzilishlar bo'lishi mumkin. Kurslar bilim berish uchun mo'ljallangan; imtihon, attestatsiya yoki ishga qabul natijasi kafolatlanmaydi.",
          ],
        },
        {
          title: "9. Shartlarning o'zgarishi",
          text: ["Shartlar yangilanishi mumkin. Yangi tahrir shu sahifada e'lon qilinadi va e'lon qilingan kundan kuchga kiradi."],
        },
        {
          title: "10. Bog'lanish",
          text: [`Savol va murojaatlar uchun: saytdagi chat, Telegram bot ${BOT} yoki telefon ${SUPPORT_PHONE_DISPLAY}.`],
        },
      ],
    },
    ru: {
      title: 'Условия использования',
      lead: 'Правила пользования платформой Zinnuraxon Education. Входя на сайт, вы соглашаетесь с этими условиями.',
      sections: [
        {
          title: '1. О платформе',
          text: [
            'Zinnuraxon Education (далее: Платформа) — сервис онлайн-обучения: видеоуроки, презентации, тесты, симуляции и сертификат по окончании курса.',
            'Сейчас Платформа работает в тестовом режиме: отдельные разделы могут меняться или временно не работать.',
          ],
        },
        {
          title: '2. Аккаунт и вход',
          items: [
            'Вход выполняется только через Telegram, пароль не используется. Аккаунт привязан к вашему Telegram.',
            'Одним аккаунтом пользуется один человек. Передавать или продавать аккаунт нельзя.',
            'За безопасность своего Telegram-аккаунта отвечаете вы.',
          ],
        },
        {
          title: '3. Бесплатные и платные курсы',
          items: [
            'Запись на бесплатные курсы не требует оплаты.',
            'Цена платного курса указана на странице курса. В каждом платном курсе один ознакомительный урок открыт бесплатно.',
            'Оплата согласуется с оператором: через чат на сайте или по телефону. Сайт не запрашивает и не хранит данные банковских карт.',
            'После подтверждения оплаты оператор открывает доступ к курсу. Доступ выдаётся на этот курс и на этот аккаунт.',
            'Вопрос возврата денег рассматривается по обращению к оператору в соответствии с законодательством Республики Узбекистан.',
          ],
        },
        {
          title: '4. Тесты и сертификат',
          items: [
            'Сертификат выдаётся после того, как все тесты курса сданы выше проходного балла.',
            'Подлинность сертификата любой человек может проверить на сайте по QR-коду и номеру.',
            'Сертификат является документом Платформы об окончании курса и не является документом государственного образца.',
            'Запрещено распространять ответы на тесты, сдавать тест за другого человека или получать результат обманом. В таком случае результат и сертификат могут быть аннулированы.',
          ],
        },
        {
          title: '5. Использование материалов',
          text: [
            'Уроки, видео, презентации и тестовые вопросы принадлежат Платформе и авторам курсов. Вы используете их для личного обучения; копировать, распространять или продавать их без разрешения нельзя.',
          ],
        },
        {
          title: '6. Чат и AI-помощник',
          items: [
            'В чате на сайте отвечают AI-помощник и оператор. AI-помощник может ошибаться: окончательную информацию о цене, оплате и доступе даёт оператор.',
            'В чате нельзя отправлять оскорбительные, незаконные или рекламные сообщения.',
          ],
        },
        {
          title: '7. Ограничение аккаунта',
          text: ['При нарушении условий администрация может заблокировать аккаунт или закрыть доступ к курсу.'],
        },
        {
          title: '8. Ответственность',
          text: [
            'Платформа старается работать без перебоев и ошибок, но технические сбои возможны. Курсы предназначены для получения знаний; результат экзамена, аттестации или трудоустройства не гарантируется.',
          ],
        },
        {
          title: '9. Изменение условий',
          text: ['Условия могут обновляться. Новая редакция публикуется на этой странице и действует со дня публикации.'],
        },
        {
          title: '10. Контакты',
          text: [`Вопросы и обращения: чат на сайте, Telegram-бот ${BOT} или телефон ${SUPPORT_PHONE_DISPLAY}.`],
        },
      ],
    },
  },

  privacy: {
    uz: {
      title: 'Maxfiylik siyosati',
      lead: "Platforma qanday ma'lumotlarni to'playdi, nima uchun ishlatadi va ularni qanday boshqarishingiz mumkin.",
      sections: [
        {
          title: "1. Qanday ma'lumotlar to'planadi",
          items: [
            "Telegram orqali kirganda: Telegram ID, ism, familiya, foydalanuvchi nomi (username), profil rasmi va Telegram ilovasi tili. Telefon raqamingiz va Telegram yozishmalaringiz olinmaydi.",
            "O'qish jarayoni: yozilgan kurslar, ko'rilgan darslar, test va mashq natijalari (aniqlik, tezlik, adashgan harflar), urinishlar soni, to'plangan XP. Mashqda bosgan har bir tugmangiz emas, faqat yakuniy hisob saqlanadi; mashq natijalari 180 kundan keyin o'chiriladi.",
            "Sertifikat: sertifikatga yozish uchun o'zingiz kiritgan ism-familiya, kurs nomi va berilgan sana.",
            "Chat: AI yordamchi va operator bilan yozishmalaringiz (saytga kirgan bo'lsangiz saqlanadi; mehmon suhbati saqlanmaydi).",
            "To'lov qaydi: qaysi kursga kirish ochilgani, summa, to'lov usuli va operator izohi. Bank kartasi ma'lumotlari saytga kiritilmaydi va saqlanmaydi.",
            "Texnik ma'lumot: kirish sessiyasi va suiiste'moldan himoya uchun IP manzilning qaytarib bo'lmaydigan (xeshlangan) ko'rinishi.",
          ],
        },
        {
          title: "2. Nima uchun ishlatiladi",
          items: [
            "Hisobingizga kirish va uni himoya qilish.",
            "Kurslarni ko'rsatish, natijalarni saqlash va sertifikat berish.",
            "Savollaringizga javob berish va pullik kursga kirishni ochish.",
            "Darslar, muddatlar va e'lonlar haqida saytda hamda Telegram bot orqali eslatma yuborish.",
          ],
          text: ["Ma'lumotlaringiz sotilmaydi va reklama uchun uchinchi shaxslarga berilmaydi."],
        },
        {
          title: "3. Boshqalarga nima ko'rinadi",
          items: [
            "Sertifikat tekshirilganda (QR kod yoki raqam orqali) sertifikatdagi ism-familiya, kurs nomi va sana ko'rinadi.",
            "Kurs o'qituvchisi o'z kursiga yozilgan o'quvchilarning ismini, Telegram foydalanuvchi nomini va shu kursdagi natijalarini ko'radi: nechta darsni boshlagani, qaysi testlardan o'tgani, o'rtacha bali va oxirgi faollik vaqti. Boshqa kurslardagi natijalar unga ko'rinmaydi.",
            "Ma'muriyat hisobingiz, natijalaringiz va chatdagi murojaatlaringizni ko'ra oladi.",
          ],
        },
        {
          title: "4. Qayerda saqlanadi",
          text: [
            "Sayt va ma'lumotlar bazasi Cloudflare bulut xizmatida joylashgan; uning serverlari O'zbekistondan tashqarida ham joylashgan. AI yordamchiga yozgan savollaringiz javob tayyorlash uchun Cloudflare Workers AI xizmatida qayta ishlanadi.",
            "Telegram orqali yuboriladigan xabarlar Telegram xizmati qoidalari asosida yetkaziladi.",
          ],
        },
        {
          title: "5. Brauzerda saqlanadigan ma'lumotlar",
          text: [
            "Sayt bitta sessiya cookie faylidan foydalanadi: u hisobga kirib turish uchun kerak. Tanlangan til va yorug'/qorong'i rejim brauzeringiz xotirasida saqlanadi. Reklama yoki kuzatuv cookie fayllari ishlatilmaydi.",
          ],
        },
        {
          title: "6. Qancha muddat saqlanadi",
          text: [
            "Ma'lumotlar hisobingiz mavjud bo'lgan davrda saqlanadi. Berilgan sertifikatlar uning haqiqiyligini tekshirish mumkin bo'lishi uchun saqlanib qoladi.",
          ],
        },
        {
          title: '7. Sizning huquqlaringiz',
          items: [
            "O'zingiz haqingizdagi ma'lumotlarni so'rash va ularni tuzattirish.",
            "Hisobingiz va unga bog'liq ma'lumotlarni o'chirishni so'rash.",
            "Telegram botni to'xtatib (bloklab), eslatmalarni olmaslik.",
          ],
          text: [`Murojaat uchun: saytdagi chat, Telegram bot ${BOT} yoki telefon ${SUPPORT_PHONE_DISPLAY}.`],
        },
        {
          title: "8. Siyosatning o'zgarishi",
          text: ["Siyosat yangilanishi mumkin. Yangi tahrir shu sahifada e'lon qilinadi."],
        },
      ],
    },
    ru: {
      title: 'Политика конфиденциальности',
      lead: 'Какие данные собирает Платформа, зачем они используются и как вы можете ими управлять.',
      sections: [
        {
          title: '1. Какие данные собираются',
          items: [
            'При входе через Telegram: Telegram ID, имя, фамилия, имя пользователя (username), фото профиля и язык приложения Telegram. Номер телефона и ваша переписка в Telegram не запрашиваются.',
            'Обучение: курсы, на которые вы записаны, просмотренные уроки, результаты тестов и упражнений (точность, скорость, буквы с ошибками), число попыток, набранные XP. В упражнениях сохраняется только итог, а не каждое нажатие клавиши; результаты упражнений удаляются через 180 дней.',
            'Сертификат: имя и фамилия, которые вы сами указали для сертификата, название курса и дата выдачи.',
            'Чат: ваша переписка с AI-помощником и оператором (сохраняется, если вы вошли на сайт; разговор гостя не сохраняется).',
            'Запись об оплате: к какому курсу открыт доступ, сумма, способ оплаты и комментарий оператора. Данные банковской карты на сайте не вводятся и не хранятся.',
            'Технические данные: сессия входа и необратимый (хешированный) вид IP-адреса для защиты от злоупотреблений.',
          ],
        },
        {
          title: '2. Зачем они используются',
          items: [
            'Вход в аккаунт и его защита.',
            'Показ курсов, сохранение результатов и выдача сертификата.',
            'Ответы на ваши вопросы и открытие доступа к платному курсу.',
            'Напоминания об уроках, сроках и объявлениях на сайте и через Telegram-бот.',
          ],
          text: ['Ваши данные не продаются и не передаются третьим лицам для рекламы.'],
        },
        {
          title: '3. Что видно другим',
          items: [
            'При проверке сертификата (по QR-коду или номеру) видны имя и фамилия из сертификата, название курса и дата.',
            'Преподаватель курса видит имена учеников, записанных на его курс, их имя пользователя в Telegram и результаты в этом курсе: сколько уроков начато, какие тесты пройдены, средний балл и время последней активности. Результаты в других курсах ему не видны.',
            'Администрация может видеть ваш аккаунт, результаты и обращения в чате.',
          ],
        },
        {
          title: '4. Где хранятся данные',
          text: [
            'Сайт и база данных размещены в облачном сервисе Cloudflare; его серверы находятся в том числе за пределами Узбекистана. Вопросы, которые вы пишете AI-помощнику, обрабатываются сервисом Cloudflare Workers AI для подготовки ответа.',
            'Сообщения через Telegram доставляются по правилам сервиса Telegram.',
          ],
        },
        {
          title: '5. Данные в браузере',
          text: [
            'Сайт использует один сессионный cookie-файл: он нужен, чтобы оставаться в аккаунте. Выбранный язык и светлая/тёмная тема хранятся в памяти вашего браузера. Рекламные и отслеживающие cookie не используются.',
          ],
        },
        {
          title: '6. Срок хранения',
          text: [
            'Данные хранятся, пока существует ваш аккаунт. Выданные сертификаты сохраняются, чтобы их подлинность можно было проверить.',
          ],
        },
        {
          title: '7. Ваши права',
          items: [
            'Запросить сведения о себе и попросить их исправить.',
            'Попросить удалить аккаунт и связанные с ним данные.',
            'Остановить (заблокировать) Telegram-бота, чтобы не получать напоминания.',
          ],
          text: [`Для обращений: чат на сайте, Telegram-бот ${BOT} или телефон ${SUPPORT_PHONE_DISPLAY}.`],
        },
        {
          title: '8. Изменение политики',
          text: ['Политика может обновляться. Новая редакция публикуется на этой странице.'],
        },
      ],
    },
  },
}
