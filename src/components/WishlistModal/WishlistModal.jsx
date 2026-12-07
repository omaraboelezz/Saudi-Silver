import { useEffect } from 'react';
import useWishlist from '../../context/useWishlist';
import {
  getImageUrl,
  handleImageError,
  getProductName,
  formatPrice,
} from '../../utils/productHelpers';
import { FaHeart } from 'react-icons/fa';
import './WishlistModal.css';

const WishlistModal = ({ isOpen, onClose, onProductClick, onContactClick, language = 'ar' }) => {
  const { wishlist, removeFromWishlist } = useWishlist();

  const texts = {
    ar: {
      myWishlist: 'قائمة أمنياتي',
      item: 'عنصر',
      items: 'عناصر',
      wishlistEmpty: 'قائمة أمنياتك فارغة',
      startAdding: 'ابدأ بإضافة العناصر التي تحبها!',
      contactToBuy: 'تواصل للشراء',
      removeFromWishlist: 'إزالة من المفضلة',
      closeWishlist: 'إغلاق قائمة الأمنيات',
    },
    en: {
      myWishlist: 'My Wishlist',
      item: 'item',
      items: 'items',
      wishlistEmpty: 'Your wishlist is empty',
      startAdding: 'Start adding items you love!',
      contactToBuy: 'Contact to Buy',
      removeFromWishlist: 'Remove from wishlist',
      closeWishlist: 'Close wishlist',
    },
  };

  const t = texts[language] || texts.ar;

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleProductClick = (product) => {
    if (onProductClick) {
      onProductClick(product);
      onClose();
    }
  };

  const handleContactClick = (product, e) => {
    e.stopPropagation();
    if (onContactClick) {
      onContactClick(product);
    }
  };

  const handleRemoveClick = (product, e) => {
    e.stopPropagation();
    removeFromWishlist(product.id);
  };

  return (
    <div
      className={`wishlist-modal-backdrop ${isOpen ? 'modal-open' : ''}`}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wishlist-modal-title"
    >
      <div className="wishlist-modal-content">
        <button
          type="button"
          className="wishlist-modal-close-button"
          onClick={onClose}
          aria-label={t.closeWishlist}
          style={{ fontSize: '35px' }}
        >
          &times;
        </button>

        <div className="wishlist-modal-header">
          <h2 id="wishlist-modal-title" className="wishlist-modal-title">
            {t.myWishlist}
          </h2>
          <p className="wishlist-modal-count">
            {wishlist.length} {wishlist.length === 1 ? t.item : t.items}
          </p>
        </div>

        <div className="wishlist-modal-body">
          {wishlist.length === 0 ? (
            <div className="wishlist-empty">
              <div className="wishlist-empty-icon">
                <FaHeart />
              </div>
              <h3>{t.wishlistEmpty}</h3>
              <p>{t.startAdding}</p>
            </div>
          ) : (
            <div className="wishlist-items">
              {wishlist.map((product) => {
                const productName = getProductName(product, language);
                return (
                  <div
                    key={product.id}
                    className="wishlist-item"
                    onClick={() => handleProductClick(product)}
                  >
                    <div className="wishlist-item-image-container">
                      <img
                        src={getImageUrl(product, { width: 300 })}
                        alt={productName}
                        className="wishlist-item-image"
                        onError={handleImageError}
                      />
                      <button
                        type="button"
                        className="wishlist-item-remove"
                        onClick={(e) => handleRemoveClick(product, e)}
                        aria-label={t.removeFromWishlist}
                      >
                        &times;
                      </button>
                    </div>
                    <div className="wishlist-item-info">
                      <h3 className="wishlist-item-name">{productName}</h3>
                      <p className="wishlist-item-price">
                        {formatPrice(Math.ceil(Number(product.price) || 0), language)}
                      </p>
                      <button
                        type="button"
                        className="wishlist-item-contact"
                        onClick={(e) => handleContactClick(product, e)}
                      >
                        {t.contactToBuy}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WishlistModal;
