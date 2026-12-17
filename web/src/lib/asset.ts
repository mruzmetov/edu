/** Saytning o'z fayllari ("/banners/...", "/fields/...") demo build'da ham ishlashi uchun BASE_URL bilan */
export const assetUrl = (url: string) => (url.startsWith('/') && !url.startsWith('//') ? `${import.meta.env.BASE_URL}${url.slice(1)}` : url)
