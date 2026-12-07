import { useMemo } from 'react';
import ProductCollectionCard from '../ProductCollectionCard/ProductCollectionCard';
import {
  getProductName,
  getProductDescription,
  getProductShortDescription,
} from '../../utils/productHelpers';
import './SectionProducts.css';

const FILTER_LABELS = {
  ar: { gold: 'ذهب', silver: 'فضة', accessories: 'إكسسوارات' },
  en: { gold: 'Gold', silver: 'Silver', accessories: 'Accessories' },
};

const SectionProducts = ({
  sections,
  products,
  onProductClick,
  onContactClick,
  searchQuery = '',
  language = 'ar',
  activeFilter = 'gold',
  onFilterChange,
}) => {
  const texts = {
    ar: {
      noProductsInFilter: 'لا توجد منتجات مطابقة في هذا التصنيف حالياً.',
      tryOtherFilter: 'تصفح تصنيفاً آخر:',
    },
    en: {
      noProductsInFilter: 'No matching products in this category right now.',
      tryOtherFilter: 'Explore another category:',
    },
  };

  const t = texts[language] || texts.ar;
  const filterType = activeFilter === null || activeFilter === 'gold' ? 'gold' : activeFilter;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const { sectionGroups, noSectionProducts, availableOtherFilters } = useMemo(() => {
    const matchesSearch = (product) => {
      if (!normalizedQuery) return true;
      const haystack = [
        getProductName(product, 'ar'),
        getProductName(product, 'en'),
        getProductDescription(product, 'ar'),
        getProductDescription(product, 'en'),
        getProductShortDescription(product, 'ar'),
        getProductShortDescription(product, 'en'),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    };

    const groups = (sections || [])
      .map((section) => {
        const items = products.filter(
          (p) =>
            p.section === section.id &&
            p.type === filterType &&
            matchesSearch(p),
        );
        return { section, items };
      })
      .filter((group) => group.items.length > 0);

    const orphanItems = products.filter(
      (p) => !p.section && p.type === filterType && matchesSearch(p),
    );

    const otherTypes = ['gold', 'silver', 'accessories'].filter(
      (typeKey) =>
        typeKey !== filterType && products.some((p) => p.type === typeKey),
    );

    return {
      sectionGroups: groups,
      noSectionProducts: orphanItems,
      availableOtherFilters: otherTypes,
    };
  }, [sections, products, filterType, normalizedQuery]);

  const handleContactClick = (product) => {
    if (onContactClick) {
      onContactClick(product);
    }
  };

  if (!sections || sections.length === 0) {
    return null;
  }

  const hasAnyVisibleProducts =
    sectionGroups.length > 0 || noSectionProducts.length > 0;

  if (!hasAnyVisibleProducts && products.length > 0) {
    const labels = FILTER_LABELS[language] || FILTER_LABELS.ar;
    return (
      <section className="section-products-container">
        <div className="container">
          <div className="no-products-message">
            <p>{t.noProductsInFilter}</p>
            {onFilterChange && availableOtherFilters.length > 0 && (
              <div className="empty-filter-suggestions">
                <span className="empty-filter-label">{t.tryOtherFilter}</span>
                <div className="empty-filter-buttons">
                  {availableOtherFilters.map((typeKey) => (
                    <button
                      key={typeKey}
                      type="button"
                      className="empty-filter-btn"
                      onClick={() => onFilterChange(typeKey)}
                    >
                      {labels[typeKey]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="section-products-container">
      {sectionGroups.map(({ section, items }) => (
        <section
          key={section.id}
          className="product-section"
          id={`section-${section.id}`}
          style={{ transition: 'opacity 0.4s ease-in-out' }}
        >
          <div className="container">
            <div className="section-header">
              <h2 className="section-title">
                {language === 'ar' ? section.title_ar : section.title_en}
                <span
                  style={{
                    fontSize: '1.2rem',
                    color: '#6c757d',
                    marginInlineStart: '10px',
                    alignSelf: 'center',
                    fontWeight: 'normal',
                  }}
                >
                  ({items.length})
                </span>
              </h2>
            </div>

            <div className="product-collection-grid">
              {items.map((product) => (
                <ProductCollectionCard
                  key={product.id}
                  product={product}
                  onProductClick={onProductClick}
                  onContactClick={handleContactClick}
                  language={language}
                />
              ))}
            </div>
          </div>
        </section>
      ))}

      {noSectionProducts.length > 0 && (
        <section className="product-section" id="no-section">
          <div className="container">
            <div className="section-header">
              <h2 className="section-title">
                {language === 'ar' ? 'منتجات أخرى' : 'Other Products'}
              </h2>
            </div>

            <div className="product-collection-grid">
              {noSectionProducts.map((product) => (
                <ProductCollectionCard
                  key={product.id}
                  product={product}
                  onProductClick={onProductClick}
                  onContactClick={handleContactClick}
                  language={language}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

export default SectionProducts;
