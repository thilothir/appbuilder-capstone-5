import React, { useState } from 'react'

export default function ProductImage ({ src, alt = '', width, height, loading = 'lazy' }) {
  const [failedSource, setFailedSource] = useState(null)
  if (!src || failedSource === src) {
    return (
      <div className='product-image-placeholder' role='img' aria-label={alt ? `${alt}: image unavailable` : 'Product image unavailable'}>
        Image unavailable
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding='async'
      onError={() => {
        console.error('Unable to load product image')
        setFailedSource(src)
      }}
    />
  )
}
