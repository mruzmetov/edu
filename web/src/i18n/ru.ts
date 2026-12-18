// Rus tili lug'ati alohida JS bo'lagi bo'lib yuklanadi (index.ts dagi setLocale):
// o'zbek tilidagi foydalanuvchi uni umuman yuklamaydi.
import ru from './ru.json'
import publicRu from './sections/public.ru.json'
import learnRu from './sections/learn.ru.json'
import adminRu from './sections/admin.ru.json'
import { merge } from './merge'

export default merge(ru, publicRu, learnRu, adminRu)
