---
layout: ../layouts/SiteLayout.astro
title: Fix your bearing in the hurricane
description: Adam Hyland on mathematics, computer arithmetic, and operating systems. Read the papers, check the proofs, or try PolicyWitness on macOS.
---

# Adam Hyland

<nav aria-label="On this page">
  [<a href="#policywitness">PolicyWitness</a>]
  [<a href="#mathematics">Mathematics</a>]
  [<a href="#hire-me">Hire&nbsp;me</a>]
  [<a href="#teaching">Teaching</a>]
  [<a href="#peer-reviewed-publications">Publications</a>]
</nav>

I’m interested in what you can know about a system from the outside, what you have to build to find out, and how much of the answer you put there yourself.

I work on mathematics, computer arithmetic, operating systems, and the peculiar business of getting machines to do intellectual work. Lately I’ve been writing mathematical papers, building libraries of machine-checked proofs, and conducting experiments on the macOS sandbox.

**You can [hire me](mailto:adam@adampunk.com).**

---

## PolicyWitness

You ask macOS whether a sandboxed process can open a file. It says no. You have the process try. It fails.

*Did the sandbox stop it?*

[PolicyWitness](https://github.com/Protonk/PolicyWitness) is an instrument I built to investigate questions like this. It applies sandbox policies to disposable processes, obtains predictions about their behavior, has them attempt operations, and puts the evidence together in a single record you can inspect.

Among the more entertaining engineering problems is getting a process to tell you what happened after you’ve forbidden it from communicating.

[Download PolicyWitness](https://github.com/Protonk/PolicyWitness/releases) · [Architecture tour](https://github.com/Protonk/PolicyWitness/blob/main/docs/ARCHITECTURE.md) · [Source](https://github.com/Protonk/PolicyWitness)

---

## Mathematics

I’ve been doing some mathematics. Quite a bit of it, actually.

### [Landfall](https://github.com/Protonk/landfall)

Draw a circle with 24 marks. I start at four, take two forward steps, pass zero once, and finish at eight. You know exactly how far I went. *Were my steps equal?*

*Landfall* is a book of seven papers about what someone else can work out from the marks you leave. Along the way we encounter logarithmic rulers, irrational rotations, arithmetic machines, and the surprisingly consequential business of deciding where to put a mark. Bring a pencil. A friend helps.

[Read the book](https://github.com/Protonk/landfall/blob/main/papers/book/LANDFALL.pdf) · [Introduction](https://github.com/Protonk/landfall/blob/main/papers/book/introduction.md) · [Formal proofs](https://github.com/Protonk/landfall/blob/main/papers/book/library.md)

### [Toromi](https://github.com/Protonk/toromi)

*How much can a finite calculation tell you about whether a fluid will behave itself forever?*

For the three-dimensional, periodic, unforced Navier–Stokes equations, I construct a quantity that’s positive exactly when a strong solution exists for all time. Finite Fourier calculations give certified upper and lower bounds on that quantity. The accompanying proof library lets you bring your own initial conditions and comparison fields.

[Read the paper](https://github.com/Protonk/toromi/blob/main/paper/lifetime-observable.pdf) · [Proof library](https://github.com/Protonk/toromi/blob/main/LIBRARY.md)

### [Martingale](https://github.com/Protonk/Martingale)

*What happens if a computer program is allowed to read proofs about itself and change its behavior accordingly?*

In *the master’s tools?* I investigate the relationship between computation, description, and proof. Assuming ZFC is consistent, I construct a program that decides graph three-colourability on every standard input, yet ZFC can prove neither that the language so presented belongs to P nor that it lies outside P.

Whether that independence transfers to P versus NP is an open question. I’ve left the work on the table.

[Read the book](https://github.com/Protonk/Martingale/blob/main/paper/the-masters-tools.pdf) · [Where the argument stands](https://github.com/Protonk/Martingale/blob/main/STATUS.md)

### [widdershins](https://github.com/Protonk/widdershins)

*What does a clock have to do to earn a tick?*

A study of observers, clocks, and improper motion. We build mechanisms that depart, reverse, and return, then investigate what their return certifies, what they can forget, and what they have to carry forward to do it again. There are triangles, harmonic sums, and a two-player game you can print out.

[Read *Back Where?*](https://github.com/Protonk/widdershins/blob/main/papers/back-where/back-where.pdf) · [Experiments and proofs](https://github.com/Protonk/widdershins)

### [It hath no bottom](/documents/it-hath-no-bottom-coda.pdf)

“What’s the *i* doing in there?” A student and a teacher start with Euler’s identity and end up with a deck of cards, a clock, and a penny.

[Read the dialogue](/documents/it-hath-no-bottom-coda.pdf) · December 7, 2026

---

## Hire me

I like problems where getting an answer is considerably easier than establishing that it’s right.

If you’re putting AI agents to work on a substantial engineering or research problem, I can help you figure out what to delegate, what to measure, and how to tell when you’re making progress. I build the instruments, interfaces, and experiments that make those judgments possible. I also write the software.

I’m particularly interested in old infrastructure, mathematical computation, operating systems, and new technology encountering the accumulated decisions of several generations of engineers.

**If you’ve got a problem that has survived several competent attempts to solve it, I’d love to hear about it.**

[adam@adampunk.com](mailto:adam@adampunk.com)

---

## Computer arithmetic

I’m interested in how arithmetic becomes infrastructure. People negotiate it, standardize it, embed it in libraries and interfaces, and eventually treat it as “just how computers work.” I like teaching the point where the math ends and the coordination begins.

* In 2009 I wrote the English Wikipedia article about the **fast inverse square root**. It accidentally became famous. I now maintain [0x5f37642f.com](https://0x5f37642f.com), a guided tour through the trick, its folklore, and what it reveals about floating-point arithmetic. I also maintain [frsrr](https://github.com/Protonk/frsrr), an R package that parallelizes and rigorously instruments those four lines of C.
* I was secretary of the **IEEE 754** study group and co-secretary of the working group from 2024–2026, governing binary and decimal floating point excluding the machine-learning formats covered under P3109.
* [BIDDER](https://github.com/Protonk/BIDDER) generates number sequences with algebraically exact leading-digit uniformity by encoding Arithmetic Congruence Monoids as Champernowne reals. A keyed Speck permutation layers disorder on top without breaking the proof. Easier than it looks, actually.

## Interpretability and robustness of large language models

With [Ruoxi Shang](https://ruoxishang.com), I looked at what it means to treat LLMs as trustworthy interfaces to computing. In spring 2023 we taught *Interpreting Robustness* at the University of Washington, connecting interpretability and robustness across a literature that treated them separately. I don’t like to crow about my own work but students in this class saw 2026 in advance.

## AI image generation

I like finding the promise, premise and limits of machine image generation by taking the systems literally—probing them with aberrant and adversarial prompts until their assumptions become visible. “Glitches” are often just the model telling you what it thinks you asked for.

* [Generative AI Glitch Art: Looking for meaning in all the wrong places](https://youtu.be/r-V-qqLJLF8) — talk for VCU’s Workshop on the Workshop, March 14, 2023.
* [Grappling with widespread machine image generation](/presentations/GATech-CS3001-generation.pdf) — slides for Georgia Tech CS3001, July 19, 2023.
* **Hands Are Hard: Unlearning How We Talk About Machine Learning in the Arts** (listed below) starts from a simple wager: one good way to understand a generator is to study where it fails *reliably*, and then work outward from that fracture. We find the fracture extends out from diffusion models into humanity.

---

## Teaching

I teach Information Visualization, which is tool-laden in the way modern life is tool-laden. A core premise of my teaching is that students aren’t “bad at tools” so much as they’re encountering concentrated history: interfaces that embody thousands of person-hours, compromises, and hidden assumptions. Good visualization—and a lot of what we call *learning*—happens when we struggle with that together without pretending it should be effortless.

* HCDE 411 — Information Visualization (Undergraduate), Autumn 2022, then Spring 2023, Autumn 2023 and Winter 2024 with Murtaza Ali.
* HCDE 511 — Information Visualization (Masters), Winter 2023 with Murtaza Ali and Summer 2023 with Dr. Brock Craft.

## Peer-reviewed publications

* Perkins, K., Ghosh, S., Vera, J., Aragon, C., & Hyland, A. (2022). The Persistence of Safety Silence: How Flight Deck Microcultures Influence the Efficacy of Crew Resource Management. *International Journal of Aviation, Aeronautics, and Aerospace*, 9(3). DOI: [https://doi.org/10.15394/ijaaa.2022.1728](https://doi.org/10.15394/ijaaa.2022.1728)
* Keyes, Oscar K. and Hyland, Adam (2023). [Hands Are Hard: Unlearning How We Talk About Machine Learning in the Arts](https://digitalscholarship.unlv.edu/tradition_innovations/vol1/iss1/4/). *Tradition Innovations in Arts, Design, and Media Higher Education*, 1(1)
* Hyland, Adam and Ali, Murtaza (2024). [Tinker or Transfer? A Tale of Two Techniques in Teaching Visualization](https://arxiv.org/abs/2404.10967)
* Charlotte P. Lee and Adam Hyland. (2025). Floating Points. In Proceedings of the sixth decennial Aarhus conference: Computing X Crisis (AAR '25). ACM, 305–313. [https://doi.org/10.1145/3744169.3744191](https://doi.org/10.1145/3744169.3744191)

---

## Other

[Missing on the net](/topics/missing) — documents that should be findable, but aren’t.
