import { useState, useMemo } from 'react';
import CategoriesBar from '../CategoriesBar/CategoriesBar';
import ProductCollectionCard from '../ProductCollectionCard/ProductCollectionCard';
import {
  getProductName,
  getProductDescription,
  getProductShortDescription,
} from '../../utils/productHelpers';
import './ProductGrid.css';

const ProductGrid = ({
  products,
  onProductClick,
  onContactClick,
  searchQuery = '',
  language = 'ar',
  activeFilter = null,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const texts = {
    ar: {
      ourCollection: 'مجموعتنا',
      noProducts: 'لا توجد منتجات في هذه الفئة.',
    },
    en: {
      ourCollection: 'Our Collection',
      noProducts: 'No products found in this category.',
    },
  };

  const t = texts[language] || texts.ar;

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      const matchesType = !activeFilter || product.type === activeFilter;
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory;

      if (!matchesType || !matchesCategory) return false;
      if (!normalizedQuery) return true;

      const searchableText = [
        getProductName(product, 'ar'),
        getProductName(product, 'en'),
        getProductDescription(product, 'ar'),
        getProductDescription(product, 'en'),
        getProductShortDescription(product, 'ar'),
        getProductShortDescription(product, 'en'),
      ]
        .join(' ')
        .toLowerCase();

      return searchableText.includes(normalizedQuery);
    });
  }, [products, activeFilter, selectedCategory, searchQuery]);

  const handleCategoryChange = (category) => {
    setSelectedCategory(category);
    const collectionElement = document.getElementById('collection');
    if (collectionElement) {
      const headerHeight = 80;
      const categoriesBarHeight = 60;
      const collectionPosition =
        collectionElement.offsetTop - headerHeight - categoriesBarHeight;
      window.scrollTo({ top: collectionPosition, behavior: 'smooth' });
    }
  };

  const handleContactClick = (product) => {
    if (onContactClick) {
      onContactClick(product);
    }
  };

  return (
    <section id="collection" className="product-grid-section">
      <CategoriesBar
        selectedCategory={selectedCategory}
        onCategoryChange={handleCategoryChange}
        language={language}
      />
      <div className="container">
        <h2 className="section-title">{t.ourCollection}</h2>
        {filteredProducts.length > 0 ? (
          <div className="product-collection-grid">
            {filteredProducts.map((product) => (
              <ProductCollectionCard
                key={product.id}
                product={product}
                onProductClick={onProductClick}
                onContactClick={handleContactClick}
                language={language}
              />
            ))}
          </div>
        ) : (
          <div className="no-products-message">
            <p>{t.noProducts}</p>
          </div>
        )}
      </div>
    </section>
  );
};

export default ProductGrid;
