import { threadHover } from "./thread-hover.js"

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
    const path = document.createElementNS(svg.namespaceURI, "path")
    svg.append(path)
    edges.push({ card, other, path, urls, names: urls.map(url => titles[url]) })
  }
  neighbors.set(card, [...targets.keys()])
}

function draw() {
  const box = grid.getBoundingClientRect()
  const curves = edges.map(({ card, other }) => {
    const rect = other.getBoundingClientRect()
    const x = rect.left + rect.width / 2 - box.left
    const y = rect.bottom - box.top
    const u = card.offsetLeft + card.offsetWidth / 2
    const v = card.offsetTop
    if (other.matches("article") && other.offsetTop === v) {
      const start = x + other.offsetWidth / 2
      const end = u - card.offsetWidth / 2
      const depth = Math.min((end - start) / 4, 48)
      return `M${start} ${v + 20} Q${(start + end) / 2} ${v + depth + 20} ${end} ${v + 20}`
    }
    // Fan out short header threads so each has room for a pointer.
    if (other.matches("a")) {
      const lane = (sections.indexOf(other) + 1) / (sections.length + 1)
      const end = card.offsetLeft + card.offsetWidth * lane
      const mid = y + (v - y) * (1 - lane)
      return `M${x} ${y} C${x} ${mid} ${end} ${mid} ${end} ${v}`
    }
    const mid = (y + v) / 2
    const bend = x === u ? Math.min((v - y) / 8, 90) : 0
    return `M${x} ${y} C${x + bend} ${mid} ${u + bend} ${mid} ${u} ${v}`
  })
  edges.forEach((edge, i) => {
    edge.path.setAttribute("d", curves[i])
    edge.curve = new Path2D(curves[i])
  })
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
  for (const edge of edges) edge.path.classList.toggle("linked", routes.includes(edge))
  return routes
}

threadHover(grid, edges, highlight)
draw()
if (landing) {
  matches[0].querySelector("a").focus({ preventScroll: true })
  matches[0].scrollIntoView({ block: "center" })
}
if (window.ResizeObserver) {
  const observer = new ResizeObserver(draw)
  observer.observe(grid)
  for (const node of [...cards, ...sections, document.querySelector("header")]) observer.observe(node)
} else window.addEventListener("resize", draw)
