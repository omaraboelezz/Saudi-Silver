import { useEffect, useState, useMemo } from "react";
import useWishlist from "../../context/useWishlist";
import { useCart } from "../../context/CartContext";
import { fetchProducts, fetchSections } from "../../utils/api";
import LogoImage from "../../assets/Logos/Saudi-Silver-Logo-removebg-preview.png";
import {
  FaShoppingCart,
  FaHeart,
  FaMapMarkerAlt,
  FaGlobeAmericas,
  FaHome,
  FaStar,
  FaTimes,
} from "react-icons/fa";
import "./Header.css";

interface Section {
  id: number;
  title_ar: string;
  title_en: string;
  order: number;
  is_featured: boolean;
}

interface Product {
  id: number;
  section: number;
  [key: string]: any;
}

interface LanguageTexts {
  home: string;
  features: string;
  admin: string;
  logout: string;
  location: string;
  language: string;
  wishlist: string;
  cart: string;
  openMenu: string;
  closeMenu: string;
  filterByType: string;
  changeLanguage: string;
  backToTop: string;
}

interface Texts {
  ar: LanguageTexts;
  en: LanguageTexts;
}

interface HeaderProps {
  onWishlistClick?: () => void;
  onCartClick?: () => void;
  language?: "ar" | "en";
  onLanguageChange?: (lang: "ar" | "en") => void;
  adminMode?: boolean;
  onLogout?: () => void;
  isAdmin?: boolean;
  activeFilter?: "gold" | "silver" | "accessories" | null;
  onFilterChange?: (filter: "gold" | "silver" | "accessories" | null) => void;
  products?: Product[];
  sections?: Section[];
  searchQuery?: string;
  onSearch?: (query: string) => void;
  navigate?: (page: "admin" | "home" | "login") => void;
}

const Header = ({
  onWishlistClick,
  onCartClick,
  language = "ar",
  onLanguageChange,
  adminMode = false,
  onLogout,
  activeFilter = null,
  onFilterChange,
  products: productsProp,
  sections: sectionsProp,
}: HeaderProps) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLanguageMenuOpen, setIsLanguageMenuOpen] = useState(false);
  const [fetchedSections, setFetchedSections] = useState<Section[]>([]);
  const [fetchedProducts, setFetchedProducts] = useState<Product[]>([]);
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);

  const { wishlistCount } = useWishlist();
  const { cartCount } = useCart();

  const hasParentStoreData =
    productsProp !== undefined && sectionsProp !== undefined;

  const sections = useMemo(() => {
    const source = hasParentStoreData ? sectionsProp : fetchedSections;
    return [...source].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [hasParentStoreData, sectionsProp, fetchedSections]);

  const products = hasParentStoreData ? productsProp : fetchedProducts;

  const hasFeaturedWithProducts = useMemo(() => {
    const filterVal =
      activeFilter === null || activeFilter === "gold" ? "gold" : activeFilter;
    return products.some((p) => p.type === filterVal);
  }, [products, activeFilter]);

  const visibleSections = useMemo(() => {
    const filterVal =
      activeFilter === null || activeFilter === "gold" ? "gold" : activeFilter;
    return sections.filter((s) => {
      if (s.is_featured) return false;
      return products.some((p) => p.section === s.id && p.type === filterVal);
    });
  }, [sections, products, activeFilter]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".filter-selector")) {
        setIsFilterMenuOpen(false);
      }
    };
    if (isFilterMenuOpen) document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [isFilterMenuOpen]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".language-selector")) {
        setIsLanguageMenuOpen(false);
      }
    };
    if (isLanguageMenuOpen) document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [isLanguageMenuOpen]);

  // Close menus & drawer on Escape key
  useEffect(() => {
    if (!isDrawerOpen && !isLanguageMenuOpen && !isFilterMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDrawerOpen(false);
        setIsLanguageMenuOpen(false);
        setIsFilterMenuOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isDrawerOpen, isLanguageMenuOpen, isFilterMenuOpen]);

  /* ── Fallback fetch only when Header is rendered without parent store props ── */
  useEffect(() => {
    if (adminMode || hasParentStoreData) return;

    const controller = new AbortController();

    Promise.allSettled([
      fetchSections({ signal: controller.signal }),
      fetchProducts({ signal: controller.signal }),
    ]).then(([sectionsResult, productsResult]) => {
      if (controller.signal.aborted) return;
      if (sectionsResult.status === "fulfilled" && Array.isArray(sectionsResult.value)) {
        setFetchedSections(sectionsResult.value);
      }
      if (productsResult.status === "fulfilled" && Array.isArray(productsResult.value)) {
        setFetchedProducts(productsResult.value);
      }
    });

    return () => controller.abort();
  }, [adminMode, hasParentStoreData]);

  /* ── Scroll detection ── */
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* ── Lock body scroll when drawer is open ── */
  useEffect(() => {
    document.body.style.overflow = isDrawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isDrawerOpen]);

  /* ── Scroll helpers ── */
  const closeDrawer = () => setIsDrawerOpen(false);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    closeDrawer();
  };

  const scrollToFeatures = () => {
    const el = document.getElementById("featured-collection");
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top, behavior: "smooth" });
    }
    closeDrawer();
  };

  const scrollToSection = (sectionId: number) => {
    const el = document.getElementById(`section-${sectionId}`);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top, behavior: "smooth" });
    }
    closeDrawer();
  };

  const openLocation = () => {
    window.open(
      "https://maps.app.goo.gl/hkd71fpkndTcDMN39",
      "_blank",
      "noopener,noreferrer",
    );
    closeDrawer();
  };

  const handleLanguageChange = (lang: "ar" | "en") => {
    onLanguageChange?.(lang);
    setIsLanguageMenuOpen(false);
    closeDrawer();
  };

  /* ── Texts ── */
  const texts: Texts = {
    ar: {
      home: "الرئيسية",
      features: "المميزات",
      admin: "لوحة التحكم",
      logout: "تسجيل الخروج",
      location: "موقعنا",
      language: "اللغة",
      wishlist: "قائمة الأمنيات",
      cart: "سلة التسوق",
      openMenu: "فتح القائمة",
      closeMenu: "إغلاق القائمة",
      filterByType: "تصفية حسب النوع",
      changeLanguage: "تغيير اللغة",
      backToTop: "العودة للأعلى",
    },
    en: {
      home: "Home",
      features: "Features",
      admin: "Admin",
      logout: "Logout",
      location: "Our Location",
      language: "Language",
      wishlist: "Wishlist",
      cart: "Shopping Cart",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      filterByType: "Filter by type",
      changeLanguage: "Change language",
      backToTop: "Back to top",
    },
  };

  const t = texts[language] || texts.ar;
  const isRtl = language === "ar";

  return (
    <>
      <header
        className={`header ${isScrolled ? "header-scrolled" : ""} ${adminMode ? "admin-mode" : ""}`}
      >
        <div className="header-container">
          {/* ── Logo ── */}
          {!adminMode && (
            <button
              type="button"
              className="header-logo"
              onClick={scrollToTop}
              aria-label={t.backToTop}
            >
              <img
                src={LogoImage}
                alt="ALHUSSIENY"
                className="header-logo-img"
              />
            </button>
          )}

          {/* ── Desktop nav ── */}
          {!adminMode && (
            <nav className="header-nav" aria-label={language === "ar" ? "التنقل الرئيسي" : "Main navigation"}>
              <button type="button" className="nav-link" onClick={scrollToTop}>
                {t.home}
              </button>

              {hasFeaturedWithProducts && (
                <button
                  type="button"
                  className="nav-link"
                  onClick={scrollToFeatures}
                >
                  {t.features}
                </button>
              )}

              {visibleSections.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="nav-link"
                  onClick={() => scrollToSection(s.id)}
                >
                  {language === "ar" ? s.title_ar : s.title_en}
                </button>
              ))}
            </nav>
          )}

          {/* ── Right icons ── */}
          <div
            className={`header-icons ${adminMode ? "admin-icons-only" : ""}`}
          >
            {!adminMode && (
              <div className="filter-selector language-selector">
                <button
                  type="button"
                  className="language-toggle filter-toggle-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsFilterMenuOpen((prev) => !prev);
                    setIsLanguageMenuOpen(false);
                  }}
                  aria-label={t.filterByType}
                  aria-expanded={isFilterMenuOpen}
                  aria-haspopup="menu"
                  title={activeFilter ?? "gold"}
                >
                  {(activeFilter ?? "gold") === "gold" && (
                    <span>{language === "ar" ? "ذهب" : "Gold"}</span>
                  )}
                  {activeFilter === "silver" && (
                    <span>{language === "ar" ? "فضة" : "Silver"}</span>
                  )}
                  {activeFilter === "accessories" && (
                    <span>{language === "ar" ? "إكسسوارات" : "Accessories"}</span>
                  )}
                </button>

                {isFilterMenuOpen && (
                  <div className="language-menu" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      className={`language-option ${(activeFilter ?? "gold") === "gold" ? "active" : ""}`}
                      onClick={() => {
                        onFilterChange?.("gold");
                        setIsFilterMenuOpen(false);
                      }}
                    >
                      {language === "ar" ? "ذهب" : "Gold"}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className={`language-option ${activeFilter === "silver" ? "active" : ""}`}
                      onClick={() => {
                        onFilterChange?.("silver");
                        setIsFilterMenuOpen(false);
                      }}
                    >
                      {language === "ar" ? "فضة" : "Silver"}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className={`language-option ${activeFilter === "accessories" ? "active" : ""}`}
                      onClick={() => {
                        onFilterChange?.("accessories");
                        setIsFilterMenuOpen(false);
                      }}
                    >
                      {language === "ar" ? "إكسسوارات" : "Accessories"}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="language-selector">
              <button
                type="button"
                className="language-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsLanguageMenuOpen((prev) => !prev);
                  setIsFilterMenuOpen(false);
                }}
                aria-label={t.changeLanguage}
                aria-expanded={isLanguageMenuOpen}
                aria-haspopup="menu"
              >
                <FaGlobeAmericas size={24} style={{ color: "#fff" }} />
              </button>

              {isLanguageMenuOpen && (
                <div className="language-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className={`language-option ${language === "ar" ? "active" : ""}`}
                    onClick={() => handleLanguageChange("ar")}
                  >
                    العربية
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={`language-option ${language === "en" ? "active" : ""}`}
                    onClick={() => handleLanguageChange("en")}
                  >
                    English
                  </button>
                </div>
              )}
            </div>

            {adminMode && onLogout && (
              <button
                type="button"
                className="logout-btn"
                onClick={onLogout}
                aria-label={t.logout}
              >
                {t.logout}
              </button>
            )}

            {!adminMode && (
              <button
                type="button"
                className="wishlist-badge location-badge header-icon-btn"
                onClick={openLocation}
                aria-label={t.location}
              >
                <FaMapMarkerAlt
                  size={25}
                  className="wishlist-icon"
                  style={{ color: "#fff" }}
                />
              </button>
            )}

            {!adminMode && (
              <button
                type="button"
                className="wishlist-badge-heart header-icon-btn"
                onClick={() => onWishlistClick?.()}
                aria-label={`${t.wishlist}${wishlistCount > 0 ? ` (${wishlistCount})` : ""}`}
              >
                <span className="wishlist-icon">
                  <FaHeart color="white" size={22} />
                </span>
                {wishlistCount > 0 && (
                  <span className="wishlist-count">{wishlistCount}</span>
                )}
              </button>
            )}

            {!adminMode && (
              <button
                type="button"
                className="wishlist-badge header-icon-btn"
                onClick={() => onCartClick?.()}
                aria-label={`${t.cart}${cartCount > 0 ? ` (${cartCount})` : ""}`}
              >
                <FaShoppingCart
                  size={25}
                  className="wishlist-icon"
                  style={{ color: "#fff" }}
                />
                {cartCount > 0 && (
                  <span className="wishlist-count">{cartCount}</span>
                )}
              </button>
            )}

            {!adminMode && (
              <button
                type="button"
                className="mobile-menu-toggle"
                onClick={() => setIsDrawerOpen((prev) => !prev)}
                aria-label={t.openMenu}
                aria-expanded={isDrawerOpen}
              >
                <span className={`hamburger ${isDrawerOpen ? "active" : ""}`}>
                  <span></span>
                  <span></span>
                  <span></span>
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {!adminMode && (
        <div
          className={`mobile-drawer ${isDrawerOpen ? "open" : ""}`}
          aria-hidden={!isDrawerOpen}
        >
          <div className="mobile-drawer-overlay" onClick={closeDrawer} />

          <div className="mobile-drawer-panel" dir={isRtl ? "rtl" : "ltr"}>
            <div className="drawer-header">
              <span className="drawer-brand">ALHUSSIENY</span>
              <button
                type="button"
                className="drawer-close"
                onClick={closeDrawer}
                aria-label={t.closeMenu}
              >
                <FaTimes size={18} />
              </button>
            </div>

            <p className="drawer-section-label">
              {language === "ar" ? "التنقل" : "Navigation"}
            </p>

            <div className="drawer-nav">
              <button type="button" className="drawer-nav-link" onClick={scrollToTop}>
                <FaHome size={15} style={{ color: "#d4af37", flexShrink: 0 }} />
                {t.home}
              </button>

              {hasFeaturedWithProducts && (
                <button
                  type="button"
                  className="drawer-nav-link"
                  onClick={scrollToFeatures}
                >
                  <FaStar
                    size={14}
                    style={{ color: "#d4af37", flexShrink: 0 }}
                  />
                  {t.features}
                </button>
              )}

              {visibleSections.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="drawer-nav-link"
                  onClick={() => scrollToSection(s.id)}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: "#d4af37",
                      flexShrink: 0,
                      display: "inline-block",
                    }}
                  />
                  {language === "ar" ? s.title_ar : s.title_en}
                </button>
              ))}
            </div>

            <div className="drawer-divider" />

            <p className="drawer-section-label">
              {language === "ar" ? "زيارتنا" : "Visit Us"}
            </p>

            <button type="button" className="drawer-location-btn" onClick={openLocation}>
              <FaMapMarkerAlt
                size={16}
                style={{ color: "#d4af37", flexShrink: 0 }}
              />
              {t.location}
            </button>

            <div className="drawer-divider" />

            <p className="drawer-section-label">
              {language === "ar" ? "اللغة" : "Language"}
            </p>

            <div className="drawer-lang-row">
              <button
                type="button"
                className={`drawer-lang-btn ${language === "ar" ? "active" : ""}`}
                onClick={() => handleLanguageChange("ar")}
              >
                العربية
              </button>
              <button
                type="button"
                className={`drawer-lang-btn ${language === "en" ? "active" : ""}`}
                onClick={() => handleLanguageChange("en")}
              >
                English
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
