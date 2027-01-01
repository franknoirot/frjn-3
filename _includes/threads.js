import { threadHover } from "./thread-hover.js"

const svg = document.querySelector(".threads")
const grid = svg.parentElement
const cards = [...grid.querySelectorAll("article")]
const byUrl = new Map(cards.map(card => [card.querySelector("a").getAttribute("href"), card]))
const neighbors = new Map()
const edges = []

// A filtered-out note ends at its section in the header. Bundle all
// connections from one card to that section into a single counted path.
const sections = [...document.querySelectorAll("nav a")].filter(a => a.pathname !== "/")
for (const card of cards) {
  const targets = new Map()
  for (const url of card.dataset.links.split(" ")) {
    const target = byUrl.get(url) || sections.find(a => url.startsWith(a.pathname))
    if (target) targets.set(target, (targets.get(target) || 0) + 1)
  }
  for (const [other, count] of targets) {
    if (other.matches("a")) {
      if (!neighbors.has(other)) {
        neighbors.set(other, [])
        other.append(document.createElement("sup"))
      }
      neighbors.get(other).push(card)
    } else if (!neighbors.has(other)) continue
    const path = document.createElementNS(svg.namespaceURI, "path")
    svg.append(path)
    edges.push({ card, other, path, count })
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
    const mid = (y + v) / 2
    const bend = x === u ? Math.min((v - y) / 8, 90) : 0
    return `M${x} ${y} C${x + bend} ${mid} ${u + bend} ${mid} ${u} ${v}`
  })
  edges.forEach((edge, i) => {
    edge.path.setAttribute("d", curves[i])
    edge.curve = new Path2D(curves[i])
  })
}

function highlight(card) {
  const linked = neighbors.get(card) || []
  grid.classList.toggle("following", !!card)
  grid.classList.toggle("isolated", !!card && !linked.length)
  for (const item of cards) {
    item.classList.toggle("origin", item === card)
    item.classList.toggle("linked", linked.includes(item))
  }
  for (const link of sections) {
    const badge = link.querySelector("sup")
    if (!badge) continue
    const count = edges.reduce((sum, e) =>
      e.other === link && (!card || card === link || card === e.card) ? sum + e.count : sum, 0)
    badge.textContent = count || ""
    link.classList.toggle("linked", !!card && !!count)
    link.title = count ? count + (count === 1 ? " connection" : " connections") : ""
  }
  for (const edge of edges) {
    edge.path.classList.toggle("linked", edge.card === card || edge.other === card)
  }
}

highlight()
threadHover(grid, edges, highlight)
draw()
if (window.ResizeObserver) {
  const observer = new ResizeObserver(draw)
  observer.observe(grid)
  for (const node of [...cards, ...sections, document.querySelector("header")]) observer.observe(node)
} else window.addEventListener("resize", draw)
