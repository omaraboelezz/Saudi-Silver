import './Skeleton.css';

const HomeSkeleton = ({ language = 'ar', isRetrying = false }) => {
  const isAr = language === 'ar';
  const statusLabel = isRetrying
    ? isAr
      ? 'جاري إعادة المحاولة لتحميل المنتجات...'
      : 'Retrying connection to load products...'
    : isAr
      ? 'جاري تحميل المنتجات...'
      : 'Loading products...';

  return (
    <div
      className="home-skeleton-wrapper"
      role="status"
      aria-live="polite"
      aria-label={statusLabel}
    >
      {isRetrying && (
        <div className="skeleton-retry-banner">
          <span className="skeleton-retry-dot" aria-hidden="true" />
          <span>{statusLabel}</span>
        </div>
      )}

      {/* Featured Carousel Skeleton */}
      <div className="skeleton-section">
        <div className="skeleton-box skeleton-section-title" />
        <div className="skeleton-carousel-row">
          {[...Array(4)].map((_, i) => (
            <div key={`carousel-${i}`} className="skeleton-carousel-card">
              <div className="skeleton-box skeleton-carousel-img" />
              <div className="skeleton-card-text">
                <div className="skeleton-box skeleton-card-line" />
                <div className="skeleton-box skeleton-card-line price" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Product Collection Section Skeleton */}
      <div className="skeleton-section skeleton-section--alt">
        <div className="skeleton-box skeleton-section-title" />
        <div className="skeleton-grid">
          {[...Array(8)].map((_, i) => (
            <div key={`grid-${i}`} className="skeleton-card">
              <div className="skeleton-box skeleton-card-img" />
              <div className="skeleton-card-text">
                <div className="skeleton-box skeleton-card-line" />
                <div className="skeleton-box skeleton-card-line short" />
                <div className="skeleton-box skeleton-card-line price" />
                <div className="skeleton-card-actions">
                  <div className="skeleton-box skeleton-card-button" />
                  <div className="skeleton-box skeleton-card-button" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HomeSkeleton;
