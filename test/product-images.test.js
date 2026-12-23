const path = require('path')
const vm = require('vm')
const babel = require('@babel/core')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

const { code } = babel.transformFileSync(path.join(__dirname, '..', 'web-src', 'src', 'components', 'ProductImage.jsx'), {
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]]
})
const componentModule = { exports: {} }
vm.runInNewContext(code, { require, module: componentModule, exports: componentModule.exports })
const ProductImage = componentModule.exports.default

test.each([
  'https://cdn.example.test/products/new-product-1000000.webp',
  'https://media.example.test/catalog/product.jpg?width=640&version=2&token=test-value'
])('renders the database image URL without a bundled catalog lookup: %s', (src) => {
  const markup = renderToStaticMarkup(React.createElement(ProductImage, { src, alt: 'New product' }))

  expect(markup).toContain(`src="${src.replace(/&/g, '&amp;')}"`)
  expect(markup).not.toContain('Image unavailable')
})
