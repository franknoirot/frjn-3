const link = document.querySelector("#search")
let trigger = link
const index = document.querySelector("#index")

function activate(list) {
  const input = list.querySelector("input")
  const results = [...list.querySelectorAll("a")]
  const empty = list.querySelector(".results p")
  input.hidden = false
  input.oninput = () => {
    const words = input.value.trim().toLowerCase().split(/\s+/)
    let count = 0
    for (const link of results) {
      const text = (link.textContent + " " + (link.dataset.text || "")).toLowerCase()
      link.hidden = !words.every(word => text.includes(word))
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
  input.focus()
  input.select()
  input.oninput()
}

if (index) {
  const input = index.querySelector("input")
  input.value = new URLSearchParams(location.search).get("q") || ""
  activate(index)
} else if (window.HTMLDialogElement) {
  trigger = document.createElement("button")
  trigger.id = link.id
  trigger.setAttribute("aria-haspopup", "dialog")
  trigger.append(...link.childNodes)
  link.replaceWith(trigger)
  const dialog = document.createElement("dialog")
  dialog.setAttribute("aria-label", "Search")
  dialog.setAttribute("closedby", "any")
  document.body.append(dialog)
  trigger.onclick = async () => {
    try {
      if (!dialog.querySelector("input")) {
        const page = await fetch(link.href)
        const doc = new DOMParser().parseFromString(await page.text(), "text/html")
        if (!dialog.querySelector("input")) dialog.append(doc.querySelector("#index"))
      }
      dialog.showModal()
      activate(dialog.querySelector("#index"))
    } catch {
      location.assign(link.href)
    }
  }
}

const hint = trigger.querySelector("kbd")
if (hint) hint.hidden = false
if (hint && !navigator.platform.includes("Mac")) hint.textContent = "Ctrl K"
document.addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key === "k") {
    event.preventDefault()
    const list = index || document.querySelector("dialog[open] #index")
    if (list) activate(list)
    else trigger.click()
  }
})
