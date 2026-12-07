import { memo } from "react";
import useWishlist from "../../context/useWishlist";
import { useCart } from "../../context/CartContext";
import { FaHeart, FaRegHeart } from "react-icons/fa";
import useBadges from "../../utils/useBadges";
import {
  getImageUrl,
  handleImageError,
  getProductName,
  getProductShortDescription,
  formatPrice,
  translateBadge,
  translateStock,
} from "../../utils/productHelpers";
import "./ProductCollectionCard.css";

const ProductCollectionCard = memo(
  ({
    product,
    onProductClick,
    onContactClick,
    onAddToCart,
    language = "ar",
  }) => {
    const { toggleWishlist, isInWishlist } = useWishlist();
    const { addToCart } = useCart();
    const { getBadgeColor, getLocalizedBadgeName } = useBadges();
    const isWishlisted = isInWishlist(product.id);
    const customBadgeColor = getBadgeColor(product.badge);

    const texts = {
      ar: {
        contactToBuy: "تواصل للشراء",
        addToCart: "أضف للسلة",
        addToWishlist: "أضف للمفضلة",
        removeFromWishlist: "إزالة من المفضلة",
      },
      en: {
        contactToBuy: "Contact to Buy",
        addToCart: "Add to Cart",
        addToWishlist: "Add to wishlist",
        removeFromWishlist: "Remove from wishlist",
      },
    };

    const t = texts[language] || texts.ar;
    const productName = getProductName(product, language);
    const shortDesc = getProductShortDescription(product, language);

    const handleCardClick = () => {
      if (onProductClick) {
        onProductClick(product);
      }
    };

    const handleKeyDown = (e) => {
      if (e.target.closest("button")) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleCardClick();
      }
    };

    const handleContactClick = (e) => {
      e.stopPropagation();
      if (onContactClick) {
        onContactClick(product);
      }
    };

    const handleAddToCart = (e) => {
      e.stopPropagation();
      addToCart(product, 1);
      if (onAddToCart) {
        onAddToCart(product);
      }
    };

    const handleWishlistClick = (e) => {
      e.stopPropagation();
      toggleWishlist(product);
    };

    const getBadgeClass = (badge) => {
      if (customBadgeColor) return "badge-custom";
      if (badge === "New Arrival") return "badge-new";
      if (badge === "Best Seller") return "badge-bestseller";
      if (badge === "Limited Edition") return "badge-limited";
      return "badge-default";
    };

    const getBadgeLabel = (badge) => {
      if (
        badge === "New Arrival" ||
        badge === "Best Seller" ||
        badge === "Limited Edition"
      ) {
        return translateBadge(badge, language);
      }
      return getLocalizedBadgeName(badge, language);
    };

    return (
      <article
        className="product-collection-card"
        onClick={handleCardClick}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        role="button"
        aria-label={productName}
      >
        <div className="product-collection-image-container">
          {product.badge && (
            <div
              className={`product-badge ${getBadgeClass(product.badge)}`}
              style={
                customBadgeColor
                  ? {
                      backgroundColor: customBadgeColor,
                      color: "#fff",
                      border: "none",
                    }
                  : {}
              }
            >
              {getBadgeLabel(product.badge)}
            </div>
          )}

          <button
            type="button"
            className={`wishlist-button ${isWishlisted ? "active" : ""}`}
            onClick={handleWishlistClick}
            aria-label={isWishlisted ? t.removeFromWishlist : t.addToWishlist}
          >
            {isWishlisted ? (
              <FaHeart />
            ) : (
              <FaRegHeart style={{ color: "#333" }} />
            )}
          </button>

          {product.stock && (
            <div
              className={`stock-indicator ${
                product.stock === "Limited Stock"
                  ? "stock-limited"
                  : product.stock === "Out of Stock"
                    ? "stock-out"
                    : "stock-in"
              }`}
            >
              {translateStock(product.stock, language)}
            </div>
          )}

          <img
            src={getImageUrl(product, { width: 500 })}
            alt={productName}
            className="product-collection-image"
            loading="lazy"
            decoding="async"
            onError={handleImageError}
          />
        </div>

        <div className="product-collection-content">
          <h3 className="product-collection-name">{productName}</h3>
          {shortDesc && (
            <p className="product-collection-short-description">{shortDesc}</p>
          )}
          {Number(product.price) > 0 && (
            <p className="product-collection-price">
              {formatPrice(Math.ceil(Number(product.price) || 0), language)}
            </p>
          )}
          {product.show_weight !== false &&
            product.weight &&
            parseFloat(product.weight) > 0 && (
              <p
                className="product-collection-weight"
                style={{
                  fontSize: "0.9rem",
                  color: "#666",
                  margin: "4px 0 0 0",
                  fontWeight: "500",
                }}
              >
                {language === "ar"
                  ? `الوزن: ${product.weight} جرام`
                  : `Weight: ${product.weight}g`}
              </p>
            )}

          <div className="card-buttons-row">
            <button
              type="button"
              className="add-to-cart-button"
              onClick={handleAddToCart}
            >
              {t.addToCart}
            </button>
            <button
              type="button"
              className="contact-to-buy-button"
              onClick={handleContactClick}
            >
              {t.contactToBuy}
            </button>
          </div>
        </div>
      </article>
    );
  },
);

ProductCollectionCard.displayName = "ProductCollectionCard";

export default ProductCollectionCard;
