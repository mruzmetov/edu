-- Boshlang'ich bannerlarga rasm (web/public/img/banners, Unsplash License).
-- Faqat rasmi bo'sh bannerlar yangilanadi: admin qo'ygan rasm o'zgarmaydi.
UPDATE banners SET image_url = '/img/banners/attestatsiya.webp'
  WHERE image_url IS NULL AND link_url = '/attestatsiya';
UPDATE banners SET image_url = '/img/banners/kiberxavfsizlik.webp'
  WHERE image_url IS NULL AND title_uz LIKE 'Kiberxavfsizlik%';
UPDATE banners SET image_url = '/img/banners/python.webp'
  WHERE image_url IS NULL AND title_uz LIKE 'Python%';
