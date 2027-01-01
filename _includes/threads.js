const touch = matchMedia("(hover: none), (pointer: coarse)").matches

const svg = document.querySelector(".threads")
const grid = svg.parentElement
const cards = [...grid.querySelectorAll("article")]
const byUrl = new Map(cards.map(card => [card.querySelector("a").getAttribute("href"), card]))
const neighbors = new Map()
const edges = []

// A filtered-out note ends at its section in the header. Bundle all
// connections from one card to that section into a single counted path.
const titles = JSON.parse(grid.dataset.titles || "{}")
const sections = [...document.querySelectorAll("body > header nav a")]
const totals = new Map(sections.map(link => [link, link.querySelector("sup")?.textContent]))
for (const card of cards) {
  const targets = new Map()
  for (const url of card.dataset.links.split(" ")) {
    const target = byUrl.get(url) || sections.find(a => url.startsWith(a.pathname))
    if (!target) continue
    if (!targets.has(target)) targets.set(target, [])
    if (titles[url]) targets.get(target).push(url)
  }
  for (const [other, urls] of targets) {
    if (other.matches("a")) {
      if (!neighbors.has(other)) {
        neighbors.set(other, [])
        other.dataset.thread = ""
      }
      neighbors.get(other).push(card)
    } else if (!neighbors.has(other)) continue
    edges.push({ card, other, urls, names: urls.map(url => titles[url]) })
  }
  neighbors.set(card, [...targets.keys()])
}

// Follow only the destinations bundled into this category thread.
function destination(edge) {
  const url = new URL(edge.other.href)
  url.searchParams.set("from", edge.card.querySelector("a").pathname)
  const all = edge.card.dataset.links.split(" ").filter(link => link.startsWith(url.pathname))
  if (edge.urls.length < all.length) for (const target of edge.urls) url.searchParams.append("to", target)
  return url
}

// A category thread carries its source URL. Backlinks give us the entire
// landing group in grid order, even if the notes have since been reordered.
const query = new URLSearchParams(location.search)
const from = query.get("from")
const targets = query.getAll("to")
const source = from && (byUrl.get(from) || sections.find(a => from.startsWith(a.pathname)))
const matches = source ? cards.filter(item => item.dataset.links.split(" ").includes(from)
  && (!targets.length || targets.includes(item.querySelector("a").pathname))) : []
let landing = matches.length > 0

function highlight(card) {
  if (card !== matches[0]) landing = false
  const linked = landing ? [...matches, source] : neighbors.get(card) || []
  grid.classList.toggle("following", !!card)
  grid.classList.toggle("isolated", !!card && !linked.length)
  for (const item of cards) {
    item.classList.toggle("origin", item === card)
    item.classList.toggle("linked", linked.includes(item))
  }
  const urls = landing ? [from] : card?.dataset.links?.split(" ")
  for (const [link, total] of totals) {
    const count = urls?.filter(url => url.startsWith(link.pathname)).length
    if (total) link.querySelector("sup").textContent = count ?? total
    link.classList.toggle("linked", !!count || card === link)
  }
  const routes = edges.filter(edge => landing
    ? (edge.other === source && matches.includes(edge.card)) || (edge.card === source && matches.includes(edge.other))
    : edge.card === card || edge.other === card)
  for (const edge of edges) edge.path?.classList.toggle("linked", routes.includes(edge))
  return routes
}

let draw
if (touch) {
  const { threadTouch } = await import("./thread-touch.js")
  draw = threadTouch(grid, cards, highlight, destination, landing && matches[0])
} else {
  const { threadHover } = await import("./thread-hover.js")
  draw = threadHover(grid, edges, sections, highlight, destination)
}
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
