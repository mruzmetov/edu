// Sahifa chizilishidan oldin mavzuni qo'yadi (lib/theme.ts bilan bir xil kalit). Standart: yorug' rejim;
// qorong'i faqat foydalanuvchi o'zi tanlagan bo'lsa. Alohida faylda: CSP ichki (inline) skriptga ruxsat bermaydi.
try {
  if (localStorage.getItem('edu.theme') === 'dark') {
    document.documentElement.dataset.theme = 'dark'
    document.querySelector('meta[name="theme-color"]').setAttribute('content', '#120d1f')
  }
} catch (e) {}
