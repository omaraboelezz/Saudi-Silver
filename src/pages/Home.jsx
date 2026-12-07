import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import Header from '../components/Header/Header';
import Hero from '../components/Hero/Hero';
import ProductCarousel from '../components/ProductCarousel/ProductCarousel';
import ProductGrid from '../components/ProductGrid/ProductGrid';
import SectionProducts from '../components/SectionProducts/SectionProducts';
import Footer from '../components/Footer/Footer';
import ScrollReveal from '../components/ScrollReveal/ScrollReveal';
import HomeSkeleton from '../components/SkeletonLoading/HomeSkeleton';
import useStoreData from '../hooks/useStoreData';
import { getProductName, formatPrice } from '../utils/productHelpers';
import './Home.css';

const ProductModal = lazy(() => import('../components/ProductModal/ProductModal'));
const WishlistModal = lazy(() => import('../components/WishlistModal/WishlistModal'));
const CartModal = lazy(() => import('../components/CartModal/CartModal'));

const Home = ({ language = 'ar', onLanguageChange, navigate }) => {
  const {
    products,
    sections,
    productsLoading,
    isRetrying,
    productsError,
    productsStaleError,
    retryAll,
  } = useStoreData();

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [urlProductId, setUrlProductId] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('product');
    } catch {
      return null;
    }
  });
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('silver');
  const [dismissedError, setDismissedError] = useState(null);
  const closeModalTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (closeModalTimerRef.current) {
        clearTimeout(closeModalTimerRef.current);
      }
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('isAdminAuthenticated');
    localStorage.removeItem('adminUsername');
    if (navigate) {
      navigate('login');
    }
  };

  const isAdmin = () => localStorage.getItem('isAdminAuthenticated') === 'true';

  const modalProduct = useMemo(() => {
    if (selectedProduct) return selectedProduct;
    if (!urlProductId || products.length === 0) return null;
    return products.find((p) => String(p.id) === String(urlProductId)) || null;
  }, [selectedProduct, urlProductId, products]);

  const effectiveModalOpen = isModalOpen || Boolean(modalProduct && urlProductId);
  const showStaleBanner =
    products.length > 0 &&
    Boolean(productsStaleError) &&
    dismissedError !== productsStaleError;

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  }, []);

  const effectiveFilter = activeFilter ?? 'gold';

  const featuredSection = useMemo(
    () => sections.find((s) => s.is_featured === true),
    [sections],
  );

  const nonFeaturedSections = useMemo(
    () => sections.filter((s) => s.is_featured !== true),
    [sections],
  );

  const filteredFeaturedProducts = useMemo(
    () => products.filter((p) => p.type === effectiveFilter),
    [products, effectiveFilter],
  );

  const hasFeaturedForFilter = filteredFeaturedProducts.length > 0;

  const handleProductClick = (product) => {
    if (closeModalTimerRef.current) {
      clearTimeout(closeModalTimerRef.current);
      closeModalTimerRef.current = null;
    }
    setSelectedProduct(product);
    setIsModalOpen(true);
  };

  const handleContactClick = (product) => {
    const phoneNumber = '201067365567';

    const helloText =
      language === 'ar'
        ? 'مرحباً! أنا مهتم بشراء هذا المنتج'
        : "Hello! I'm interested in purchasing";
    const productText = language === 'ar' ? 'المنتج' : 'Product';
    const priceText = language === 'ar' ? 'السعر' : 'Price';
    const moreInfoText =
      language === 'ar'
        ? 'هل يمكنك من فضلك تزويدي بمزيد من المعلومات؟'
        : 'Could you please provide more information?';

    const message = encodeURIComponent(
      `${helloText}\n\n` +
        `${productText}: ${getProductName(product, language)}\n` +
        `${priceText}: ${formatPrice(product.price, language)}\n\n` +
        `${moreInfoText}`,
    );

    const whatsappUrl = `https://wa.me/${phoneNumber}?text=${message}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setUrlProductId(null);

    const url = new URL(window.location.href);
    url.searchParams.delete('product');
    window.history.replaceState({}, '', url.toString());

    if (closeModalTimerRef.current) {
      clearTimeout(closeModalTimerRef.current);
    }
    closeModalTimerRef.current = window.setTimeout(() => {
      setSelectedProduct(null);
      closeModalTimerRef.current = null;
    }, 300);
  };

  const renderErrorState = () => {
    const isAr = language === 'ar';
    const title = isAr ? 'تعذر تحميل المنتجات حالياً' : 'Unable to Load Products';
    const description =
      productsError?.code === 'TIMEOUT'
        ? isAr
          ? 'استغرق الاتصال وقتاً أطول من المعتاد. يرجى المحاولة مرة أخرى.'
          : 'The connection took longer than expected. Please try again.'
        : isAr
          ? 'حدث خطأ مؤقت أثناء الاتصال بالخادم. يمكنك المحاولة مرة أخرى دون تحديث الصفحة.'
          : 'A temporary connection issue occurred. You can retry without reloading the page.';

    return (
      <section className="store-status-section" role="alert">
        <div className="store-status-card">
          <div className="store-status-icon" aria-hidden="true">✦</div>
          <h2 className="store-status-title">{title}</h2>
          <p className="store-status-message">{description}</p>
          <button
            type="button"
            className="store-status-retry-btn"
            onClick={retryAll}
          >
            {isAr ? 'إعادة المحاولة' : 'Try Again'}
          </button>
        </div>
      </section>
    );
  };

  const renderEmptyStoreState = () => {
    const isAr = language === 'ar';
    return (
      <section className="store-status-section" role="status">
        <div className="store-status-card">
          <div className="store-status-icon" aria-hidden="true">✦</div>
          <h2 className="store-status-title">
            {isAr ? 'لا توجد منتجات متاحة حالياً' : 'No Products Available Yet'}
          </h2>
          <p className="store-status-message">
            {isAr
              ? 'نعمل على تحديث التشكيلة الآن. يرجى التحقق مرة أخرى قريباً.'
              : 'Our collection is being updated. Please check back shortly.'}
          </p>
          <button
            type="button"
            className="store-status-retry-btn"
            onClick={retryAll}
          >
            {isAr ? 'تحديث' : 'Refresh'}
          </button>
        </div>
      </section>
    );
  };

  return (
    <div className="home">
      <Header
        language={language}
        onLanguageChange={onLanguageChange}
        onSearch={setSearchQuery}
        searchQuery={searchQuery}
        onWishlistClick={() => setIsWishlistOpen(true)}
        onCartClick={() => setIsCartOpen(true)}
        navigate={navigate}
        onLogout={handleLogout}
        isAdmin={isAdmin()}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        products={products}
        sections={sections}
      />

      <main id="main-content">
        <ScrollReveal>
          <Hero
            language={language}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
          />
        </ScrollReveal>

        {showStaleBanner && (
          <div className="stale-data-banner" role="status" aria-live="polite">
            <span className="stale-data-text">
              {language === 'ar'
                ? 'يتم عرض آخر المنتجات المحفوظة لحين استقرار الاتصال بالإنترنت.'
                : 'Showing previously saved products while reconnecting to the store.'}
            </span>
            <div className="stale-data-actions">
              <button
                type="button"
                className="stale-data-refresh-btn"
                onClick={retryAll}
              >
                {language === 'ar' ? 'تحديث الآن' : 'Refresh'}
              </button>
              <button
                type="button"
                className="stale-data-dismiss-btn"
                onClick={() => setDismissedError(productsStaleError)}
                aria-label={language === 'ar' ? 'إغلاق التنبيه' : 'Dismiss notice'}
              >
                &times;
              </button>
            </div>
          </div>
        )}

        {productsLoading && products.length === 0 ? (
          <HomeSkeleton language={language} isRetrying={isRetrying} />
        ) : productsError && products.length === 0 ? (
          renderErrorState()
        ) : products.length === 0 ? (
          renderEmptyStoreState()
        ) : (
          <>
            {hasFeaturedForFilter && (
              <ScrollReveal delay={100}>
                <ProductCarousel
                  language={language}
                  products={filteredFeaturedProducts}
                  onProductClick={handleProductClick}
                  sectionTitle={featuredSection}
                />
              </ScrollReveal>
            )}

            {nonFeaturedSections.length > 0 ? (
              <ScrollReveal delay={150}>
                <SectionProducts
                  sections={nonFeaturedSections}
                  products={products}
                  onProductClick={handleProductClick}
                  onContactClick={handleContactClick}
                  activeFilter={effectiveFilter}
                  onFilterChange={setActiveFilter}
                  searchQuery={searchQuery}
                  language={language}
                />
              </ScrollReveal>
            ) : (
              <ScrollReveal delay={150}>
                <ProductGrid
                  language={language}
                  products={products}
                  activeFilter={effectiveFilter}
                  onProductClick={handleProductClick}
                  onContactClick={handleContactClick}
                  searchQuery={searchQuery}
                />
              </ScrollReveal>
            )}
          </>
        )}
      </main>

      <Footer language={language} />

      <Suspense fallback={null}>
        {effectiveModalOpen && (
          <ProductModal
            language={language}
            product={modalProduct}
            isOpen={effectiveModalOpen}
            onClose={handleCloseModal}
          />
        )}

        {isWishlistOpen && (
          <WishlistModal
            language={language}
            isOpen={isWishlistOpen}
            onClose={() => setIsWishlistOpen(false)}
            onProductClick={handleProductClick}
            onContactClick={handleContactClick}
          />
        )}

        {isCartOpen && (
          <CartModal
            language={language}
            isOpen={isCartOpen}
            onClose={() => setIsCartOpen(false)}
            onProductClick={handleProductClick}
          />
        )}
      </Suspense>
    </div>
  );
};

export default Home;
