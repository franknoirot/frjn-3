---
title: "plankton"
created: "2027-01-01"
updated: "2027-01-01"
role: "Core contributor"
organization: "Zoo"
tools: "Codex, Claude, TypeScript, Lean"
---
I finally made a software package! I still have to publish it to all the package managers but it’s available on GitHub [here](https://github.com/zoodotdev/plankton). It’s a library for composing extensions together into applications.

I know that sounds kinda basic, but I’ve really tried to ask around at work for prior art and I’ve found everything only partially matching. The best way I can describe it is [CodeMirror’s facets](https://github.com/zoodotdev/plankton) paired with signals. I set out to make a framework for [[zoo-modeling-app|Zoo Design Studio]] to be “user extensible in some way, but what I’ve dug down to feels like very firm ground to build an application upon. I had originally called the package `registry` per our team tradition of giving things plainly descriptive names, but I grew simultaneously both confident enough in its robustness and perplexed by its broader meaning that I christened it with a proper zoological name; something a whole ecosystem of software might someday build upon.

Here’s some example code from the README, for the typescript version of the library:
```ts
import { signal } from '@preact/signals-core'
import {
  contribute, Facet, factory, provide, Registry, service, slot,
} from '@kittycad/plankton'

// Status bar · anyone can contribute a label.
const status = new Facet('status', (labels: readonly string[]) =>
  labels.join(' · ')
)

// Writing · tools can read the draft. Editing goes through a service.
const editing = service<{ replace(text: string): void }>('editing')
const draft = factory({
  create() {
    const text = signal('')
    return {
      exports: { read: () => text.value },
      items: [
        provide(editing, {
          replace(next) { text.value = next },
        }),
      ],
    }
  },
})

// Statistics · TypeScript infers read() returns a string.
const wordCount = factory({
  dependencies: { draft },
  create: ({ draft }) => ({
    items: [
      contribute(status, () => {
        const words = draft.read().match(/\S+/g) ?? []
        return `${words.length} words`
      }),
    ],
  }),
})

// Outline · depends on the same draft, independently of statistics.
const title = factory({
  dependencies: { draft },
  create: ({ draft }) => ({
    items: [contribute(status, () => draft.read().split('\n')[0])],
  }),
})

// App · only the tools are installed explicitly.
const tools = slot([title, wordCount])
await using app = new Registry()
await app.configure([tools])

const editor = app.required(editing)
editor.replace('Small pieces')
console.log(app.get(status)) // Small pieces · 2 words

editor.replace('Small pieces\nThey fit together.')
console.log(app.get(status)) // Small pieces · 5 words

// The draft survives as long as one tool needs it.
await app.replace(tools, [title])
console.log(app.get(status)) // Small pieces

await app.replace(tools, [])
console.log(app.optional(editing)) // undefined
```

