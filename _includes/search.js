const link = document.querySelector("#search")
let trigger = link
const index = document.querySelector("#index")

function activate(list) {
  const input = list.querySelector("input")
  const results = [...list.querySelectorAll("a")]
  input.hidden = false
  input.oninput = () => {
    const words = input.value.trim().toLowerCase().split(/\s+/)
    let count = 0
    for (const link of results) {
      const text = (link.textContent + " " + (link.dataset.text || "")).toLowerCase()
      link.hidden = !words.every(word => text.includes(word))
      if (!link.hidden) count++
    }
    list.querySelector('[role="status"]').textContent = count ? count + " found" : "No matches"
  }
  input.onkeydown = event => {
    if (event.key === "Enter") list.querySelector("a:not([hidden])")?.click()
  }
  input.focus()
  input.select()
}

if (index) {
  const input = index.querySelector("input")
  input.value = new URLSearchParams(location.search).get("q") || ""
  activate(index)
  input.oninput()
} else if (window.HTMLDialogElement) {
  trigger = document.createElement("button")
  trigger.id = link.id
  trigger.setAttribute("aria-haspopup", "dialog")
  trigger.append(...link.childNodes)
  link.replaceWith(trigger)
  const dialog = document.createElement("dialog")
  dialog.setAttribute("aria-label", "Search")
  dialog.innerHTML = '<form method="dialog"><button>Close</button></form>'
  document.body.append(dialog)
  trigger.onclick = async () => {
    try {
      if (!dialog.querySelector("input")) {
        const page = await fetch(link.href)
        const doc = new DOMParser().parseFromString(await page.text(), "text/html")
        if (!dialog.querySelector("input")) dialog.append(doc.querySelector("#index"))
      }
      dialog.showModal()
      activate(dialog)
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
    if (index) activate(index)
    else trigger.click()
  }
})
