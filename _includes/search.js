const link = document.querySelector("#search")
const dialog = document.querySelector("body > dialog")
const index = document.querySelector("#index")

function activate(list) {
  const input = list.querySelector("input")
  const results = [...list.querySelectorAll("a")]
  const texts = results.map(a => (a.textContent + " " + (a.dataset.text || "")).toLowerCase())
  const empty = list.querySelector(".results p")
  input.hidden = false
  input.oninput = () => {
    const words = input.value.trim().toLowerCase().split(/\s+/)
    let count = 0
    for (const [i, link] of results.entries()) {
      link.hidden = !words.every(word => texts[i].includes(word))
      if (!link.hidden) count++
    }
    list.querySelector('[role="status"]').textContent = count
    empty.hidden = count > 0
    list.querySelector(".results").scrollTop = 0
  }
  list.onkeydown = event => {
    if (event.isComposing) return
    if (event.key === "Enter" && event.target === input) list.querySelector("a:not([hidden])")?.click()
    if (!["ArrowDown", "ArrowUp"].includes(event.key) || event.target.matches("button")) return
    const visible = [input, ...results.filter(link => !link.hidden)]
    const next = visible[visible.indexOf(event.target) + (event.key === "ArrowDown" ? 1 : -1)]
    if (next) {
      event.preventDefault()
      next.focus()
    }
  }
  input.oninput()
  return input
}

if (index) index.querySelector("input").value = new URLSearchParams(location.search).get("q") || ""
let input = index && activate(index)
if (input) input.focus()

async function openSearch() {
  if (!input) {
    const page = await fetch(link.href)
    if (!page.ok) throw new Error(page.statusText)
    const doc = new DOMParser().parseFromString(await page.text(), "text/html")
    if (!input) input = activate(dialog.appendChild(doc.querySelector("#index")))
  }
  if (dialog && !dialog.open) dialog.showModal()
  input.focus()
  input.select()
}

if (index || dialog?.showModal) {
  const hint = link.querySelector("kbd")
  hint.hidden = false
  if (!navigator.platform.includes("Mac")) hint.textContent = "Ctrl K"
  if (dialog) link.setAttribute("aria-haspopup", "dialog")
  link.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    openSearch().catch(() => location.assign(link.href))
  }
  document.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key === "k") {
      event.preventDefault()
      link.click()
    }
  })
}
