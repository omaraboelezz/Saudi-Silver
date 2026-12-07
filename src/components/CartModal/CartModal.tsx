import React, { useEffect, useState, useMemo, useRef } from "react";
import { useCart } from "../../context/CartContext";
import { fetchProducts } from "../../utils/api";
import { writeCache } from "../../utils/storeCache";
import {
  getImageUrl,
  handleImageError,
  getProductName,
  formatPrice,
} from "../../utils/productHelpers";
import {
  FaWhatsapp,
  FaTrash,
  FaExclamationTriangle,
  FaMinus,
  FaPlus,
} from "react-icons/fa";
import "../CartModal/CartModal.css";
import translations from "../CartModal/translate.json";

export interface Product {
  id: number | string;
  name?: string;
  price?: number;
  image?: string;
  image_file?: string;
  image_url?: string;
  quantity?: number;
  description?: string;
  isDeleted?: boolean;
}

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProductClick?: (product: Product) => void;
  language?: string;
}

const CartModal: React.FC<CartModalProps> = ({
  isOpen,
  onClose,
  onProductClick,
  language = "ar",
}) => {
  const {
    cartItems,
    removeFromCart,
    addToCart,
    removeEntireItem,
    cleanupDeletedProducts,
  } = useCart();
  const [serverProductsMap, setServerProductsMap] = useState<Map<string, any> | null>(null);
  const cartItemsRef = useRef(cartItems);
  cartItemsRef.current = cartItems;

  useEffect(() => {
    if (!isOpen || cartItemsRef.current.length === 0) return;

    const controller = new AbortController();

    fetchProducts({ signal: controller.signal })
      .then((existingProducts) => {
        if (controller.signal.aborted || !Array.isArray(existingProducts)) return;
        writeCache("products", existingProducts);
        setServerProductsMap(
          new Map(existingProducts.map((p: any) => [String(p.id), p])),
        );
      })
      .catch(() => {
        // Keep existing cart items intact on network/API failure
      });

    return () => controller.abort();
  }, [isOpen]);

  const validatedItems = useMemo(() => {
    if (cartItems.length === 0) return [];
    if (!serverProductsMap) return cartItems;
    return cartItems.map((item) => {
      const freshProduct = serverProductsMap.get(String(item.id));
      if (!freshProduct) {
        return { ...item, isDeleted: true };
      }
      return { ...item, ...freshProduct, isDeleted: false };
    });
  }, [cartItems, serverProductsMap]);

  const t =
    translations.cart[language as keyof typeof translations.cart] ||
    translations.cart.ar;

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) onClose();
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  const calculateTotal = (): number =>
    validatedItems
      .filter((item) => !item.isDeleted)
      .reduce(
        (acc: number, item: any) =>
          acc + Math.ceil((Number(item.price) || 0) / 5) * 5 * (item.quantity || 1),
        0,
      );

  const handleConnectToBuy = () => {
    const validItems = validatedItems.filter((item) => !item.isDeleted);
    if (validItems.length === 0) return;

    const phoneNumber = "201067365567";
    let message = `${t.whatsappMessage}\n\n`;

    validItems.forEach((item: any, index: number) => {
      const qty = item.quantity || 1;
      const productName = getProductName(item, language);
      const unitRounded = Math.ceil((Number(item.price) || 0) / 5) * 5;
      const lineTotal = unitRounded * qty;

      message += `${index + 1}. ${productName} (x${qty}) - ${formatPrice(lineTotal, language)}\n`;
      message += `   🔗 https://alhussieny.vercel.app/?product=${item.id}\n\n`;
    });

    message += `*${t.total} ${formatPrice(calculateTotal(), language)}*`;

    window.open(
      `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  const handleProductClick = (product: Product) => {
    if (product.isDeleted) return;
    if (onProductClick) {
      onProductClick(product);
      onClose();
    }
  };

  const getTotalQuantity = (): number =>
    validatedItems
      .filter((item) => !item.isDeleted)
      .reduce((total: number, item: any) => total + (item.quantity || 1), 0);

  const hasDeletedItems = validatedItems.some((item) => item.isDeleted);

  return (
    <div
      className={`cart-modal-backdrop ${isOpen ? "modal-open" : ""}`}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-modal-title"
    >
      <div className="cart-modal-content">
        <button
          type="button"
          className="cart-modal-close-button"
          onClick={onClose}
          aria-label={t.closeCart}
          style={{ fontSize: "35px" }}
        >
          &times;
        </button>

        <div className="cart-modal-header">
          <h2 id="cart-modal-title" className="cart-modal-title">{t.shoppingCart}</h2>
          <p className="cart-modal-count">
            {getTotalQuantity()} {getTotalQuantity() === 1 ? t.item : t.items}
          </p>
        </div>

        {hasDeletedItems && (
          <div
            style={{
              background: "#fff3cd",
              border: "1px solid #ffc107",
              borderRadius: "8px",
              padding: "12px",
              margin: "10px 20px",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <FaExclamationTriangle color="#856404" size={20} />
            <span style={{ flex: 1, color: "#856404", fontSize: "14px" }}>
              {t.someProductsDeleted}
            </span>
            <button
              type="button"
              onClick={() => cleanupDeletedProducts?.()}
              style={{
                background: "#dc3545",
                color: "white",
                border: "none",
                padding: "6px 12px",
                borderRadius: "6px",
                fontSize: "12px",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {t.cleanDeletedItems}
            </button>
          </div>
        )}

        <div className="cart-modal-body">
          {validatedItems.length === 0 ? (
            <div className="cart-empty">
              <div className="cart-empty-icon">🛒</div>
              <h3>{t.cartEmpty}</h3>
              <p>{t.nothingAdded}</p>
            </div>
          ) : (
            <div className="cart-items">
              {validatedItems.map((product: any) => (
                <div
                  key={product.id}
                  className={`cart-item ${product.isDeleted ? "cart-item-deleted" : ""}`}
                  onClick={() => handleProductClick(product)}
                  style={{
                    cursor: product.isDeleted ? "not-allowed" : "pointer",
                    opacity: product.isDeleted ? 0.6 : 1,
                    position: "relative",
                  }}
                >
                  {product.isDeleted && (
                    <div
                      style={{
                        position: "absolute",
                        top: "10px",
                        right: "10px",
                        background: "#dc3545",
                        color: "white",
                        padding: "4px 8px",
                        borderRadius: "4px",
                        fontSize: "11px",
                        fontWeight: "bold",
                        zIndex: 2,
                      }}
                    >
                      {t.productDeleted}
                    </div>
                  )}

                  <div className="cart-item-image-container">
                    <img
                      src={getImageUrl(product, { width: 300 })}
                      alt={getProductName(product, language)}
                      className="cart-item-image"
                      onError={handleImageError}
                      style={{
                        filter: product.isDeleted ? "grayscale(100%)" : "none",
                      }}
                    />

                    {!product.isDeleted && (product.quantity ?? 0) > 0 && (
                      <div className="cart-item-qty-badge">
                        x{product.quantity}
                      </div>
                    )}

                    <div className="cart-item-controls-overlay">
                      <div className="overlay-controls-row">
                        <div className="quantity-selector">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromCart(product.id);
                            }}
                            disabled={(product.quantity || 1) <= 1}
                            type="button"
                            aria-label={language === "ar" ? "تقليل الكمية" : "Decrease quantity"}
                          >
                            <FaMinus size={10} />
                          </button>
                          <span>{product.quantity || 1}</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(product, 1);
                            }}
                            type="button"
                            aria-label={language === "ar" ? "زيادة الكمية" : "Increase quantity"}
                          >
                            <FaPlus size={10} />
                          </button>
                        </div>

                        <button
                          className="cart-item-remove-entire"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeEntireItem(product.id);
                          }}
                          aria-label={t.removeFromCart}
                          type="button"
                        >
                          <FaTrash size={12} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="cart-item-info">
                    <h3 className="cart-item-name">
                      {getProductName(product, language)}
                    </h3>

                    <div className="cart-item-details">
                      <p className="cart-item-price">
                        {formatPrice(product.price, language)}
                      </p>
                      {(product.quantity ?? 0) > 1 && !product.isDeleted && (
                        <span className="cart-item-subtotal">
                          {formatPrice(
                            Math.ceil((Number(product.price) || 0) / 5) *
                              5 *
                              (product.quantity || 1),
                            language,
                          )}{" "}
                          {language === "ar" ? "الإجمالي" : "total"}
                        </span>
                      )}
                    </div>

                    {!product.isDeleted && (
                      <div className="cart-item-mobile-controls">
                        <div className="mobile-qty-selector">
                          <button
                            className="mobile-qty-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromCart(product.id);
                            }}
                            disabled={(product.quantity || 1) <= 1}
                            type="button"
                            aria-label={language === "ar" ? "تقليل الكمية" : "Decrease quantity"}
                          >
                            <FaMinus size={12} />
                          </button>

                          <span className="mobile-qty-count">
                            {product.quantity || 1}
                          </span>

                          <button
                            className="mobile-qty-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(product, 1);
                            }}
                            type="button"
                            aria-label={language === "ar" ? "زيادة الكمية" : "Increase quantity"}
                          >
                            <FaPlus size={12} />
                          </button>
                        </div>

                        <button
                          className="mobile-remove-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeEntireItem(product.id);
                          }}
                          aria-label={t.removeFromCart}
                          type="button"
                        >
                          <FaTrash size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {validatedItems.filter((item) => !item.isDeleted).length > 0 && (
          <div className="cart-modal-footer">
            <div className="cart-footer-total-block">
              <span className="cart-footer-total-label">{t.total}</span>
              <span className="cart-total-price">
                {formatPrice(calculateTotal(), language)}
              </span>
              <span className="cart-footer-items-note">
                {getTotalQuantity()}{" "}
                {getTotalQuantity() === 1 ? t.item : t.items}
              </span>
            </div>

            <div className="cart-footer-sep" />

            <div className="cart-footer-actions">
              <button type="button" className="cart-connect-btn" onClick={handleConnectToBuy}>
                <span>{t.connectToBuy}</span>
                <FaWhatsapp size={20} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CartModal;
