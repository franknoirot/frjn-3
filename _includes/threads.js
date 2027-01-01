const touch = matchMedia("(hover: none), (pointer: coarse)").matches

const svg = document.querySelector(".threads")
const grid = svg.parentElement
const cards = [...grid.querySelectorAll("article")]
const byUrl = new Map(cards.map(card => [card.querySelector("a").getAttribute("href"), card]))
const links = new Map(cards.map(card => [card, card.dataset.links.split(" ").filter(Boolean)]))
const endpoint = url => byUrl.get(url) || sections.find(a => url.startsWith(a.pathname))
const edges = []

// A filtered-out note ends at its section in the header. Bundle all
// connections from one card to that section into a single counted path.
const titles = JSON.parse(grid.dataset.titles || "{}")
const sections = [...document.querySelectorAll("body > header nav a")]
const totals = new Map(sections.map(link => [link, link.querySelector("sup")?.textContent]))
for (const [card, urls] of links) {
  const targets = new Map()
  for (const url of urls) {
    const target = endpoint(url)
    if (!target) continue
    if (!targets.has(target)) targets.set(target, [])
    if (titles[url]) targets.get(target).push(url)
  }
  for (const [other, hidden] of targets) {
    // Visible links are symmetric. Draw each pair from the later card.
    if (other.matches("article") && card.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) continue
    if (other.matches("a")) other.dataset.thread = ""
    const href = other.hasAttribute("data-category") ? destination(card, other, hidden) : other.href
    edges.push({ card, other, href, names: hidden.map(url => titles[url]) })
  }
}

function destination(card, section, hidden) {
  const url = new URL(section.href)
  url.searchParams.set("from", card.querySelector("a").pathname)
  const all = links.get(card).filter(link => link.startsWith(url.pathname))
  if (hidden.length < all.length) for (const target of hidden) url.searchParams.append("to", target)
  return url
}

// A category thread carries its source URL. Backlinks give us the entire
// landing group in grid order, even if the notes have since been reordered.
const query = new URLSearchParams(location.search)
const from = query.get("from")
const targets = query.getAll("to")
const source = from && endpoint(from)
const matches = source ? cards.filter(item => links.get(item).includes(from)
  && (!targets.length || targets.includes(item.querySelector("a").pathname))) : []
let landing = matches.length > 0

function highlight(card) {
  if (card !== matches[0]) landing = false
  const routes = edges.filter(edge => landing
    ? (edge.other === source && matches.includes(edge.card)) || (edge.card === source && matches.includes(edge.other))
    : edge.card === card || edge.other === card)
  const linked = new Set(routes.flatMap(edge => [edge.card, edge.other]))
  grid.classList.toggle("following", !!card)
  grid.classList.toggle("isolated", !!card && !routes.length)
  for (const item of cards) {
    item.classList.toggle("origin", item === card)
    item.classList.toggle("linked", linked.has(item) && (landing || item !== card))
  }
  const urls = landing ? [from] : links.get(card)
  for (const [link, total] of totals) {
    const count = urls?.filter(url => url.startsWith(link.pathname)).length
    if (total) link.querySelector("sup").textContent = count ?? total
    link.classList.toggle("linked", !!count || card === link)
  }
  for (const edge of edges) edge.path?.classList.toggle("linked", routes.includes(edge))
  return routes
}

const title = card => (card.querySelector(".title") || card.firstChild).textContent.trim()
function jump(card) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
  card.scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" })
}

const { mount } = await import(touch ? "./thread-touch.js" : "./thread-hover.js")
const draw = mount({ grid, svg, cards, links, edges, sections, highlight, title, jump, first: landing && matches[0] })
draw()
if (landing) {
  matches[0].querySelector(touch ? ".knot" : "a").focus({ preventScroll: true })
  matches[0].scrollIntoView({ block: "center" })
}
if (window.ResizeObserver) {
  const observer = new ResizeObserver(draw)
  observer.observe(grid)
  for (const node of [...cards, ...sections, document.querySelector("header")]) observer.observe(node)
} else window.addEventListener("resize", draw)
