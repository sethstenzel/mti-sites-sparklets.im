// Message fonts for a sparklet. `scale` evens out how big each face looks at the same
// font-size so a full 140-character note fits on the card in every font.
// `google` is the face and weights to load from Google Fonts; vite.config.js builds the
// stylesheet link in index.html from it.
// Keep ids in sync with FONTS in backend/main.py (tests/fonts.spec.js checks this).
export const fonts = [
  { id: 'kalam', name: 'Handwritten', family: "'Kalam', cursive", google: 'Kalam:wght@400;700', scale: 1 },
  { id: 'caveat', name: 'Script', family: "'Caveat', cursive", google: 'Caveat:wght@500;700', scale: 1.22 },
  { id: 'pacifico', name: 'Retro', family: "'Pacifico', cursive", google: 'Pacifico', scale: 0.86 },
  { id: 'fredoka', name: 'Rounded', family: "'Fredoka', sans-serif", google: 'Fredoka:wght@500;600', scale: 0.95 },
  { id: 'playfair', name: 'Elegant', family: "'Playfair Display', serif", google: 'Playfair Display:ital,wght@1,500;1,700', scale: 0.98, italic: true },
  { id: 'typewriter', name: 'Typewriter', family: "'Special Elite', monospace", google: 'Special Elite', scale: 0.88 },
  { id: 'marker', name: 'Marker', family: "'Permanent Marker', cursive", google: 'Permanent Marker', scale: 0.86 },
  { id: 'calligraphy', name: 'Calligraphy', family: "'Great Vibes', cursive", google: 'Great Vibes', scale: 1.05 },
  { id: 'comic', name: 'Comic', family: "'Bangers', sans-serif", google: 'Bangers', scale: 1.08 },
  { id: 'modern', name: 'Modern', family: "'Poppins', sans-serif", google: 'Poppins:wght@400;700', scale: 0.86 },
  { id: 'classic', name: 'Classic', family: "'Lora', serif", google: 'Lora:wght@400;700', scale: 0.95 },
  { id: 'pixel', name: 'Pixel', family: "'VT323', monospace", google: 'VT323', scale: 1.15 }
]

export const defaultFont = 'kalam'

export const fontById = (id) => fonts.find((f) => f.id === id) || fonts[0]

// The site's own interface font (--font in style.css)
const SITE_FONT = 'Bricolage Grotesque:opsz,wght@12..96,400..800'

export const googleFontsUrl = () => {
  const families = [SITE_FONT, ...fonts.map((f) => f.google)].map((f) => `family=${f.replace(/ /g, '+')}`)
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`
}
