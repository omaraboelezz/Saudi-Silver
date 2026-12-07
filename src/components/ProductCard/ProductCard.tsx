import { memo, useState, useRef, useEffect, KeyboardEvent } from 'react';
import {
  getImageUrl,
  handleImageError,
  getProductName,
  formatPrice,
} from '../../utils/productHelpers';
import './ProductCard.css';

interface Product {
  id: number;
  name?: string;
  name_ar?: string;
  name_en?: string;
  price?: number;
  image?: string;
  image_file?: string;
  image_url?: string;
  badge?: string;
  weight?: string | number;
  show_weight?: boolean;
  [key: string]: any;
}

interface ProductCardProps {
  product: Product;
  onCardClick: (product: Product) => void;
  language?: 'ar' | 'en';
}

const ProductCard = memo(({ product, onCardClick, language = 'ar' }: ProductCardProps) => {
  const [isClicked, setIsClicked] = useState(false);
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
      }
    };
  }, []);

  const handleClick = () => {
    setIsClicked(true);
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
    }
    clickTimerRef.current = window.setTimeout(() => {
      setIsClicked(false);
      onCardClick(product);
    }, 250);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  const productName = getProductName(product, language);

  return (
    <article
      className={`product-card ${isClicked ? 'product-card-clicked' : ''}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label={productName}
    >
      <div className="product-card-image-container">
        <img
          src={getImageUrl(product, { width: 400 })}
          alt={productName}
          className="product-card-image"
          loading="lazy"
          decoding="async"
          onError={handleImageError}
        />
      </div>
      <div className="product-card-content">
        <h3 className="product-card-name">{productName}</h3>
        <p className="product-card-price">{formatPrice(product.price, language)}</p>
        {product.show_weight !== false && product.weight && parseFloat(String(product.weight)) > 0 && (
          <p
            className="product-card-weight"
            style={{ fontSize: '0.85rem', color: '#666', margin: '4px 0 0 0', fontWeight: '500' }}
          >
            {language === 'ar' ? `الوزن: ${product.weight} جرام` : `Weight: ${product.weight}g`}
          </p>
        )}
      </div>
    </article>
  );
});

ProductCard.displayName = 'ProductCard';

export default ProductCard;
