// Offline-safe luxury jewelry placeholder (no external network dependency)
export const PLACEHOLDER_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">` +
      `<rect width="400" height="400" fill="#f7f4ec"/>` +
      `<rect x="16" y="16" width="368" height="368" rx="14" fill="none" stroke="#d4af37" stroke-opacity="0.35" stroke-width="2"/>` +
      `<circle cx="200" cy="182" r="48" fill="none" stroke="#d4af37" stroke-width="4"/>` +
      `<polygon points="200,116 218,136 200,152 182,136" fill="#d4af37" fill-opacity="0.85"/>` +
      `<text x="200" y="270" text-anchor="middle" font-family="Georgia, serif" font-size="18" fill="#8b7335" letter-spacing="3">ALHUSSIENY</text>` +
      `</svg>`,
  );

export const getImageUrl = (product, { width } = {}) => {
  if (!product) return PLACEHOLDER_IMAGE;
  let url = product.image_file || product.image_url || product.image || PLACEHOLDER_IMAGE;

  if (
    width &&
    typeof url === 'string' &&
    url.includes('res.cloudinary.com') &&
    !url.includes('upload/w_')
  ) {
    url = url.replace('/upload/', `/upload/w_${width},f_webp,q_auto/`);
  }

  return url;
};

export const handleImageError = (e) => {
  const img = e?.currentTarget;
  if (!img || img.dataset.fallbackApplied === 'true') return;
  img.dataset.fallbackApplied = 'true';
  img.src = PLACEHOLDER_IMAGE;
};

export const getProductName = (product, language = 'ar') => {
  if (!product) return '';
  return language === 'ar'
    ? product.name_ar || product.arabic_name || product.name || 'منتج'
    : product.name_en || product.english_name || product.name || 'Product';
};

export const getProductDescription = (product, language = 'ar') => {
  if (!product) return '';
  return language === 'ar'
    ? product.description_ar || product.description || ''
    : product.description_en || product.description || '';
};

export const getProductShortDescription = (product, language = 'ar') => {
  if (!product) return '';
  const direct =
    language === 'ar'
      ? product.shortDescription_ar || product.shortDescription
      : product.shortDescription_en || product.shortDescription;
  if (direct) return direct;

  const fullDesc = getProductDescription(product, language);
  if (!fullDesc) return '';
  return fullDesc.length > 50 ? `${fullDesc.substring(0, 50)}...` : fullDesc;
};

export const formatPrice = (price, language = 'ar') => {
  if (price === null || price === undefined || price === '') {
    return language === 'ar' ? 'غير متاح' : 'N/A';
  }
  const numeric = parseFloat(price);
  if (Number.isNaN(numeric) || numeric <= 0) {
    return language === 'ar' ? 'غير متاح' : 'N/A';
  }
  const formatted = (Math.ceil(numeric / 5) * 5).toLocaleString();
  return language === 'ar' ? `${formatted} ج.م` : `EGP ${formatted}`;
};

const BADGE_TRANSLATIONS = {
  ar: {
    'New Arrival': 'وصل حديثاً',
    'Best Seller': 'الأكثر مبيعاً',
    'Limited Edition': 'إصدار محدود',
  },
  en: {
    'New Arrival': 'New Arrival',
    'Best Seller': 'Best Seller',
    'Limited Edition': 'Limited Edition',
  },
};

const STOCK_TRANSLATIONS = {
  ar: {
    'In Stock': 'متوفر',
    'Limited Stock': 'مخزون محدود',
    'Out of Stock': 'غير متوفر',
  },
  en: {
    'In Stock': 'In Stock',
    'Limited Stock': 'Limited Stock',
    'Out of Stock': 'Out of Stock',
  },
};

export const translateBadge = (badge, language = 'ar') => {
  return BADGE_TRANSLATIONS[language]?.[badge] || badge;
};

export const translateStock = (stock, language = 'ar') => {
  return STOCK_TRANSLATIONS[language]?.[stock] || stock;
};
