-- Bo'lim sahifalari va kurs kartochkalari uchun fon rasmi (Pexels litsenziyasi, bepul)
ALTER TABLE field_sections ADD COLUMN cover_url TEXT;

UPDATE field_sections SET cover_url = '/sections/' || slug || '.jpg'
 WHERE slug IN ('boshlangich-talim','maktabgacha-talim','jismoniy-madaniyat','musiqa','tasviriy-sanat','matematika','fizika',
                'informatika','kimyo','biologiya','geografiya','tarix','ona-tili','ingliz-tili','rus-tili','texnologiya',
                'dasturiy-injiniring','kiberxavfsizlik','robototexnika','suniy-intellekt','kompyuter-savodxonligi',
                'grafik-dizayn','raqamli-marketing','mobilografiya','tadbirkorlik');
