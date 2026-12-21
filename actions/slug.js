// "Wireless Headphones (Black)" -> "wireless-headphones-black"
function slugify(name) {
  return String(name)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'product';
}

// Returns a slug that is not in `taken` and records it, adding -2, -3... on a clash
function uniqueSlug(name, taken) {
  const base = slugify(name);
  let slug = base;
  let suffix = 2;
  while (taken.has(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  taken.add(slug);
  return slug;
}

module.exports = { slugify, uniqueSlug };
