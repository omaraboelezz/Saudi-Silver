import { useEffect, useState, useRef, useCallback } from 'react';
import useWishlist from '../../context/useWishlist';
import {
  FaWhatsapp,
  FaStar,
  FaRegStar,
  FaHeart,
  FaRegHeart,
  FaLink,
  FaShoppingCart,
  FaMinus,
  FaPlus,
  FaShareAlt,
  FaInstagram,
} from 'react-icons/fa';
import { useCart } from '../../context/CartContext';
import useBadges from '../../utils/useBadges';
import {
  getImageUrl,
  handleImageError,
  getProductName,
  getProductDescription,
  formatPrice,
  translateBadge,
  translateStock,
} from '../../utils/productHelpers';
import './ProductModal.css';

const ProductModal = ({ product, isOpen, onClose, language = 'ar' }) => {
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomPosition, setZoomPosition] = useState({ x: 0, y: 0 });
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [quantity, setQuantity] = useState(1);
  const { addToCart } = useCart();
  const { getBadgeColor, getLocalizedBadgeName } = useBadges();
  const [copySuccess, setCopySuccess] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [ratedMap, setRatedMap] = useState({});
  const [showThankYou, setShowThankYou] = useState(false);

  const thankYouTimerRef = useRef(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (thankYouTimerRef.current) clearTimeout(thankYouTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const texts = {
    ar: {
      closeModal: 'إغلاق',
      clickToZoom: 'اضغط للتكبير',
      addToWishlist: 'أضف للمفضلة',
      removeFromWishlist: 'إزالة من المفضلة',
      addToCart: 'أضف للسلة',
      shareProduct: 'مشاركة المنتج',
      copied: 'تم النسخ!',
      whatsapp: 'واتساب',
      copyLink: 'نسخ الرابط',
      copyFailed: '❌ فشل النسخ. الرجاء النسخ يدوياً',
      instagram: 'انستغرام',
      decreaseQty: 'تقليل الكمية',
      increaseQty: 'زيادة الكمية',
      rateStar: 'تقييم',
    },
    en: {
      closeModal: 'Close modal',
      clickToZoom: 'Click to zoom',
      addToWishlist: 'Add to wishlist',
      removeFromWishlist: 'Remove from wishlist',
      addToCart: 'Add to Cart',
      shareProduct: 'Share product',
      copied: 'Copied!',
      whatsapp: 'WhatsApp',
      copyLink: 'Copy link',
      copyFailed: '❌ Failed to copy. Please copy manually',
      instagram: 'Instagram',
      decreaseQty: 'Decrease quantity',
      increaseQty: 'Increase quantity',
      rateStar: 'Rate',
    },
  };

  const t = texts[language] || texts.ar;

  const isWishlisted = isInWishlist(product?.id);
  const customBadgeColor = getBadgeColor(product?.badge);

  const savedRating = (() => {
    if (!product?.id) return null;
    if (ratedMap[product.id]) return ratedMap[product.id];
    try {
      const stored = localStorage.getItem(`rating_${product.id}`);
      const num = stored ? Number(stored) : 0;
      return num > 0 ? num : null;
    } catch {
      return null;
    }
  })();

  const hasRated = Boolean(savedRating);
  const userRating = savedRating || 5;

  const getBadgeClass = (badge) => {
    if (customBadgeColor) return 'badge-custom';
    if (badge === 'New Arrival') return 'badge-new';
    if (badge === 'Best Seller') return 'badge-bestseller';
    if (badge === 'Limited Edition') return 'badge-limited';
    return 'badge-default';
  };

  const getBadgeLabel = (badge) => {
    if (
      badge === 'New Arrival' ||
      badge === 'Best Seller' ||
      badge === 'Limited Edition'
    ) {
      return translateBadge(badge, language);
    }
    return getLocalizedBadgeName(badge, language);
  };

  const handleClose = useCallback(() => {
    setQuantity(1);
    setIsZoomed(false);
    setCopySuccess(false);
    setIsShareOpen(false);
    setHoveredRating(0);
    onClose();
  }, [onClose]);

  const handleIncrement = () => setQuantity((prev) => prev + 1);
  const handleDecrement = () => setQuantity((prev) => (prev > 1 ? prev - 1 : 1));

  const handleAddToCart = () => {
    if (!product) return;
    addToCart(product, quantity);
    setQuantity(1);
    onClose();
  };

  const handleRating = (value) => {
    if (!product?.id || hasRated) return;
    setRatedMap((prev) => ({ ...prev, [product.id]: value }));
    try {
      localStorage.setItem(`rating_${product.id}`, String(value));
    } catch {
      // Ignore storage quota errors
    }

    setShowThankYou(true);
    if (thankYouTimerRef.current) clearTimeout(thankYouTimerRef.current);
    thankYouTimerRef.current = window.setTimeout(() => setShowThankYou(false), 3000);
  };

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        if (isShareOpen) {
          setIsShareOpen(false);
        } else {
          handleClose();
        }
      }
    };

    document.addEventListener('keydown', handleEscape);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, isShareOpen, handleClose]);

  const triggerCopyFeedback = () => {
    setCopySuccess(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopySuccess(false), 2000);
  };

  const fallbackCopyToClipboard = (text) => {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    document.body.appendChild(textArea);
    textArea.select();

    try {
      document.execCommand('copy');
      triggerCopyFeedback();
    } catch {
      alert(`${t.copyFailed}:\n\n${text}`);
    }

    document.body.removeChild(textArea);
  };

  const handleShare = async (platform) => {
    const productUrl = `${window.location.origin}/?product=${product.id}`;
    const productName = getProductName(product, language);
    const productDesc = getProductDescription(product, language);

    switch (platform) {
      case 'whatsapp': {
        const safeDesc = productDesc
          ? [...productDesc].slice(0, 80).join('') + '...\n\n'
          : '';

        const whatsappText =
          `✨ *ALHUSSIENY* ✨\n` +
          `──────────\n\n` +
          `💎 *${productName}*\n\n` +
          safeDesc +
          `💰 Price: *${formatPrice(product.price, language)}*\n\n` +
          `🌐 View Product:\n${productUrl}\n\n` +
          `📱 *Reply to order or ask questions!*`;

        const shareUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappText)}`;
        window.open(shareUrl, '_blank', 'noopener,noreferrer');
        break;
      }

      case 'instagram': {
        const instaText =
          `✨ ALHUSSIENY ✨\n` +
          `──────────\n\n` +
          `💎 ${productName}\n\n` +
          `💰 Price: ${formatPrice(product.price, language)}\n\n` +
          `🌐 View Product:\n${productUrl}`;

        if (navigator.clipboard) {
          try {
            await navigator.clipboard.writeText(instaText);
            triggerCopyFeedback();
          } catch {
            fallbackCopyToClipboard(instaText);
          }
        } else {
          fallbackCopyToClipboard(instaText);
        }

        window.open('https://www.instagram.com/direct/new/', '_blank', 'noopener,noreferrer');
        break;
      }

      case 'copy': {
        if (navigator.clipboard) {
          try {
            await navigator.clipboard.writeText(productUrl);
            triggerCopyFeedback();
          } catch {
            fallbackCopyToClipboard(productUrl);
          }
        } else {
          fallbackCopyToClipboard(productUrl);
        }
        break;
      }

      default:
        return;
    }
  };

  if (!isOpen || !product) return null;

  const productName = getProductName(product, language);
  const productDescription = getProductDescription(product, language);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) handleClose();
  };

  const handleModalContentClick = (e) => {
    if (!e.target.closest('.modal-share')) {
      setIsShareOpen(false);
    }
    e.stopPropagation();
  };

  const handleImageMouseMove = (e) => {
    if (!isZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomPosition({ x, y });
  };

  const handleImageClick = (e) => {
    e.stopPropagation();
    if (!isZoomed) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setZoomPosition({ x, y });
      setIsZoomed(true);
    } else {
      setIsZoomed(false);
    }
  };

  return (
    <div
      className={`modal-backdrop ${isOpen ? 'modal-open' : ''}`}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="modal-content" onClick={handleModalContentClick}>
        <button
          type="button"
          className="modal-close-button"
          onClick={handleClose}
          aria-label={t.closeModal}
          style={{ fontSize: '35px' }}
        >
          &times;
        </button>

        <div className="modal-body">
          <div
            className={`modal-image-container ${isZoomed ? 'zoomed' : ''}`}
            onMouseMove={handleImageMouseMove}
            onClick={handleImageClick}
          >
            <img
              src={getImageUrl(product, { width: 800 })}
              alt={productName}
              className="modal-image"
              onError={handleImageError}
              style={
                isZoomed
                  ? {
                      transformOrigin: `${zoomPosition.x}% ${zoomPosition.y}%`,
                      transform: 'scale(2)',
                      cursor: 'zoom-out',
                    }
                  : { cursor: 'zoom-in' }
              }
            />
            {!isZoomed && <div className="zoom-hint">{t.clickToZoom}</div>}
          </div>

          <div className="modal-info">
            <div className="modal-header">
              <h2 id="product-modal-title" className="modal-title">
                {productName}
              </h2>
            </div>

            {(product.badge || product.stock) && (
              <div className="badge-stock-row">
                {product.badge && (
                  <div
                    className={`modal-badge ${getBadgeClass(product.badge)}`}
                    style={
                      customBadgeColor
                        ? { backgroundColor: customBadgeColor, color: '#fff', border: 'none' }
                        : {}
                    }
                  >
                    {getBadgeLabel(product.badge)}
                  </div>
                )}

                {product.stock && (
                  <div
                    className={`modal-stock ${
                      product.stock === 'Limited Stock'
                        ? 'stock-limited'
                        : product.stock === 'Out of Stock'
                          ? 'stock-out'
                          : 'stock-in'
                    }`}
                  >
                    {translateStock(product.stock, language)}
                  </div>
                )}
              </div>
            )}

            {productDescription && <p className="modal-description">{productDescription}</p>}

            <div className="modal-rating">
              <div className="stars">
                {[...Array(5)].map((_, index) => {
                  const starValue = index + 1;
                  const displayRating = hoveredRating || userRating;

                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => handleRating(starValue)}
                      onMouseEnter={() => !hasRated && setHoveredRating(starValue)}
                      onMouseLeave={() => !hasRated && setHoveredRating(0)}
                      disabled={hasRated}
                      aria-label={`${t.rateStar} ${starValue}/5`}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        display: 'inline-flex',
                        cursor: hasRated ? 'default' : 'pointer',
                      }}
                    >
                      {displayRating >= starValue ? (
                        <FaStar style={{ color: '#FFD700' }} />
                      ) : (
                        <FaRegStar style={{ color: '#FFD700' }} />
                      )}
                    </button>
                  );
                })}
              </div>
              <span className="rating-count">
                {showThankYou && hasRated
                  ? language === 'ar'
                    ? `شكراً! قيّمت بـ ${userRating}/5`
                    : `Thanks! You rated ${userRating}/5`
                  : hasRated
                    ? language === 'ar'
                      ? `تقييمك ${userRating}/5`
                      : `Your rating ${userRating}/5`
                    : language === 'ar'
                      ? 'قيّم هذا المنتج'
                      : 'Rate this product'}
              </span>

              <button
                type="button"
                className={`modal-wishlist-button ${isWishlisted ? 'active' : ''}`}
                onClick={() => toggleWishlist(product)}
                aria-label={isWishlisted ? t.removeFromWishlist : t.addToWishlist}
              >
                {isWishlisted ? <FaHeart /> : <FaRegHeart style={{ color: '#333' }} />}
              </button>
            </div>

            <div className="price-quantity-row">
              <div className="quantity-selector">
                <button
                  onClick={handleDecrement}
                  disabled={quantity <= 1}
                  type="button"
                  aria-label={t.decreaseQty}
                >
                  <FaMinus size={10} />
                </button>
                <span>{quantity}</span>
                <button
                  onClick={handleIncrement}
                  type="button"
                  aria-label={t.increaseQty}
                >
                  <FaPlus size={10} />
                </button>
              </div>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                }}
              >
                <p className="modal-price" style={{ margin: 0 }}>
                  {formatPrice(Math.ceil(Number(product.price) || 0), language)}
                </p>
                {product.show_weight !== false &&
                  product.weight &&
                  parseFloat(product.weight) > 0 && (
                    <p
                      className="modal-weight"
                      style={{
                        fontSize: '1rem',
                        color: '#666',
                        margin: '4px 0 0 0',
                        fontWeight: '500',
                      }}
                    >
                      {language === 'ar'
                        ? `الوزن: ${product.weight} جرام`
                        : `Weight: ${product.weight}g`}
                    </p>
                  )}
              </div>
            </div>

            <div className="modal-actions">
              <div className="modal-actions-row">
                <button
                  type="button"
                  className="add-to-cart-btn"
                  onClick={handleAddToCart}
                >
                  <FaShoppingCart size={18} />
                  <span>{t.addToCart}</span>
                </button>

                <div className="modal-share">
                  <button
                    type="button"
                    className={`share-main-btn ${isShareOpen ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsShareOpen((prev) => !prev);
                    }}
                    aria-label={t.shareProduct}
                    aria-expanded={isShareOpen}
                  >
                    <FaShareAlt size={18} />
                  </button>

                  {isShareOpen && (
                    <div
                      className="share-options"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => handleShare('whatsapp')}
                        title={t.whatsapp}
                        aria-label={t.whatsapp}
                      >
                        <FaWhatsapp size={18} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShare('instagram')}
                        title={t.instagram}
                        aria-label={t.instagram}
                      >
                        <FaInstagram size={18} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShare('copy')}
                        title={t.copyLink}
                        aria-label={t.copyLink}
                        style={{ position: 'relative' }}
                      >
                        <FaLink size={18} />
                        {copySuccess && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '-30px',
                              left: '50%',
                              transform: 'translateX(-50%)',
                              background: '#000000',
                              color: 'white',
                              padding: '4px 12px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: '600',
                              whiteSpace: 'nowrap',
                              animation: 'fadeInOut 2s ease-in-out',
                              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
                            }}
                          >
                            {t.copied}
                          </span>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductModal;
