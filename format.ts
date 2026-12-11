/** 1234 -> "1.234" (kiểu Việt Nam; tự viết để không phụ thuộc Intl trên thiết bị) */
export const fmt = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
